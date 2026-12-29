declare const process: { env: { GROQ_API_KEY?: string } }

const ROLES = ['top', 'jungle', 'mid', 'bot', 'support'] as const
const MODES = ['hard', 'soft', 'ironman', 'off'] as const
const TEAMS = ['us', 'them'] as const
const SIDES = ['blue', 'red'] as const
const ADVICE = ['pick now', 'save for later'] as const
const MAX_BODY_BYTES = 10 * 1024
const MAX_CONCURRENT_REQUESTS = 4
const REQUEST_TIMEOUT_MS = 20_000
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const ID_PATTERN = /^[A-Za-z0-9]{1,20}$/

type Role = (typeof ROLES)[number]
type Team = (typeof TEAMS)[number]
type Advice = (typeof ADVICE)[number]
interface Facts {
  gameNumber: number
  bestOf: 3 | 5
  mode: (typeof MODES)[number]
  ourSide: (typeof SIDES)[number]
  firstPick: Team
  draft: Record<Team, { bans: string[]; picks: string[] }>
  roles: Record<Role, { comfort: string[]; playable: string[] }>
}
interface Suggestion {
  role: Role
  champion: string
  advice: Advice
  reason: string
}

let requestsInFlight = 0

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return isRecord(value) && Object.keys(value).length === keys.length && keys.every((key) => key in value)
}

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 30 && value.every(
    (item) => typeof item === 'string' && ID_PATTERN.test(item),
  )
}

function isFacts(value: unknown): value is Facts {
  if (!hasExactKeys(value, ['gameNumber', 'bestOf', 'mode', 'ourSide', 'firstPick', 'draft', 'roles'])) return false
  if (value.bestOf !== 3 && value.bestOf !== 5) return false
  if (!Number.isInteger(value.gameNumber) || (value.gameNumber as number) < 1 || (value.gameNumber as number) > value.bestOf) return false
  if (!MODES.includes(value.mode as (typeof MODES)[number])) return false
  if (!SIDES.includes(value.ourSide as (typeof SIDES)[number])) return false
  if (!TEAMS.includes(value.firstPick as Team)) return false

  if (!hasExactKeys(value.draft, TEAMS)) return false
  for (const team of TEAMS) {
    const teamDraft = value.draft[team]
    if (!hasExactKeys(teamDraft, ['bans', 'picks'])) return false
    if (!isIdList(teamDraft.bans) || !isIdList(teamDraft.picks)) return false
  }

  if (!hasExactKeys(value.roles, ROLES)) return false
  for (const role of ROLES) {
    const pool = value.roles[role]
    if (!hasExactKeys(pool, ['comfort', 'playable'])) return false
    if (!isIdList(pool.comfort) || !isIdList(pool.playable)) return false
  }
  return true
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host.toLowerCase() === new URL(request.url).host.toLowerCase()
  } catch {
    return false
  }
}

async function readBody(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const contentLength = request.headers.get('content-length')
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > MAX_BODY_BYTES) {
    return { ok: false }
  }

  const reader = request.body?.getReader()
  if (!reader) return { ok: false }
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined)
        return { ok: false }
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(totalBytes)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) as unknown }
  } catch {
    return { ok: false }
  }
}

function response(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function error(code: 'bad-request' | 'not-allowed' | 'busy' | 'not-set-up' | 'unavailable'): Response {
  const status = code === 'bad-request' ? 400
    : code === 'not-allowed' ? 403
      : code === 'busy' ? 429
        : code === 'not-set-up' ? 503
          : 502
  return response({ error: code }, status)
}

function schema() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['suggestions'],
    properties: {
      suggestions: {
        type: 'array',
        minItems: 1,
        maxItems: 3,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['role', 'champion', 'advice', 'reason'],
          properties: {
            role: { type: 'string', enum: ROLES },
            champion: { type: 'string' },
            advice: { type: 'string', enum: ADVICE },
            reason: { type: 'string', description: 'One short, simple sentence.' },
          },
        },
      },
    },
  }
}

function adviceFacts(facts: Facts) {
  return {
    ...facts,
    gamesLeftAfterThis: facts.bestOf - facts.gameNumber,
    roleCounts: Object.fromEntries(ROLES.map((role) => [role, {
      comfort: facts.roles[role].comfort.length,
      playable: facts.roles[role].playable.length,
    }])),
  }
}

