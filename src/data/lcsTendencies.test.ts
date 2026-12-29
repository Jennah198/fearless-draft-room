import { describe, expect, it } from 'vitest'
import { CHAMPIONS } from './champions'
import { lcsTendencies } from './lcsTendencies'

describe('LCS tendencies data', () => {
  it('uses champion ids from the champion list', () => {
    const knownIds = new Set(CHAMPIONS.map((champion) => champion.id))

    for (const team of lcsTendencies.teams) {
      for (const stage of Object.values(team.stages)) {
        const lists = [
          stage.bansByTeam,
          stage.bansAgainstTeam,
          stage.picksByTeam,
          stage.firstPick.champions,
        ]
        for (const champions of lists) {
          for (const champion of champions) {
            expect(knownIds.has(champion.id), `${team.name}: ${champion.id}`).toBe(true)
          }
        }
      }
    }
  })

  it('keeps champion counts within their open-game denominators', () => {
    for (const team of lcsTendencies.teams) {
      for (const stage of Object.values(team.stages)) {
        const lists = [stage.bansByTeam, stage.bansAgainstTeam, stage.picksByTeam]
        for (const champions of lists) {
          for (const champion of champions) {
            expect(champion.count).toBeLessThanOrEqual(champion.open)
            expect(champion.open).toBeLessThanOrEqual(stage.games)
          }
        }
        expect(stage.firstPick.games).toBeLessThanOrEqual(stage.games)
        for (const champion of stage.firstPick.champions) {
          expect(champion.count).toBeLessThanOrEqual(champion.open)
          expect(champion.open).toBeLessThanOrEqual(stage.firstPick.games)
          expect(champion.open).toBeLessThanOrEqual(stage.games)
        }
      }
    }
  })
})