/** Mesajlar herkese açık bir aktarım sunucusundan geçer; anahtar yalnızca davet linkinde bulunur. */
const toBase64 = (b: Uint8Array) => btoa(String.fromCharCode(...b))
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export const newSecret = () =>
  toBase64(crypto.getRandomValues(new Uint8Array(16)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

export const importSecret = (secret: string) =>
  crypto.subtle.importKey('raw', fromBase64(secret.replaceAll('-', '+').replaceAll('_', '/')), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])

export async function encrypt(key: CryptoKey, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(value))),
  )
  const all = new Uint8Array(iv.length + body.length)
  all.set(iv)
  all.set(body, iv.length)
  return toBase64(all)
}

export async function decrypt<T>(key: CryptoKey, text: string): Promise<T> {
  const all = fromBase64(text)
  const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12))
  return JSON.parse(new TextDecoder().decode(body)) as T
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'
export const randomId = (n: number) =>
  [...crypto.getRandomValues(new Uint8Array(n))].map((x) => ALPHABET[x % ALPHABET.length]).join('')
