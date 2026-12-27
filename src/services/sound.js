import { useSettings } from '../store/settings.js'

let context = null

function getContext() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  if (!context) context = new AudioCtx()
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context
}

function tone(ctx, frequency, startAt, duration, volume) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(frequency, startAt)
  gain.gain.setValueAtTime(0, startAt)
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(startAt)
  osc.stop(startAt + duration + 0.02)
}

export function playMarkSound() {
  if (!useSettings.getState().soundEnabled) return
  try {
    const ctx = getContext()
    if (!ctx) return
    tone(ctx, 760, ctx.currentTime, 0.09, 0.05)
  } catch {
    /* audio unavailable */
  }
}

export function playDayCompleteSound() {
  if (!useSettings.getState().soundEnabled) return
  try {
    const ctx = getContext()
    if (!ctx) return
    const start = ctx.currentTime
    tone(ctx, 587, start, 0.16, 0.05)
    tone(ctx, 880, start + 0.11, 0.24, 0.05)
  } catch {
    /* audio unavailable */
  }
}
