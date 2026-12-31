import io
import json
import unittest
from unittest.mock import patch
from dataclasses import replace

from scripts.scout import (
    ChampionCount,
    DraftAction,
    DraftGame,
    DraftSeries,
    Player,
    Team,
    aggregate_tendencies,
    aggregate_cloud9_pools,
    last_valid_finished_state,
    ranked_champions,
    read_series_feed,
)


TEAM_US = Team("us", "Us")
TEAM_THEM = Team("them", "Them")


def game(
    *,
    first_pick: str,
    picks: tuple[str, ...],
    bans: tuple[tuple[str, str], ...] = (),
    us_side: str = "blue",
    them_side: str = "red",
    finished: bool = True,
    action_count: int = 20,
    variation: str = "default",
    winner: str = "us",
) -> DraftGame:
    actions: list[DraftAction] = []
    for index in range(10):
        team_id, champion_id = bans[index] if index < len(bans) else (
            "us" if index % 2 == 0 else "them",
            f"Ban{variation}{index}",
        )
        actions.append(DraftAction("ban", team_id, champion_id, index + 1))
    pick_order = [first_pick, "them" if first_pick == "us" else "us"]
    for index in range(10):
        team_id = pick_order[index % 2]
        champion_id = picks[index] if index < len(picks) else f"{picks[0]}{variation}{index}"
        actions.append(DraftAction("pick", team_id, champion_id, index + 11))
    teams = (
        Team(TEAM_US.id, TEAM_US.name, us_side, winner == "us"),
        Team(TEAM_THEM.id, TEAM_THEM.name, them_side, winner == "them"),
    )
    return DraftGame(finished, action_count, tuple(actions), teams)


def series(*games: DraftGame, valid: bool = True, match_date: str = "2026-01-24") -> DraftSeries:
    return DraftSeries(valid, "2026", match_date, (TEAM_US, TEAM_THEM), tuple(games))


class ScoutAggregationTests(unittest.TestCase):
    def test_uses_the_last_valid_finished_recording_when_a_later_recording_is_broken(self):
        usable = {"valid": True, "games": [{"finished": True}]}
        broken = {"valid": False, "games": [{"finished": True}]}

        selected = last_valid_finished_state([
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": usable},
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": broken},
        ])

        self.assertIs(selected, usable)

    def test_does_not_fall_back_to_an_older_state_in_the_same_recording(self):
        earlier = {"valid": True, "games": [{"finished": True}]}
        latest = {"valid": False, "games": [{"finished": True}]}

        selected = last_valid_finished_state([
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": earlier},
            {"includesFullState": True, "seriesState": latest},
        ])

        self.assertIsNone(selected)

    def test_last_full_state_without_games_invalidates_earlier_state_in_recording(self):
        earlier = {"valid": True, "games": [{"finished": True}]}
        latest = {"valid": True, "games": []}

        selected = last_valid_finished_state([
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": earlier},
            {"includesFullState": True, "seriesState": latest},
        ])

        self.assertIsNone(selected)

    def test_skips_recordings_without_a_valid_finished_game(self):
        unfinished = {"valid": True, "games": [{"finished": False}]}
        usable = {"valid": True, "games": [{"finished": True}]}

        selected = last_valid_finished_state([
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": unfinished},
            {"type": "grid-started-feed"},
            {"includesFullState": True, "seriesState": usable},
        ])

        self.assertIs(selected, usable)

    def test_sides_do_not_determine_first_pick_and_drafters_get_their_actions(self):
        series_one = series(
            game(first_pick="them", picks=("Ahri",), us_side="blue", them_side="red", variation="a1"),
            game(first_pick="us", picks=("Syndra",), us_side="red", them_side="blue", variation="a2"),
        )
        series_two = series(
            game(first_pick="them", picks=("Ahri",), us_side="red", them_side="blue", variation="b1"),
            game(first_pick="us", picks=("Syndra",), us_side="blue", them_side="red", variation="b2"),
        )
        result, _ = aggregate_tendencies([series_one, series_two])
        teams = {team["name"]: team["stages"]["all"] for team in result["teams"]}

        self.assertEqual(teams["Us"]["firstPick"]["games"], 2)
        self.assertEqual(teams["Them"]["firstPick"]["games"], 2)
        self.assertEqual(teams["Us"]["firstPick"]["champions"], [{"id": "Syndra", "count": 2, "open": 2}])
        self.assertEqual(teams["Them"]["firstPick"]["champions"], [{"id": "Ahri", "count": 2, "open": 2}])
        self.assertEqual(teams["Them"]["picksByTeam"], [{"id": "Ahri", "count": 2, "open": 2, "wins": 0}])

    def test_open_denominator_excludes_champions_picked_in_earlier_games(self):
        series_one = series(
            game(first_pick="them", picks=("Ahri",), variation="a1"),
            game(first_pick="us", picks=("Syndra",), bans=(("them", "Ahri"),), variation="a2"),
        )
        series_two = series(
            game(first_pick="them", picks=("Ahri",), variation="b1"),
            game(first_pick="us", picks=("Syndra",), bans=(("them", "Ahri"),), variation="b2"),
        )
        result, _ = aggregate_tendencies([series_one, series_two])
        them = next(team["stages"]["all"] for team in result["teams"] if team["name"] == "Them")

        self.assertEqual(them["bansByTeam"], [{"id": "Ahri", "count": 2, "open": 2}])

    def test_skipped_earlier_game_picks_still_close_the_champion(self):
        series_one = series(
            game(first_pick="them", picks=("Ahri",), finished=False, variation="a1"),
            game(first_pick="us", picks=("Syndra",), bans=(("them", "Ahri"),), variation="a2"),
        )
        series_two = series(
            game(first_pick="them", picks=("Ahri",), finished=False, variation="b1"),
            game(first_pick="us", picks=("Syndra",), bans=(("them", "Ahri"),), variation="b2"),
        )
        result, skipped = aggregate_tendencies([series_one, series_two])
        them = next(team["stages"]["all"] for team in result["teams"] if team["name"] == "Them")

        self.assertEqual(skipped, {"series": 0, "games": 2})
        self.assertEqual(them["bansByTeam"], [{"id": "Ahri", "count": 2, "open": 0}])

    def test_invalid_and_missing_series_are_skipped(self):
        result, skipped = aggregate_tendencies([None, series(valid=False)])

        self.assertEqual(skipped, {"series": 2, "games": 0})
        self.assertEqual(result["series"], 0)
        self.assertEqual(result["games"], 0)

    def test_tied_counts_use_open_share_then_id_and_cap_at_eight(self):
        counts = {
            "Zed": ChampionCount(3, 6),
            "Ahri": ChampionCount(3, 6),
            "Aatrox": ChampionCount(3, 4),
            "Syndra": ChampionCount(2, 2),
            "BanOnly": ChampionCount(1, 1),
            "Bard": ChampionCount(3, 6),
            "Caitlyn": ChampionCount(3, 6),
            "Diana": ChampionCount(3, 6),
            "Ezreal": ChampionCount(3, 6),
            "Fizz": ChampionCount(3, 6),
            "Galio": ChampionCount(3, 6),
        }

        ranked = ranked_champions(counts)
        self.assertEqual(
            [item["id"] for item in ranked],
            ["Aatrox", "Ahri", "Bard", "Caitlyn", "Diana", "Ezreal", "Fizz", "Galio"],
        )


