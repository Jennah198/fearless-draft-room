from __future__ import annotations

import csv
import json
import os
import re
import unicodedata
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import date
from fractions import Fraction
from pathlib import Path
from typing import Iterable

from compression import zstd


PROJECT_ROOT = Path(__file__).resolve().parents[1]
STAGES = ("all", "game1", "game2", "games3to5")
LISTS = ("bansByTeam", "bansAgainstTeam", "picksByTeam")


@dataclass(frozen=True)
class Team:
    id: str
    name: str
    side: str | None = None


@dataclass(frozen=True)
class DraftAction:
    kind: str
    team_id: str
    champion_id: str
    sequence: int


@dataclass(frozen=True)
class DraftGame:
    finished: bool
    action_count: int
    actions: tuple[DraftAction, ...]
    teams: tuple[Team, ...]


@dataclass(frozen=True)
class DraftSeries:
    valid: bool
    season: str
    match_date: str
    teams: tuple[Team, ...]
    games: tuple[DraftGame, ...]


@dataclass
class ChampionCount:
    count: int = 0
    open: int = 0


class StageCounts:
    def __init__(self) -> None:
        self.games = 0
        self.series: set[int] = set()
        self.champions = {name: defaultdict(ChampionCount) for name in LISTS}
        self.first_pick_games = 0
        self.first_pick = defaultdict(ChampionCount)


