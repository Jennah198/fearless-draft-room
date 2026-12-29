import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../../../api/suggest'

const host = 'https://draft.example'

function makeFacts() {
  return {
    gameNumber: 2,
    bestOf: 5,
    mode: 'hard',
    ourSide: 'red',
    firstPick: 'them',
    draft: {
      us: { bans: ['Yone'], picks: ['Vi'] },
      them: { bans: ['Ahri'], picks: ['Taliyah'] },
    },
    roles: {
      top: { comfort: ['Gnar'], playable: ['Renekton'] },
      jungle: { comfort: ['Vi'], playable: ['Maokai'] },
      mid: { comfort: ['Ahri'], playable: ['Syndra'] },
      bot: { comfort: ['Jinx'], playable: ['Ashe'] },
      support: { comfort: ['Rell'], playable: ['Leona'] },
    },
  }
}

function makeRequest(body: string, origin = host): Request {
  return new Request(`${host}/api/suggest`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body,
  })
}

function suggestion(
  role = 'mid',
  play = 'Syndra',
  save: string | null = null,
  reason = 'Mid has 1 comfort and 1 playable champion left with 3 games after this one.',
) {
  return { role, play, save, reason }
}

function groqResponse(suggestions: unknown, status = 200): Response {
  return new Response(JSON.stringify({
    choices: [{ message: { content: JSON.stringify({ suggestions }) } }],
  }), { status, headers: { 'content-type': 'application/json' } })
}

async function json(response: Response): Promise<unknown> {
  return response.json() as Promise<unknown>
}

