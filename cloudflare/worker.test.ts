import { beforeEach, describe, expect, it, vi } from 'vitest'
import worker, { Store, type Env } from './worker.ts'

const run = vi.fn()
let env: Env

beforeEach(() => {
  run.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const data = new Map<string, unknown>()
  const object = new Store({
    storage: {
      get: async <T>(k: string) => data.get(k) as T | undefined,
      put: async (k, v) => void data.set(k, v),
    },
  })
  env = {
    AI: { run },
    ASSETS: { fetch: async () => new Response('site') },
    STORE: { idFromName: (n) => n, get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }) },
  }
})

const call = (path: string, body?: unknown) =>
  worker.fetch(new Request(`https://site${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}), env)

const chat = (content: unknown) => ({ choices: [{ message: { content: JSON.stringify(content) } }] })
const model = async (name: string) =>
  name.includes('flux') ? { image: btoa('jpeg') } : chat({ theme: 'Car', things: ['pedal'] })

describe('Cloudflare sunucusu', () => {
  it('siteyi sunar, bilinmeyen API yolunu reddeder', async () => {
    expect(await (await call('/')).text()).toBe('site')
    expect((await call('/api/yok')).status).toBe(404)
  })

  it('hakem kararını döndürür', async () => {
    run.mockResolvedValueOnce(chat({ winner: 1, reason: 'Güzel', comments: ['a', 'b'] }))
    const res = await call('/api/ai/judge', { title: 'Araba', lists: [['Roket'], ['Pedal']] })
    expect(await res.json()).toEqual({ winner: 1, reason: 'Güzel', comments: ['a', 'b'] })
  })

  it('görseli çevirip üretir, saklar ve sunar', async () => {
    run.mockImplementation(model)
    const { url } = (await (await call('/api/ai/picture', { title: 'Araba', items: ['Pedal'] })).json()) as { url: string }
    expect(run.mock.calls[1][1].prompt).toContain('["pedal"]')
    const image = await call(url)
    expect(image.headers.get('content-type')).toBe('image/jpeg')
    expect(await image.text()).toBe('jpeg')
  })

  it('günlük sınırı aynı anda gelen isteklerde de aşmaz', async () => {
    env.AI_IMAGE_LIMIT = '2'
    run.mockImplementation(model)
    const all = await Promise.all([1, 2, 3, 4].map(() => call('/api/ai/picture', { title: 'Araba', items: ['Pedal'] })))
    expect(all.map((r) => r.status).sort()).toEqual([200, 200, 429, 429])
  })

  it('parti şifresini ister, kota bitince 429 döner', async () => {
    env.AI_CODE = 'çilek'
    expect((await call('/api/ai/topic', { idea: 'uzay' })).status).toBe(401)
    env.AI_CODE = undefined
    run.mockRejectedValueOnce(new Error('4006: you have used up your daily free allocation of 10,000 neurons'))
    expect((await call('/api/ai/topic', { idea: 'uzay' })).status).toBe(429)
  })
})
