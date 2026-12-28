import { describe, expect, it } from 'vitest'
import { CHAMPIONS, championById, championImage, DATA_VERSION, searchChampions } from './champions'

const names = (query: string) => searchChampions(query).map((c) => c.name)

describe('the champion list', () => {
  it('has no champion twice', () => {
    expect(new Set(CHAMPIONS.map((c) => c.id)).size).toBe(CHAMPIONS.length)
    expect(new Set(CHAMPIONS.map((c) => c.name)).size).toBe(CHAMPIONS.length)
  })

  it('finds a champion by id, even when the name differs', () => {
    expect(championById('MonkeyKing')?.name).toBe('Wukong')
    expect(championById('Nobody')).toBeUndefined()
  })

  it('points at the portrait from the same data version', () => {
    expect(championImage('Ahri')).toBe(
      `https://ddragon.leagueoflegends.com/cdn/${DATA_VERSION}/img/champion/Ahri.png`,
    )
  })
})

describe('searching champions', () => {
  it('shows everyone until something is typed', () => {
    expect(searchChampions('  ')).toHaveLength(CHAMPIONS.length)
  })

  it.each([
    ['kaisa', "Kai'Sa"],
    ["KAI'S", "Kai'Sa"],
    ['lee s', 'Lee Sin'],
    ['leesin', 'Lee Sin'],
    ['mundo', 'Dr. Mundo'],
    ['wuk', 'Wukong'],
    ['willump', 'Nunu & Willump'],
  ])('finds %s', (query, name) => {
    expect(names(query)[0]).toBe(name)
  })

  it('puts names that start with the query before names that contain it', () => {
    const found = names('vi')
    expect(found.indexOf('Vi')).toBeLessThan(found.indexOf('Sivir'))
    expect(found.indexOf('Viktor')).toBeLessThan(found.indexOf('Sivir'))
  })

  it('returns nothing for a name that does not exist', () => {
    expect(names('zzz')).toEqual([])
  })
})
