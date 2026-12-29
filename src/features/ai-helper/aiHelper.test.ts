import { afterEach, describe, expect, it, vi } from 'vitest'
import { createExample } from '../../data/example'
import { createSeries } from '../../rules'
import type { DraftFacts } from './draftFacts'
import { draftFacts } from './draftFacts'
import {
  cachedSuggestions,
  checkSuggestions,
  checkedLine,
  clearSuggestionCache,
  readinessMessage,
  rememberSuggestions,
  requestSuggestions,
  serializeFacts,
  suggestionErrorText,
  type Suggestion,
} from './aiHelper'

function makeFacts() {
  const { pools } = createExample()
  const series = createSeries(5)
  return { facts: draftFacts(series, 0, pools), pools }
}

const suggestion: Suggestion = {
  role: 'mid',
  champion: 'Azir',
  advice: 'pick now',
  reason: 'Azir is free for mid with four games after this one.',
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('AI helper logic', () => {
  afterEach(() => {
    vi.useRealTimers()
    clearSuggestionCache()
  })

  it('sends only anonymized draft facts when explicitly requested', async () => {
    const { facts } = makeFacts()
    const fetchMock = vi.fn<typeof fetch>(async () => response({ suggestions: [suggestion] }))

    const result = await requestSuggestions(facts, fetchMock)
    const [url, init] = fetchMock.mock.calls[0]!
    const sentFacts = JSON.parse(String(init?.body)) as object

    expect(result).toEqual({ ok: true, suggestions: [suggestion] })
    expect(url).toBe('/api/suggest')
    expect(init?.method).toBe('POST')
    expect(sentFacts).toEqual(facts)
    expect(JSON.stringify(sentFacts)).not.toContain('Lulit')
    expect(JSON.stringify(sentFacts)).not.toContain('Abel')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('checks free champions, repeat champions, advice rules and malformed answers', () => {
    const { facts } = makeFacts()
    const result = checkSuggestions({ suggestions: [
      suggestion,
      { ...suggestion, role: 'top', champion: 'NotFree' },
      { ...suggestion, champion: 'Azir', role: 'top' },
    ] }, facts)

    expect(result).toEqual([suggestion])
    expect(checkSuggestions({ suggestions: 'not an array' }, facts)).toEqual([])

    const finalGame = { ...facts, gameNumber: facts.bestOf }
    expect(checkSuggestions({ suggestions: [{ ...suggestion, advice: 'save for later' }] }, finalGame)).toEqual([])
    const modeOff = { ...facts, mode: 'off' as const }
    expect(checkSuggestions({ suggestions: [{ ...suggestion, advice: 'save for later' }] }, modeOff)).toEqual([])
  })

  it('rejects save advice when there is no other champion free for that role', () => {
    const { facts } = makeFacts()
    const singleChampion = {
      ...facts,
      roles: { ...facts.roles, mid: { comfort: ['Azir'], playable: [] } },
    }

    expect(checkSuggestions({ suggestions: [{ ...suggestion, advice: 'save for later' }] }, singleChampion)).toEqual([])
  })

  it('explains when the draft or all player pools have no advice options', () => {
    const { facts } = makeFacts()
    expect(readinessMessage(facts)).toBeNull()
    expect(readinessMessage({
      ...facts,
      draft: { ...facts.draft, us: { ...facts.draft.us, picks: ['A', 'B', 'C', 'D', 'E'] } },
    })).toBe('Our five picks are in for this game.')
    expect(readinessMessage({
      ...facts,
      roles: {
        top: { comfort: [], playable: [] },
        jungle: { comfort: [], playable: [] },
        mid: { comfort: [], playable: [] },
        bot: { comfort: [], playable: [] },
        support: { comfort: [], playable: [] },
      } satisfies DraftFacts['roles'],
    })).toBe('No player has a pool champion left for this game.')
  })

  it('builds the checked line from the selected role facts and local player name', () => {
    const { facts } = makeFacts()
    const counts = facts.roles.mid

    expect(checkedLine('mid', 'Lulit', facts)).toBe(
      `Checked: ${counts.comfort.length} comfort and ${counts.playable.length} playable left for Lulit, 4 games after this one.`,
    )
    expect(checkedLine('mid', 'Lulit', { ...facts, gameNumber: 4 })).toContain('1 game after this one.')
  })

  it('uses the same successful answer from memory for identical facts only', () => {
    const { facts } = makeFacts()
    rememberSuggestions(facts, [suggestion])

    expect(cachedSuggestions(facts)).toEqual([suggestion])
    expect(cachedSuggestions({ ...facts, gameNumber: 2 })).toBeNull()
    expect(serializeFacts(facts)).not.toContain('playerName')
  })

  it('explains server errors, network failures and unavailable development endpoints', async () => {
    const { facts } = makeFacts()
    const errors = ['busy', 'not-set-up', 'unavailable'] as const
    const fetchMock = vi.fn<typeof fetch>()
    for (const code of errors) fetchMock.mockResolvedValueOnce(response({ error: code }, code === 'busy' ? 429 : 503))

    for (const code of errors) {
      const result = await requestSuggestions(facts, fetchMock)
      expect(result).toEqual({ ok: false, error: code })
      expect(suggestionErrorText(code)).toContain('The rest of the app still works.')
    }

    const network = await requestSuggestions(facts, vi.fn<typeof fetch>(async () => { throw new Error('offline') }))
    expect(network).toEqual({ ok: false, error: 'network' })
    expect(suggestionErrorText('network')).toContain('The rest of the app still works.')
    const devUnavailable = await requestSuggestions(facts, vi.fn<typeof fetch>(async () => new Response('<html>Vite</html>')))
    expect(devUnavailable).toEqual({ ok: false, error: 'unavailable' })
  })

  it('stops waiting after 25 seconds and aborts the fake request', async () => {
    vi.useFakeTimers()
    const { facts } = makeFacts()
    const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined))
    const pending = requestSuggestions(facts, fetchMock)
    await Promise.resolve()

    expect(fetchMock).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(25_000)

    expect(await pending).toEqual({ ok: false, error: 'timeout' })
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
    expect(suggestionErrorText('timeout')).toContain('The rest of the app still works.')
  })
})