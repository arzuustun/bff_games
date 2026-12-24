let ctx: AudioContext | undefined

/** iOS sesi yalnızca bir dokunuştan sonra açar; süreli oyunları başlatan düğme bunu çağırır. */
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
  } catch {
    // Ses yoksa oyun sessiz sürer.
  }
}

function beep(freq: number, duration: number, type: OscillatorType, volume: number) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const t = ctx.currentTime
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(freq / 3, t + duration)
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(t + duration)
}

export const playTick = () => beep(900, 0.05, 'square', 0.08)
export const playBoom = () => beep(150, 1.2, 'sawtooth', 0.3)
export const playTimeUp = () => beep(500, 0.5, 'sawtooth', 0.3)