def _normalized_name(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", plain.casefold())


def champion_ids() -> dict[str, str]:
    path = PROJECT_ROOT / "src" / "data" / "champions.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    result: dict[str, str] = {}
    for champion in data["champions"]:
        for alias in (champion["name"], champion["id"]):
            key = _normalized_name(alias)
            previous = result.setdefault(key, champion["id"])
            if previous != champion["id"]:
                raise ValueError(f"Champion name is ambiguous in {path}: {alias}")
    return result


def _match_date(value: object, fallback: str) -> str:
    text = value if isinstance(value, str) and len(value) >= 10 else fallback
    try:
        return date.fromisoformat(text[:10]).isoformat()
    except ValueError as error:
        raise ValueError(f"Invalid match date: {text}") from error


def _series_season(event: str, match_date: str) -> str:
    years = re.findall(r"\b20\d{2}\b", event)
    return years[-1] if years else match_date[:4]


def last_valid_finished_state(events: Iterable[dict]) -> dict | None:
    recording_states: list[dict | None] = []
    last_state: dict | None = None
    for event in events:
        if not isinstance(event, dict):
            continue
        if event.get("type") == "grid-started-feed":
            recording_states.append(last_state)
            last_state = None
        state = event.get("seriesState")
        if event.get("includesFullState") is True and isinstance(state, dict):
            last_state = state
    recording_states.append(last_state)
    return next(
        (
            state
            for state in reversed(recording_states)
            if state is not None
            and state.get("valid") is True
            and isinstance(state.get("games"), list)
            and any(
                isinstance(game, dict) and game.get("finished") is True
                for game in state["games"]
            )
        ),
        None,
    )


def read_series_feed(job: tuple[str, str, str, str]) -> DraftSeries | None:
    filename, scheduled_start, event_name, series_id = job
    path = Path(filename)
    try:
        def feed_events() -> Iterable[dict]:
            with zstd.open(path, "rt", encoding="utf-8") as feed:
                for line_number, line in enumerate(feed, start=1):
                    try:
                        envelope = json.loads(line)
                    except json.JSONDecodeError as error:
                        raise ValueError(f"Invalid JSON in series {series_id}, line {line_number}") from error
                    yield from envelope.get("events", [])

        last_state = last_valid_finished_state(feed_events())
    except FileNotFoundError as error:
        raise FileNotFoundError(f"Missing GRID feed for series {series_id}: {path}") from error

    if last_state is None:
        return None

    match_date = _match_date(last_state.get("startedAt"), scheduled_start)
    season = _series_season(event_name, match_date)
    if last_state.get("valid") is not True:
        return DraftSeries(False, season, match_date, (), ())

    raw_teams = last_state.get("teams")
    if not isinstance(raw_teams, list) or len(raw_teams) != 2:
        raise ValueError(f"Series {series_id} does not have two teams in its final full state")
    teams = tuple(
        Team(str(team["id"]), str(team["name"]))
        for team in raw_teams
        if isinstance(team, dict) and "id" in team and "name" in team
    )
    if len(teams) != 2:
        raise ValueError(f"Series {series_id} has incomplete team data in its final full state")
    names = {team.id: team.name for team in teams}
    ids_by_name = champion_ids()

    games: list[DraftGame] = []
    raw_games = last_state["games"]
    for game_number, raw_game in enumerate(raw_games, start=1):
        if not isinstance(raw_game, dict):
            raise ValueError(f"Series {series_id} game {game_number} is not an object")
        game_teams = tuple(
            Team(str(team["id"]), names.get(str(team["id"]), str(team.get("name", ""))), team.get("side"))
            for team in raw_game.get("teams", [])
            if isinstance(team, dict) and "id" in team
        )
        raw_actions = raw_game.get("draftActions")
        if not isinstance(raw_actions, list):
            raw_actions = []
        actions: list[DraftAction] = []
        for index, action in enumerate(raw_actions):
            if not isinstance(action, dict) or action.get("type") not in ("pick", "ban"):
                continue
            drafter = action.get("drafter")
            draftable = action.get("draftable")
            if not isinstance(drafter, dict) or "id" not in drafter:
                raise ValueError(f"Series {series_id} game {game_number} has a draft action without a team")
            if not isinstance(draftable, dict) or not isinstance(draftable.get("name"), str):
                raise ValueError(f"Series {series_id} game {game_number} has a draft action without a champion name")
            champion_name = draftable["name"]
            champion_id = ids_by_name.get(_normalized_name(champion_name))
            if champion_id is None:
                raise ValueError(f"Unknown champion name in series {series_id}: {champion_name}")
            sequence = action.get("sequenceNumber")
            actions.append(
                DraftAction(
                    action["type"],
                    str(drafter["id"]),
                    champion_id,
                    sequence if isinstance(sequence, int) else index,
                )
            )
        games.append(
            DraftGame(
                raw_game.get("finished") is True,
                len(raw_actions),
                tuple(actions),
                game_teams,
            )
        )
    return DraftSeries(True, season, match_date, teams, tuple(games))


def ranked_champions(counts: dict[str, ChampionCount]) -> list[dict[str, int | str]]:
    eligible = [(champion_id, stats) for champion_id, stats in counts.items() if stats.count > 1]
    eligible.sort(
        key=lambda item: (
            -item[1].count,
            -Fraction(item[1].count, item[1].open) if item[1].open else Fraction(0),
            item[0],
        )
    )
    return [
        {"id": champion_id, "count": stats.count, "open": stats.open}
        for champion_id, stats in eligible[:8]
    ]


def aggregate_tendencies(
    series_list: Iterable[DraftSeries | None], champions: Iterable[str] | None = None
) -> tuple[dict, dict[str, int]]:
    series_list = list(series_list)
    champion_universe = set(champions) if champions is not None else {
        action.champion_id
        for series in series_list
        if series is not None and series.valid
        for game in series.games
        for action in game.actions
    }
    team_names: dict[str, str] = {}
    totals: dict[str, dict[str, StageCounts]] = {}
    counted_dates: set[str] = set()
    seasons: set[str] = set()
    counted_series: set[int] = set()
    skipped = {"series": 0, "games": 0}

    for series_index, series in enumerate(series_list):
        if series is None or not series.valid:
            skipped["series"] += 1
            continue
        names_by_id = {team.id: team.name for team in series.teams}
        if len(names_by_id) != 2:
            raise ValueError("A valid series must have exactly two teams")
        for team_id, team_name in names_by_id.items():
            team_names[team_id] = team_name
            totals.setdefault(team_id, {stage: StageCounts() for stage in STAGES})

        earlier_picks: set[str] = set()
        series_was_counted = False
        for game_number, game in enumerate(series.games, start=1):
            ordered_actions = sorted(game.actions, key=lambda action: action.sequence)
            game_picks = {action.champion_id for action in ordered_actions if action.kind == "pick"}
            eligible = game.finished and game.action_count == 20 and len(ordered_actions) == 20
            if not eligible:
                skipped["games"] += 1
                earlier_picks.update(game_picks)
                continue

            game_team_ids = {team.id for team in game.teams}
            if game_team_ids != set(names_by_id):
                raise ValueError(f"Valid game {game_number} has unexpected team data")
            if any(action.team_id not in names_by_id for action in ordered_actions):
                raise ValueError(f"Valid game {game_number} has an unknown drafting team")
            if any(action.kind not in ("pick", "ban") for action in ordered_actions):
                raise ValueError(f"Valid game {game_number} has an unknown draft action")
            first_pick_action = next((action for action in ordered_actions if action.kind == "pick"), None)
            if first_pick_action is None:
                raise ValueError(f"Valid game {game_number} has no pick action")

            stage_names = ["all"]
            if game_number == 1:
                stage_names.append("game1")
            elif game_number == 2:
                stage_names.append("game2")
            elif 3 <= game_number <= 5:
                stage_names.append("games3to5")

            for team_id in names_by_id:
                for stage_name in stage_names:
                    stage = totals[team_id][stage_name]
                    stage.games += 1
                    stage.series.add(series_index)
                    for list_name in LISTS:
                        for champion_id in champion_universe:
                            if champion_id not in earlier_picks:
                                stage.champions[list_name][champion_id].open += 1
                    if first_pick_action.team_id == team_id:
                        stage.first_pick_games += 1
                        for champion_id in champion_universe:
                            if champion_id not in earlier_picks:
                                stage.first_pick[champion_id].open += 1

            for action in ordered_actions:
                if action.kind == "ban":
                    opponent_id = next(team_id for team_id in names_by_id if team_id != action.team_id)
                    for stage_name in stage_names:
                        totals[action.team_id][stage_name].champions["bansByTeam"][action.champion_id].count += 1
                        totals[opponent_id][stage_name].champions["bansAgainstTeam"][action.champion_id].count += 1
                else:
                    for stage_name in stage_names:
                        totals[action.team_id][stage_name].champions["picksByTeam"][action.champion_id].count += 1
            for stage_name in stage_names:
                totals[first_pick_action.team_id][stage_name].first_pick[first_pick_action.champion_id].count += 1

            counted_dates.add(series.match_date)
            seasons.add(series.season)
            counted_series.add(series_index)
            series_was_counted = True
            earlier_picks.update(game_picks)

        if not series_was_counted:
            continue

    if len(seasons) <= 1:
        season = next(iter(seasons), "")
    else:
        season = "–".join(sorted(seasons))

    teams: list[dict] = []
    for team_id in sorted(team_names, key=lambda item: (team_names[item].casefold(), team_names[item])):
        stages: dict[str, dict] = {}
        for stage_name in STAGES:
            stage = totals[team_id][stage_name]
            stages[stage_name] = {
                "games": stage.games,
                "series": len(stage.series),
                **{list_name: ranked_champions(stage.champions[list_name]) for list_name in LISTS},
                "firstPick": {
                    "games": stage.first_pick_games,
                    "champions": ranked_champions(stage.first_pick),
                },
            }
        teams.append({"name": team_names[team_id], "stages": stages})

    result = {
        "season": season,
        "firstMatchDate": min(counted_dates) if counted_dates else "",
        "lastMatchDate": max(counted_dates) if counted_dates else "",
        "series": len(counted_series),
        "games": sum(team_stages["all"].games for team_stages in totals.values()) // 2,
        "source": "Match data provided by GRID",
        "teams": teams,
    }
    return result, skipped


def _load_jobs(data_dir: Path) -> list[tuple[str, str, str, str]]:
    index = data_dir / "lol" / "series.csv"
    if not index.is_file():
        raise FileNotFoundError(f"LCS match index not found: {index}")
    with index.open(newline="", encoding="utf-8") as source:
        rows = [row for row in csv.DictReader(source) if row.get("event", "").startswith("LCS")]
    return [
        (str(data_dir / row["file"]), row["scheduled_start"], row["event"], row["series_id"])
        for row in rows
    ]


def main() -> None:
    configured_dir = os.environ.get("STL_DATA_DIR")
    data_dir = Path(configured_dir) if configured_dir else PROJECT_ROOT.parent / "stl-hackathon-2026-grid-starter"
    if not data_dir.is_dir():
        raise SystemExit(
            f"GRID data folder not found: {data_dir}\n"
            "Get it with `git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git` "
            "next to this project, or set STL_DATA_DIR to the existing data folder."
        )

    try:
        jobs = _load_jobs(data_dir)
        if jobs:
            with ProcessPoolExecutor(max_workers=min(4, len(jobs))) as executor:
                parsed = list(executor.map(read_series_feed, jobs))
        else:
            parsed = []
    except Exception as error:
        raise SystemExit(f"scout: {error}") from error

    result, skipped = aggregate_tendencies(parsed, set(champion_ids().values()))
    missing_state = sum(series is None for series in parsed)
    invalid_series = skipped["series"] - missing_state
    output = PROJECT_ROOT / "src" / "data" / "lcsTendencies.json"
    output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Counted {result['series']} series and {result['games']} games across {len(result['teams'])} teams.")
    print(
        f"Skipped {skipped['series']} series ({missing_state} without a final full state, "
        f"{invalid_series} invalid) and {skipped['games']} games (unfinished or not exactly 20 draft actions)."
    )
    print(f"Wrote aggregate totals to {output.relative_to(PROJECT_ROOT)}.")


if __name__ == "__main__":
    main()