class WinAndCloud9Tests(unittest.TestCase):
    def test_reads_winners_and_trimmed_player_champions_from_the_feed(self):
        actions = [{"type": "pick" if n >= 10 else "ban", "drafter": {"id": "us"},
                    "draftable": {"name": "Ahri"}, "sequenceNumber": n} for n in range(20)]
        state = {"valid": True, "startedAt": "2026-01-01T10:00:00Z",
                 "teams": [{"id": "us", "name": "Cloud9 Kia"}, {"id": "them", "name": "Them"}],
                 "games": [{"finished": True, "draftActions": actions, "teams": [
                     {"id": "us", "won": True, "players": [
                         {"id": "p1", "name": "Thanatos ", "character": {"name": "Ahri"}}]},
                     {"id": "them", "won": False},
                 ]}]}
        feed = io.StringIO(json.dumps({"events": [{"includesFullState": True, "seriesState": state}]}))
        with patch("scripts.scout.zstd.open", return_value=feed), patch("scripts.scout.champion_ids", return_value={"ahri": "Ahri"}):
            parsed = read_series_feed(("unused", "2026-01-01", "LCS 2026", "example-123"))
        self.assertIsNotNone(parsed)
        cloud9, opponent = parsed.games[0].teams
        self.assertTrue(cloud9.won)
        self.assertFalse(opponent.won)
        self.assertEqual(cloud9.players, (Player("p1", "Thanatos", "Ahri"),))
        self.assertEqual(parsed.id, "example-123")

    def test_wins_by_stage_and_pick(self):
        matches = [
            series(game(first_pick="us", picks=("Ahri",), winner="us", variation="a1"),
                   game(first_pick="us", picks=("Diana",), winner="them", variation="a2"),
                   game(first_pick="us", picks=("Syndra",), winner="us", variation="a3")),
            series(game(first_pick="us", picks=("Ahri",), winner="them", variation="b1"),
                   game(first_pick="us", picks=("Diana",), winner="them", variation="b2"),
                   game(first_pick="us", picks=("Syndra",), winner="us", variation="b3")),
        ]
        result, _ = aggregate_tendencies(matches)
        us = next(team["stages"] for team in result["teams"] if team["name"] == "Us")
        them = next(team["stages"] for team in result["teams"] if team["name"] == "Them")
        self.assertEqual([us[stage]["wins"] for stage in ("all", "game1", "game2", "games3to5")], [3, 1, 0, 2])
        self.assertEqual([them[stage]["wins"] for stage in ("all", "game1", "game2", "games3to5")], [3, 1, 2, 0])
        picks = {pick["id"]: pick for pick in us["all"]["picksByTeam"]}
        self.assertEqual(picks["Ahri"]["wins"], 1)
        self.assertEqual(picks["Diana"]["wins"], 0)
        self.assertEqual(picks["Syndra"]["wins"], 2)
        self.assertTrue(all("wins" not in ban for ban in us["all"]["bansByTeam"]))

    def test_finished_games_need_exactly_one_winner_and_error_names_series(self):
        original = game(first_pick="us", picks=("Ahri",))
        for flags in ((False, False), (True, True)):
            with self.subTest(flags=flags):
                broken = replace(original, teams=tuple(replace(team, won=flag) for team, flag in zip(original.teams, flags)))
                # Even a finished game skipped for incomplete drafting must have a result.
                broken = replace(broken, action_count=19)
                with self.assertRaisesRegex(ValueError, "Series example-123.*exactly one winner"):
                    aggregate_tendencies([replace(series(broken), id="example-123")])

    @staticmethod
    def cloud9_series(number, top_champion, *, old_top=False, unknown=False, won=True):
        names = ["Former" if old_top else "Unknown" if unknown else "Thanatos ", "Blaber", "Loki", "Tactical", "Vulcan"]
        champions = [top_champion, "Vi", "Ahri", "Ashe", "Bard"]
        players = tuple(Player(name.strip(), name, champ) for name, champ in zip(names, champions))
        draft = game(first_pick="us", picks=("Ahri",), winner="us" if won else "them", variation=str(number))
        cloud9 = Team("us", "Cloud9 Kia", "blue", won, players)
        opponent = Team("them", "Them", "red", not won)
        draft = replace(draft, teams=(cloud9, opponent))
        match_date = f"2026-01-{number:02}"
        return DraftSeries(True, "2026", match_date, (Team("us", "Cloud9 Kia"), TEAM_THEM), (draft,), str(number))

    def test_current_lineup_counts_individual_games_excluding_departed_player_and_breaks_ties_by_id(self):
        matches = [self.cloud9_series(1, "Zed", old_top=True)]
        matches += [self.cloud9_series(n, "Bard", won=n % 2 == 0) for n in range(2, 6)]
        matches += [self.cloud9_series(n, "Ahri", won=n % 2 == 0) for n in range(6, 10)]
        matches += [self.cloud9_series(n, "Caitlyn", won=n % 2 == 0) for n in range(10, 12)]
        pools = aggregate_cloud9_pools(reversed(matches))
        self.assertEqual(pools["firstMatchDate"], "2026-01-01")
        self.assertEqual(pools["lastMatchDate"], "2026-01-11")
        self.assertEqual(pools["roles"]["top"], {"games": 10, "champions": [
            {"id": "Ahri", "count": 4, "wins": 2, "level": "comfort"},
            {"id": "Bard", "count": 4, "wins": 2, "level": "comfort"},
            {"id": "Caitlyn", "count": 2, "wins": 1, "level": "playable"},
        ]})
        self.assertEqual(pools["roles"]["jungle"]["games"], 11)
        self.assertNotIn("Former", str(pools))
        self.assertNotIn("Thanatos", str(pools))

    def test_last_counted_game_in_series_determines_the_lineup(self):
        earlier = self.cloud9_series(1, "Ahri", old_top=True)
        last = self.cloud9_series(2, "Bard")
        combined = replace(earlier, games=(earlier.games[0], last.games[0]), started_at="2026-01-01T10:00:00Z")
        pools = aggregate_cloud9_pools([combined])
        self.assertEqual(pools["roles"]["top"]["games"], 1)

    def test_unknown_current_player_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Unknown Cloud9 Kia lineup player: Unknown"):
            aggregate_cloud9_pools([self.cloud9_series(1, "Ahri", unknown=True)])

    def test_comfort_and_playable_caps_and_single_pick_cutoff(self):
        names = ["A", "B", "C", "D", "E"]
        picks = [name for name in names for _ in range(4)] + [name for name in ("F", "G", "H", "I") for _ in range(2)] + ["J"]
        matches = [self.cloud9_series(i, champ) for i, champ in enumerate(picks, 1)]
        champions = aggregate_cloud9_pools(matches)["roles"]["top"]["champions"]
        self.assertEqual([entry["id"] for entry in champions], list("ABCDEFGH"))
        self.assertEqual([entry["level"] for entry in champions], ["comfort"] * 4 + ["playable"] * 4)


if __name__ == "__main__":
    unittest.main()