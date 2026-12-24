import type { Topic } from '../topics'
import { MIN_ITEMS_PER_PLAYER } from '../topics'
import { load, store } from './utils'

export interface Verdict {
  winner: number
  reason: string
  comments: string[]
}

export type AiFailure = 'code' | 'limit' | 'off' | 'failed'

export const AI_MESSAGES: Record<AiFailure, string> = {
  code: 'AI hakem için parti şifresi gerekiyor.',
  limit: 'Bu ayki AI hakkı doldu. Kazananı masa oylasın.',
  off: 'AI hakem yalnızca Netlify üzerindeki sitede çalışıyor. Kazananı masa oylasın.',
  failed: 'AI hakeme şu an ulaşılamadı. Yeniden deneyin ya da masa oylasın.',
}

export class AiError extends Error {
  constructor(readonly kind: AiFailure) {
    super(AI_MESSAGES[kind])
  }
}

const CODE_KEY = 'oik:code'
export const setPartyCode = (code: string) => store(CODE_KEY, code.trim())

async function call<T>(action: string, body: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/ai/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-party-code': encodeURIComponent(load<string>(CODE_KEY) ?? '') },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new AiError('failed')
  }
  if (res.ok && res.headers.get('content-type')?.includes('json')) return (await res.json()) as T
  if (res.status === 401) throw new AiError('code')
  if (res.status === 429) throw new AiError('limit')
  if (res.ok || res.status === 404 || res.status === 405) throw new AiError('off')
  throw new AiError('failed')
}

export const aiFailure = (e: unknown): AiFailure => (e instanceof AiError ? e.kind : 'failed')

export const createTopic = (idea: string) => call<Topic>('topic', { idea })

/**
 * Hakemi çağırır, kararı gelince her liste için görsel ister. Karar alınamazsa görsele kredi harcanmaz.
 * Görseli üretilemeyen liste resimsiz kalır, oyun yine biter.
 */
export async function judgeLists(
  topic: Pick<Topic, 'title' | 'goal'>,
  lists: string[][],
  onPicture: (i: number, url: string) => void,
): Promise<Verdict> {
  const verdict = await call<Verdict>('judge', { title: topic.title, goal: topic.goal, lists })
  await Promise.all(
    lists.map((items, i) =>
      call<{ url: string }>('picture', { title: topic.title, items }).then(
        ({ url }) => onPicture(i, url),
        () => {},
      ),
    ),
  )
  return verdict
}

/** "Virgülle ayrılmış" metinden ürün listesi */
export const parseItems = (s: string) => [
  ...new Set(
    s
      .split(/[,\n]/)
      .map((x) => x.trim().slice(0, 60))
      .filter(Boolean),
  ),
]
export const enoughItems = (items: string[], players: number) => items.length >= players * MIN_ITEMS_PER_PLAYER
