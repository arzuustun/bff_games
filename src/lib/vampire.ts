/** Vampir Köylü kuralları; tek telefon ve oda modu ortak kullanır. */
import { random, shuffle } from './utils'

export type Role = 'vampire' | 'doctor' | 'seer' | 'villager'
export type Winner = 'village' | 'vampire'

export const ROLE_NAMES: Record<Role, string> = {
  vampire: 'Vampir',
  doctor: 'Doktor',
  seer: 'Falcı',
  villager: 'Köylü',
}
export const ROLE_NOTES: Record<Role, string> = {
  vampire: 'Geceleri birini seç. Gündüz köylü gibi davran.',
  doctor: 'Her gece birini koru. Kendini de koruyabilirsin.',
  seer: 'Her gece bir kişinin vampir olup olmadığını öğren.',
  villager: 'Gece bir şüphelini işaretle. Gündüz vampiri bulmaya çalış.',
}
export const NIGHT_ASK: Record<Role, string> = {
  vampire: 'Bu gece kimi avlıyorsunuz?',
  doctor: 'Bu gece kimi koruyorsun?',
  seer: 'Kimin kimliğine bakıyorsun?',
  villager: 'Kimden şüpheleniyorsun?',
}

/** 7 kişiden itibaren iki vampir; doktor hep, falcı 5 kişiden itibaren. */
export function dealRoles(n: number): Role[] {
  const roles: Role[] = Array(n).fill('villager')
  const special: Role[] = ['vampire', 'doctor']
  if (n >= 5) special.push('seer')
  if (n >= 7) special.push('vampire')
  special.forEach((r, i) => (roles[i] = r))
  return shuffle(roles)
}

export const vampireCount = (n: number) => (n >= 7 ? 2 : 1)

/** Gece seçilebilecek kişiler */
export const nightTargets = (roles: Role[], alive: boolean[], i: number) =>
  roles.flatMap((r, k) => {
    if (!alive[k]) return []
    if (roles[i] === 'doctor') return [k]
    if (roles[i] === 'vampire') return r === 'vampire' ? [] : [k]
    return k === i ? [] : [k]
  })

/** En çok oyu alanlar */
export function topPicks(picks: number[]): number[] {
  const count = new Map<number, number>()
  picks.forEach((p) => count.set(p, (count.get(p) ?? 0) + 1))
  const most = Math.max(0, ...count.values())
  return [...count].filter(([, c]) => c === most).map(([p]) => p)
}

/** Sabah: ölen kişi ya da kimse (doktor kurtardı / seçim yok). Vampirler anlaşamazsa kura. */
export function resolveNight(roles: Role[], alive: boolean[], picks: (number | null)[]): number | null {
  const of = (role: Role) => picks.filter((p, i): p is number => p != null && alive[i] && roles[i] === role)
  const top = topPicks(of('vampire'))
  if (!top.length) return null
  const victim = top[random(top.length)]
  return of('doctor').includes(victim) ? null : victim
}

export function winnerOf(roles: Role[], alive: boolean[]): Winner | null {
  const bad = roles.filter((r, i) => alive[i] && r === 'vampire').length
  const good = alive.filter(Boolean).length - bad
  if (!bad) return 'village'
  return bad >= good ? 'vampire' : null
}

/** Puan alanlar ve puanları */
export function winners(roles: Role[], winner: Winner): { who: number[]; points: number } {
  const who = roles.flatMap((r, i) => ((r === 'vampire') === (winner === 'vampire') ? [i] : []))
  return { who, points: winner === 'vampire' ? 3 : 1 }
}
