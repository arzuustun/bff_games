/**
 * AI hakem, görsel ve konu üretimi. Anahtar gerekmez: Netlify AI Gateway bağlantıyı kendisi kurar.
 *
 * İsteğe bağlı ortam değişkenleri:
 *   AI_CODE         Tanımlıysa bu parti şifresini bilmeyenler AI kullanamaz.
 *   AI_IMAGE_LIMIT  Ayda en fazla kaç görsel (varsayılan 25). Bir görsel yaklaşık 6 Netlify kredisi.
 *   AI_TEXT_LIMIT   Ayda en fazla kaç hakem kararı ve konu (varsayılan 200).
 */
import { GoogleGenAI } from '@google/genai'
import { getStore } from '@netlify/blobs'
import type { Config, Context } from '@netlify/functions'
import { handleAi, scene, type Provider, type Schema } from '../../server/ai-core.ts'

const TEXT_MODEL = process.env.AI_TEXT_MODEL ?? 'gemini-3.5-flash-lite'
const IMAGE_MODEL = process.env.AI_IMAGE_MODEL ?? 'gemini-3.1-flash-lite-image'

const LIMITS = {
  image: Number(process.env.AI_IMAGE_LIMIT ?? 25),
  text: Number(process.env.AI_TEXT_LIMIT ?? 200),
}

async function spend(kind: keyof typeof LIMITS): Promise<boolean> {
  const store = getStore({ name: 'ai-usage', consistency: 'strong' })
  const key = `${new Date().toISOString().slice(0, 7)}-${kind}`
  for (let attempt = 0; attempt < 12; attempt++) {
    const current = await store.getWithMetadata(key)
    const used = Number(current?.data ?? 0)
    if (used >= LIMITS[kind]) return false
    const { modified } = await store.set(
      key,
      String(used + 1),
      current?.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true },
    )
    if (modified) return true
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120))
  }
  return false
}

/** Gemini tür adlarını büyük harfle ister. */
const gemini = (s: Schema): object => ({
  ...s,
  type: s.type.toUpperCase(),
  ...(s.properties && { properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, gemini(v)])) }),
  ...(s.items && { items: gemini(s.items) }),
})

function netlify(): Provider {
  const ai = new GoogleGenAI({})
  return {
    spend,
    async askJson<T>(system: string, data: unknown, schema: Schema) {
      const res = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: JSON.stringify(data),
        config: { systemInstruction: system, responseMimeType: 'application/json', responseSchema: gemini(schema) },
      })
      return JSON.parse(res.text ?? '') as T
    },
    async picture(title, items) {
      const res = await ai.models.generateContent({
        model: IMAGE_MODEL,
        contents: scene(`(Turkish) ${JSON.stringify(title)}`, `(Turkish) ${JSON.stringify(items)}`),
        config: { imageConfig: { aspectRatio: '4:3', imageSize: '1K' } },
      })
      const image = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData
      if (!image?.data) return null
      const id = crypto.randomUUID()
      const bytes = Uint8Array.from(Buffer.from(image.data, 'base64'))
      await getStore('ai-pictures').set(id, bytes.buffer, { metadata: { type: image.mimeType ?? 'image/png' } })
      return id
    },
  }
}

export default (req: Request, context: Context) => handleAi(context.params.action, req, process.env.AI_CODE, netlify)

export const config: Config = { path: '/api/ai/:action', method: 'POST' }
