import type { DraftFacts } from './draftFacts'
import type { PlayerRole } from '../../rules'
import { savedExample, type SavedExample } from './savedExample'

export interface Suggestion {
  role: PlayerRole
  play: string
  save: string | null
  reason: string
}

export type SuggestionError = 'busy' | 'not-set-up' | 'unavailable' | 'network' | 'timeout' | 'cancelled'

export type SuggestionRequest =
  | { ok: true; suggestions: Suggestion[] }
  | { ok: false; error: SuggestionError }

const ROLES: readonly PlayerRole[] = ['top', 'jungle', 'mid', 'bot', 'support']
const ID_PATTERN = /^[A-Za-z0-9]{1,20}$/
const cache = new Map<string, Suggestion[]>()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => key in value)
}

export function serializeFacts(facts: DraftFacts): string {
  return JSON.stringify(facts)
}

function reasonNamesChampion(reason: string, facts: DraftFacts): boolean {
  const ids = new Set<string>()
  for (const team of ['us', 'them'] as const) {
    for (const id of [...facts.draft[team].bans, ...facts.draft[team].picks]) ids.add(id)
  }
  for (const role of ROLES) {
    for (const id of [...facts.roles[role].comfort, ...facts.roles[role].playable]) ids.add(id)
  }
  return [...ids].some((id) => new RegExp(`(?:^|[^A-Za-z0-9])${id}(?:$|[^A-Za-z0-9])`, 'i').test(reason))
}

/** Checks the server response against the current role pools before it reaches the screen. */
export function checkSuggestions(value: unknown, facts: DraftFacts): Suggestion[] {
  if (!hasExactKeys(value, ['suggestions']) || !Array.isArray(value.suggestions)
    || value.suggestions.length < 1 || value.suggestions.length > 3) return []

  const seenRoles = new Set<PlayerRole>()
  const checked: Suggestion[] = []
  for (const item of value.suggestions) {
    if (!hasExactKeys(item, ['role', 'play', 'save', 'reason'])) continue
    const { role, play, save, reason } = item
    if (typeof role !== 'string' || !ROLES.includes(role as PlayerRole)) continue
    if (seenRoles.has(role as PlayerRole)) continue
    if (typeof play !== 'string' || !ID_PATTERN.test(play)) continue
    if (typeof reason !== 'string' || reason.length > 240) continue
    if (/[\r\n\u0000-\u001f]/.test(reason)) continue

    const pool = facts.roles[role as PlayerRole]
    if (![...pool.comfort, ...pool.playable].includes(play)) continue
    const checkedSave = typeof save === 'string'
      && ID_PATTERN.test(save)
      && save !== play
      && pool.comfort.includes(save)
      && facts.gameNumber !== facts.bestOf
      && facts.mode !== 'off'
      ? save
      : null

    seenRoles.add(role as PlayerRole)
    checked.push({
      role: role as PlayerRole,
      play,
      save: checkedSave,
      reason: reasonNamesChampion(reason, facts) ? '' : reason.trim(),
    })
  }
  return checked
}

export function readinessMessage(facts: DraftFacts): string | null {
  if (facts.draft.us.picks.length >= 5) return 'Our five picks are in for this game.'
  if (ROLES.every((role) => facts.roles[role].comfort.length + facts.roles[role].playable.length === 0)) {
    return 'No player has a pool champion left for this game.'
  }
  return null
}

export function checkedLine(role: PlayerRole, playerName: string, facts: DraftFacts): string {
  const pool = facts.roles[role]
  const gamesLeft = facts.bestOf - facts.gameNumber
  const gamesText = `${gamesLeft} game${gamesLeft === 1 ? '' : 's'}`
  return `Checked: ${pool.comfort.length} comfort and ${pool.playable.length} playable left for ${playerName}, ${gamesText} after this one.`
}