describe('AI suggestion endpoint', () => {
  beforeEach(() => {
    vi.stubEnv('GROQ_API_KEY', 'fake-test-key')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('rejects malformed or non-exact facts before calling Groq', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const invalid = makeFacts() as ReturnType<typeof makeFacts> & { playerName: string }
    invalid.playerName = 'Coach name'

    const response = await POST(makeRequest(JSON.stringify(invalid)))

    expect(response.status).toBe(400)
    expect(await json(response)).toEqual({ error: 'bad-request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects unknown roles, malformed champion ids, and lists over 30 entries', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const unknownRole = makeFacts() as ReturnType<typeof makeFacts> & { roles: Record<string, unknown> }
    unknownRole.roles.adc = { comfort: [], playable: [] }
    const badId = makeFacts()
    badId.roles.mid.comfort = ['Ahri-Prime']
    const tooMany = makeFacts()
    tooMany.roles.mid.comfort = Array.from({ length: 31 }, (_, index) => `A${index}`)

    for (const facts of [unknownRole, badId, tooMany]) {
      const response = await POST(makeRequest(JSON.stringify(facts)))
      expect(response.status).toBe(400)
      expect(await json(response)).toEqual({ error: 'bad-request' })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects cross-origin and missing-origin requests without calling Groq', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const crossOrigin = await POST(makeRequest(JSON.stringify(makeFacts()), 'https://other.example'))
    const missingOrigin = await POST(new Request(`${host}/api/suggest`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(makeFacts()),
    }))

    expect(crossOrigin.status).toBe(403)
    expect(await json(crossOrigin)).toEqual({ error: 'not-allowed' })
    expect(missingOrigin.status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a body over 10 KB even without a content-length header', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const request = makeRequest('x'.repeat(10 * 1024 + 1))

    const response = await POST(request)

    expect(request.headers.has('content-length')).toBe(false)
    expect(response.status).toBe(400)
    expect(await json(response)).toEqual({ error: 'bad-request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns not-set-up when the key is absent without disclosing configuration', async () => {
    vi.stubEnv('GROQ_API_KEY', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))

    expect(response.status).toBe(503)
    expect(await json(response)).toEqual({ error: 'not-set-up' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends the strict schema, low reasoning settings and anonymized facts', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([suggestion()]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))
    const [url, init] = fetchMock.mock.calls[0]!
    const sent = JSON.parse(String(init?.body)) as Record<string, unknown>
    const format = sent.response_format as { json_schema: { strict: boolean; schema: Record<string, unknown> } }
    const messages = sent.messages as { role: string; content: string }[]

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [suggestion()] })
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions')
    expect(sent).toMatchObject({
      model: 'openai/gpt-oss-120b',
      reasoning_effort: 'low',
      include_reasoning: false,
      max_completion_tokens: 2000,
      response_format: { type: 'json_schema' },
    })
    expect(format.json_schema.strict).toBe(true)
    expect(format.json_schema.schema).toMatchObject({ additionalProperties: false })
    const suggestionSchema = (format.json_schema.schema.properties as Record<string, {
      items: { additionalProperties?: boolean; required?: string[]; properties?: Record<string, { type?: unknown }> }
    }>).suggestions
    expect(suggestionSchema?.items.additionalProperties).toBe(false)
    expect(suggestionSchema?.items.required).toEqual(['role', 'play', 'save', 'reason'])
    expect(suggestionSchema?.items.properties?.save?.type).toEqual(['string', 'null'])
    expect(messages[0]?.content).toContain('win rate or patch')
    expect(messages[0]?.content).toContain('each for a different role')
    expect(messages[0]?.content).toContain('Never name a champion in the reason')
    expect(messages[0]?.content).toContain("Always count games as 'games after this one', using gamesLeftAfterThis.")
    expect(messages[0]?.content).toContain('"save" is always null')
    expect(JSON.parse(messages[1]!.content)).toMatchObject({
      gamesLeftAfterThis: 3,
      roleCounts: {
        top: { comfort: 1, playable: 1 },
        jungle: { comfort: 1, playable: 1 },
        mid: { comfort: 1, playable: 1 },
        bot: { comfort: 1, playable: 1 },
        support: { comfort: 1, playable: 1 },
      },
    })
    expect(messages[1]?.content).not.toContain('playerName')
    expect(init?.headers).toMatchObject({ authorization: 'Bearer fake-test-key' })
  })

  it('retries once with the smaller model after 429 or 5xx', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(groqResponse([suggestion('top', 'Gnar')]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as { model: string }
    const secondBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { model: string }

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [suggestion('top', 'Gnar')] })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(firstBody.model).toBe('openai/gpt-oss-120b')
    expect(secondBody.model).toBe('openai/gpt-oss-20b')
  })

  it('returns busy when Groq remains rate limited after the fallback', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(new Response('', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))

    expect(response.status).toBe(429)
    expect(await json(response)).toEqual({ error: 'busy' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns unavailable without exposing upstream error text or keys', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('private upstream detail', { status: 400 }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))
    const body = await response.text()

    expect(response.status).toBe(502)
    expect(body).toBe('{"error":"unavailable"}')
    expect(body).not.toContain('private upstream detail')
    expect(body).not.toContain('fake-test-key')
  })

  it('keeps valid plays while nulling invalid saves and ignoring duplicate roles', async () => {
    const facts = makeFacts()
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([
      suggestion('mid', 'Syndra', 'NotFree'),
      suggestion('mid', 'Ahri', null),
      suggestion('top', 'Gnar', 'Renekton'),
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(facts)))

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [
      suggestion('mid', 'Syndra', null),
      suggestion('top', 'Gnar', null),
    ] })
  })

  it('nulls saves in the last game or when the mode is off without dropping plays', async () => {
    const facts = makeFacts()
    facts.mode = 'off'
    facts.roles.top.comfort = ['Gnar']
    facts.roles.top.playable = []
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([
      suggestion('mid', 'Syndra', 'Ahri'),
      suggestion('top', 'Gnar', 'Gnar'),
      suggestion('bot', 'Ashe', 'Jinx'),
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(facts)))

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [
      suggestion('mid', 'Syndra', null),
      suggestion('top', 'Gnar', null),
      suggestion('bot', 'Ashe', null),
    ] })
  })

  it('nulls a valid save in the last game while keeping its play', async () => {
    const facts = makeFacts()
    facts.gameNumber = facts.bestOf
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([
      suggestion('mid', 'Syndra', 'Ahri'),
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(facts)))

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [suggestion('mid', 'Syndra', null)] })
  })

  it('drops long reasons and malformed suggestions', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([
      suggestion('top', 'Gnar', null, 'R'.repeat(241)),
      { role: 'top', play: 'Gnar', save: null, reason: 'Bad answer.', extra: true },
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))

    expect(response.status).toBe(502)
    expect(await json(response)).toEqual({ error: 'unavailable' })
  })

  it('clears reasons that name a champion id from the draft facts', async () => {
    const facts = makeFacts()
    const draftId = facts.draft.us.bans[0]!
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([
      suggestion('mid', 'Syndra', null, `${draftId} is banned; mid has 1 comfort champion left.`),
    ]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(facts)))

    expect(response.status).toBe(200)
    expect(await json(response)).toEqual({ suggestions: [suggestion('mid', 'Syndra', null, '')] })
  })

  it('returns unavailable when no model suggestion survives validation', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => groqResponse([suggestion('top', 'NotFree')]))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))

    expect(response.status).toBe(502)
    expect(await json(response)).toEqual({ error: 'unavailable' })
  })

  it('returns unavailable when the model response is malformed', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ choices: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await POST(makeRequest(JSON.stringify(makeFacts())))

    expect(response.status).toBe(502)
    expect(await json(response)).toEqual({ error: 'unavailable' })
  })

  it('stops upstream work after 20 seconds', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>(() => undefined))
    vi.stubGlobal('fetch', fetchMock)
    const responsePromise = POST(makeRequest(JSON.stringify(makeFacts())))
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(fetchMock).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(20_000)
    const response = await responsePromise

    expect(response.status).toBe(502)
    expect(await json(response)).toEqual({ error: 'unavailable' })
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
  })

  it('returns busy when the concurrent request limit is reached', async () => {
    const resolvers: ((response: Response) => void)[] = []
    const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => resolvers.push(resolve)))
    vi.stubGlobal('fetch', fetchMock)
    const pending = Array.from({ length: 5 }, () => POST(makeRequest(JSON.stringify(makeFacts()))))
    for (let attempt = 0; attempt < 10 && fetchMock.mock.calls.length < 4; attempt += 1) {
      await Promise.resolve()
    }

    expect(fetchMock).toHaveBeenCalledTimes(4)
    resolvers.forEach((resolve) => resolve(groqResponse([suggestion()])))
    const responses = await Promise.all(pending)
    const bodies = await Promise.all(responses.map(json))

    expect(responses.filter(({ status }) => status === 429)).toHaveLength(1)
    expect(bodies).toContainEqual({ error: 'busy' })
  })
})