function requestBody(facts: Facts, model: string) {
  return {
    model,
    reasoning_effort: 'low',
    include_reasoning: false,
    max_completion_tokens: 2000,
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'draft_suggestions', strict: true, schema: schema() },
    },
    messages: [
      {
        role: 'system',
        content: `You help a League of Legends coach spend champions across a Fearless Draft series.
What a pick costs depends on the mode:
- hard: a champion picked by either team is gone for both teams in later games.
- soft: a champion is gone in later games only for the team that picked it.
- ironman: like hard, and banned champions are gone in later games too.
- off: nothing is lost between games.
Give one to three suggestions, most important first. Start with the role that has the
fewest comfort champions left for the games that remain.
- "save for later": this champion is worth keeping, and the role has another free
  champion to play now.
- "pick now": the role can afford it, or there is no later game to save it for.
Choose only champions from that role's comfort or playable list.
Each reason is one short sentence in simple English. It must use the numbers given: how
many comfort or playable champions the role has left, and how many games remain. Name
the champion to play instead when you say "save for later".
Never describe a champion's strength, style, abilities, win rate or patch.
Never say "save for later" in the last game or when the mode is off.
Good reason: "Orianna is the only comfort mid left with 2 games to go, so play Syndra
now."
Bad reason: "Strong lane bully with good sustain."`,
      },
      { role: 'user', content: JSON.stringify(adviceFacts(facts)) },
    ],
  }
}

function checkedSuggestions(value: unknown, facts: Facts): Suggestion[] {
  if (!hasExactKeys(value, ['suggestions']) || !Array.isArray(value.suggestions)
    || value.suggestions.length < 1 || value.suggestions.length > 3) return []

  const seenChampions = new Set<string>()
  const suggestions: Suggestion[] = []
  for (const item of value.suggestions) {
    if (!hasExactKeys(item, ['role', 'champion', 'advice', 'reason'])) continue
    const { role, champion, advice, reason } = item
    if (typeof role !== 'string' || !ROLES.includes(role as Role)) continue
    if (typeof champion !== 'string' || !ID_PATTERN.test(champion) || seenChampions.has(champion)) continue
    if (typeof advice !== 'string' || !ADVICE.includes(advice as Advice)) continue
    if (typeof reason !== 'string' || reason.trim().length === 0 || reason.length > 240) continue
    if (/[\r\n\u0000-\u001f]/.test(reason)) continue
    if (advice === 'save for later' && (facts.gameNumber === facts.bestOf || facts.mode === 'off')) continue

    const rolePool = facts.roles[role as Role]
    if (![...rolePool.comfort, ...rolePool.playable].includes(champion)) continue
    if (advice === 'save for later'
      && ![...rolePool.comfort, ...rolePool.playable].some((available) => available !== champion)) continue
    seenChampions.add(champion)
    suggestions.push({ role: role as Role, champion, advice: advice as Advice, reason: reason.trim() })
  }
  return suggestions
}

async function groqSuggestions(facts: Facts, apiKey: string): Promise<Suggestion[] | 'busy' | 'unavailable'> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout>
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error('deadline'))
    }, REQUEST_TIMEOUT_MS)
  })

  try {
    const ask = (model: string) => fetch(GROQ_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(requestBody(facts, model)),
      signal: controller.signal,
    })

    let upstream = await Promise.race([ask('openai/gpt-oss-120b'), deadline])
    if (upstream.status === 429 || (upstream.status >= 500 && upstream.status < 600)) {
      upstream = await Promise.race([ask('openai/gpt-oss-20b'), deadline])
    }
    if (upstream.status === 429) return 'busy'
    if (!upstream.ok) return 'unavailable'

    const text = await Promise.race([upstream.text(), deadline])
    let payload: unknown
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      return 'unavailable'
    }
    if (!isRecord(payload) || !Array.isArray(payload.choices)) return 'unavailable'
    const firstChoice = payload.choices[0]
    if (!isRecord(firstChoice) || !isRecord(firstChoice.message)
      || typeof firstChoice.message.content !== 'string') return 'unavailable'

    let answer: unknown
    try {
      answer = JSON.parse(firstChoice.message.content) as unknown
    } catch {
      return 'unavailable'
    }
    const suggestions = checkedSuggestions(answer, facts)
    return suggestions.length ? suggestions : 'unavailable'
  } catch {
    return 'unavailable'
  } finally {
    clearTimeout(timer!)
  }
}

/** Vercel serverless endpoint for privacy-limited draft suggestions. */
export async function POST(request: Request): Promise<Response> {
  if (request.method !== 'POST') return error('bad-request')
  if (!sameOrigin(request)) return error('not-allowed')

  const body = await readBody(request)
  if (!body.ok || !isFacts(body.value)) return error('bad-request')
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) return error('not-set-up')
  if (requestsInFlight >= MAX_CONCURRENT_REQUESTS) return error('busy')

  requestsInFlight += 1
  try {
    const result = await groqSuggestions(body.value, apiKey)
    if (result === 'busy') return error('busy')
    if (result === 'unavailable') return error('unavailable')
    return response({ suggestions: result }, 200)
  } finally {
    requestsInFlight -= 1
  }
}