export function suggestionErrorText(error: SuggestionError): string {
  const message = error === 'busy'
    ? 'The free daily limit may be reached. Try again later.'
    : error === 'not-set-up'
      ? 'The AI helper is not set up right now.'
      : error === 'network'
        ? 'Could not reach the AI helper. Check your connection.'
        : error === 'timeout'
          ? 'The AI helper took too long to answer. Try again.'
          : 'AI suggestions are unavailable right now.'
  return `${message} The rest of the app still works.`
}

export function cachedSuggestions(facts: DraftFacts): Suggestion[] | null {
  return cache.get(serializeFacts(facts)) ?? null
}

export function rememberSuggestions(facts: DraftFacts, suggestions: Suggestion[]): void {
  const key = serializeFacts(facts)
  cache.delete(key)
  cache.set(key, suggestions)
  if (cache.size > 10) cache.delete(cache.keys().next().value as string)
}

export function savedSuggestionsForFacts(
  facts: DraftFacts,
  example: SavedExample | null = savedExample,
): { date: string; suggestions: Suggestion[] } | null {
  if (!example || serializeFacts(example.facts) !== serializeFacts(facts)) return null
  const suggestions = checkSuggestions({ suggestions: example.suggestions }, facts)
  return suggestions.length ? { date: example.date, suggestions } : null
}

export function suggestionsForDisplay(
  facts: DraftFacts,
  answer: { key: string; suggestions: Suggestion[] } | null,
  hasError: boolean,
): { suggestions: Suggestion[]; savedAnswerDate: string | null } {
  const answerForFacts = answer?.key === serializeFacts(facts) ? answer.suggestions : null
  const inMemory = answerForFacts?.length ? answerForFacts : cachedSuggestions(facts)
  if (inMemory?.length) return { suggestions: inMemory, savedAnswerDate: null }

  const savedAnswer = hasError ? savedSuggestionsForFacts(facts) : null
  return {
    suggestions: savedAnswer?.suggestions ?? [],
    savedAnswerDate: savedAnswer?.date ?? null,
  }
}

export function clearSuggestionCache(): void {
  cache.clear()
}

export async function requestSuggestions(
  facts: DraftFacts,
  fetcher: typeof fetch,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<SuggestionRequest> {
  if (options.signal?.aborted) return { ok: false, error: 'cancelled' }
  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? 25_000
  let timedOut = false
  let rejectAbort: (reason: unknown) => void = () => undefined
  const aborted = new Promise<never>((_, reject) => {
    rejectAbort = reject
  })
  const abortFromCaller = () => {
    controller.abort()
    rejectAbort(new Error('cancelled'))
  }
  if (options.signal?.aborted) abortFromCaller()
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true })

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
    rejectAbort(new Error('timeout'))
  }, timeoutMs)

  const performRequest = async (): Promise<SuggestionRequest> => {
    let response: Response
    try {
      response = await fetcher('/api/suggest', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: serializeFacts(facts),
        signal: controller.signal,
      })
    } catch {
      if (options.signal?.aborted) return { ok: false, error: 'cancelled' }
      return { ok: false, error: 'network' }
    }

    let payload: unknown
    try {
      payload = await response.json() as unknown
    } catch {
      return { ok: false, error: 'unavailable' }
    }

    if (!response.ok) {
      const code = isRecord(payload) ? payload.error : undefined
      return {
        ok: false,
        error: code === 'busy' || code === 'not-set-up' || code === 'unavailable' ? code : 'unavailable',
      }
    }

    const suggestions = checkSuggestions(payload, facts)
    return suggestions.length
      ? { ok: true, suggestions }
      : { ok: false, error: 'unavailable' }
  }

  try {
    return await Promise.race([performRequest(), aborted])
  } catch {
    if (timedOut) return { ok: false, error: 'timeout' }
    if (options.signal?.aborted) return { ok: false, error: 'cancelled' }
    return { ok: false, error: 'network' }
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', abortFromCaller)
  }
}