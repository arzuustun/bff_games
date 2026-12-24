import { beforeEach, describe, expect, it, vi } from 'vitest'

const generate = vi.hoisted(() => vi.fn())
const blobs = vi.hoisted(() => new Map<string, string>())
vi.mock('@google/genai', () => ({
  Type: { OBJECT: 'OBJECT', STRING: 'STRING', INTEGER: 'INTEGER', ARRAY: 'ARRAY' },
  GoogleGenAI: class {
    models = { generateContent: generate }
  },
}))
vi.mock('@netlify/blobs', () => ({
  getStore: () => ({
    getWithMetadata: async (k: string) => (blobs.has(k) ? { data: blobs.get(k), etag: blobs.get(k), metadata: {} } : null),
    set: async (k: string, v: string, o?: { onlyIfMatch?: string; onlyIfNew?: boolean }) => {
      if (o?.onlyIfNew && blobs.has(k)) return { modified: false }
      if (o?.onlyIfMatch && blobs.get(k) !== o.onlyIfMatch) return { modified: false }
      blobs.set(k, v)
      return { modified: true }
    },
  }),
}))

const post = async (action: string, body: unknown, headers: Record<string, string> = {}) => {
  const { default: handler } = await import('../functions/ai.mts')
  const req = new Request(`https://site/api/ai/${action}`, { method: 'POST', body: JSON.stringify(body), headers })
  return handler(req, { params: { action } } as never)
}
const lists = [['Roket motoru'], ['Pedal']]

beforeEach(() => {
  vi.resetModules()
  vi.unstubAllEnvs()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  blobs.clear()
  generate.mockReset()
})

describe('AI sunucusu', () => {
  it('geçerli kararı döndürür, geçersiz kazananı reddeder', async () => {
    generate.mockResolvedValueOnce({ text: JSON.stringify({ winner: 1, reason: 'Güzel', comments: ['a'] }) })
    const res = await post('judge', { title: 'Araba', goal: '', lists })
    expect(await res.json()).toEqual({ winner: 1, reason: 'Güzel', comments: ['a', ''] })
    generate.mockResolvedValueOnce({ text: JSON.stringify({ winner: 7, reason: '', comments: [] }) })
    expect((await post('judge', { title: 'Araba', goal: '', lists })).status).toBe(502)
  })

  it('aylık görsel sınırını aynı anda gelen isteklerde de aşmaz', async () => {
    vi.stubEnv('AI_IMAGE_LIMIT', '3')
    generate.mockResolvedValue({ candidates: [{ content: { parts: [{ inlineData: { data: 'AAAA', mimeType: 'image/png' } }] } }] })
    const all = await Promise.all([1, 2, 3, 4, 5].map(() => post('picture', { title: 'Araba', items: ['Pedal'] })))
    expect(all.map((r) => r.status).sort()).toEqual([200, 200, 200, 429, 429])
    expect(generate).toHaveBeenCalledTimes(3)
  })

  it('parti şifresi tanımlıysa ister', async () => {
    vi.stubEnv('AI_CODE', 'çilek')
    generate.mockResolvedValue({ text: JSON.stringify({ winner: 0, reason: '', comments: [] }) })
    expect((await post('judge', { title: 'Araba', lists })).status).toBe(401)
    expect((await post('judge', { title: 'Araba', lists }, { 'x-party-code': encodeURIComponent('çilek') })).status).toBe(200)
  })

  it('eksik veriyi ve bilinmeyen işlemi reddeder, kredi harcamaz', async () => {
    expect((await post('judge', { title: 'Araba', lists: [] })).status).toBe(400)
    expect((await post('constructor', {})).status).toBe(404)
    expect(generate).not.toHaveBeenCalled()
  })
})
