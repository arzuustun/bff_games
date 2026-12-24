/** Üretilen görselleri sunar; çok telefonlu modda herkes aynı adresten görür. */
import { getStore } from '@netlify/blobs'
import type { Config, Context } from '@netlify/functions'

export default async (_req: Request, context: Context) => {
  const found =
    /^[0-9a-f-]{36}$/.test(context.params.id) && (await getStore('ai-pictures').getWithMetadata(context.params.id, { type: 'stream' }))
  if (!found) return new Response('Bulunamadı', { status: 404 })
  const type = String(found.metadata.type)
  return new Response(found.data, {
    headers: {
      'content-type': type.startsWith('image/') && !type.includes('svg') ? type : 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  })
}

export const config: Config = { path: '/api/picture/:id', method: 'GET' }
