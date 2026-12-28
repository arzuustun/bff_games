/** Konuşma süresi seçenekleri, dakika. 0 süresiz demek. */
export const TALK_TIMES = [1, 2, 3, 5, 0].map((value) => ({ value, label: value ? `${value} dk` : 'Süresiz' }))

/** Imposter'lar her zaman azınlıkta kalır. */
export const maxImposters = (players: number) => Math.max(1, Math.min(3, Math.floor((players - 1) / 2)))

export const imposterCounts = (players: number) =>
  Array.from({ length: maxImposters(players) }, (_, i) => ({ value: i + 1, label: String(i + 1) }))
