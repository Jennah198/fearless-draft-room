import unittest

from scripts.scout import (
    ChampionCount,
    DraftAction,
    DraftGame,
    DraftSeries,
    Team,
    aggregate_tendencies,
    last_valid_finished_state,
    ranked_champions,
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
        Team(TEAM_US.id, TEAM_US.name, us_side),
        Team(TEAM_THEM.id, TEAM_THEM.name, them_side),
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
        self.assertEqual(teams["Them"]["picksByTeam"], [{"id": "Ahri", "count": 2, "open": 2}])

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


if __name__ == "__main__":
    unittest.main()