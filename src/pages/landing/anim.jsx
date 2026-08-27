// Landing-only motion primitives.
// These live here (not in components/ui) so the rest of the app stays
// untouched. Every animation respects prefers-reduced-motion and only animates
// transform/opacity for GPU-friendly performance.

import { useEffect, useRef, useState } from 'react'
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useMotionValueEvent,
} from 'framer-motion'

export const EASE = [0.22, 1, 0.36, 1]

/** True at/above `min` px viewport width (client-side only). */
export function useIsDesktop(min = 1024) {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(`(min-width: ${min}px)`).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${min}px)`)
    const onChange = () => setIsDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [min])
  return isDesktop
}

/**
 * Pinned-scroll stage. Returns a ref for the height wrapper, the section's
 * scrollYProgress (0 at start of the pin, 1 at end) and whether the pin is
 * active (desktop + motion allowed). When inactive, sections render their
 * content in normal flow instead.
 */
export function usePin(height = '380vh', min = 1024) {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const desktop = useIsDesktop(min)
  const active = desktop && !reduce
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return { ref, scrollYProgress, active, height }
}

/** Discrete step index (0..steps-1) driven by a scroll progress MotionValue. */
export function useActiveStep(progress, steps) {
  const [idx, setIdx] = useState(0)
  useMotionValueEvent(progress, 'change', (v) => {
    setIdx(Math.max(0, Math.min(steps - 1, Math.round(v * (steps - 1)))))
  })
  return idx
}

/**
 * Masked, line-by-line reveal for headings.
 * Each line slides up from behind an overflow-hidden mask.
 * Accepts strings or { text, className } objects for per-line styling.
 */
export function MaskLines({ lines, className = '', lineClassName = '', delay = 0, stagger = 0.09 }) {
  const reduce = useReducedMotion()
  return (
    <span className={`block ${className}`}>
      {lines.map((line, i) => {
        const text = typeof line === 'string' ? line : line.text
        const cls = typeof line === 'string' ? lineClassName : `${lineClassName} ${line.className}`.trim()
        return (
          <span key={i} className="-mb-[0.1em] block overflow-hidden pb-[0.1em]">
            <motion.span
              className={`block will-change-transform ${cls}`}
              initial={reduce ? false : { y: '112%' }}
              whileInView={reduce ? undefined : { y: '0%' }}
              viewport={{ once: true, margin: '-70px' }}
              transition={{ duration: 0.85, delay: delay + i * stagger, ease: EASE }}
            >
              {text}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}

/**
 * Character-by-character masked reveal for the hero wordmark.
 * Plays on mount (the hero is the first screen).
 */
export function SplitLetters({ text, className = '', delay = 0, letterDelay = 0.05, ariaLabel }) {
  const reduce = useReducedMotion()
  return (
    <span className={className} aria-label={ariaLabel || text}>
      {text.split('').map((c, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom" aria-hidden>
          <motion.span
            className="inline-block will-change-transform"
            initial={reduce ? false : { y: '112%' }}
            animate={reduce ? undefined : { y: '0%' }}
            transition={{ duration: 0.85, delay: delay + i * letterDelay, ease: EASE }}
          >
            {c}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

/**
 * Scroll-triggered counter. Springs to `to` when the element enters the
 * viewport, formats with thousands separators, supports prefix/suffix.
 */
export function Count({ to, prefix = '', suffix = '', className = '' }) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const spring = useSpring(0, { stiffness: 55, damping: 18 })
  const [display, setDisplay] = useState(() => (reduce ? to : 0))

  useEffect(() => {
    if (reduce) {
      setDisplay(to)
      return undefined
    }
    const el = ref.current
    if (!el) return undefined
    let started = false
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !started) {
            started = true
            spring.set(to)
            obs.disconnect()
          }
        })
      },
      { threshold: 0.4 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [to, spring, reduce])

  useMotionValueEvent(spring, 'change', (v) => setDisplay(Math.round(v)))

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  )
}

/** Scroll-linked counter — counts `from`→`to` as `progress` travels `range`. */
export function ScrollNumber({ to, from = 0, prefix = '', suffix = '', className = '', progress, range = [0, 1] }) {
  const reduce = useReducedMotion()
  const n = useTransform(progress, range, [from, to])
  const [display, setDisplay] = useState(reduce ? to : from)
  useMotionValueEvent(n, 'change', (v) => setDisplay(Math.round(v)))
  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  )
}

/**
 * Magnetic hover wrapper — pulls children toward the cursor with a spring.
 * Motion-only; children (and their styles) are untouched.
 */
export function Magnetic({ children, strength = 0.22, className = '' }) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 200, damping: 16, mass: 0.25 })
  const sy = useSpring(y, { stiffness: 200, damping: 16, mass: 0.25 })

  const onMove = (e) => {
    if (reduce || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    x.set((e.clientX - (r.left + r.width / 2)) * strength)
    y.set((e.clientY - (r.top + r.height / 2)) * strength)
  }
  const onLeave = () => {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} style={{ x: sx, y: sy }} className={className}>
      {children}
    </motion.div>
  )
}

/** Huge bleeding ghost word that drifts with scroll. Depth layer only. */
export function Ghost({ word, className = '' }) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [90, -90])
  return (
    <motion.div
      ref={ref}
      aria-hidden
      style={reduce ? undefined : { y }}
      className={`pointer-events-none absolute z-0 select-none ${className}`}
    >
      <span className="block whitespace-nowrap font-display text-[22vw] font-extrabold uppercase leading-[0.85] tracking-tighter text-zinc-800/60">
        {word}
      </span>
    </motion.div>
  )
}

/**
 * Thin scroll progress hairline pinned to the top of the viewport.
 * Uses existing brand/zinc tokens only.
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  return (
    <motion.div
      aria-hidden
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-brand-400/80"
    />
  )
}

/**
 * Persistent technical grid that slowly drifts and zooms with scroll.
 * The system substrate — keeps every scroll frame alive (no dead black).
 * Uses the existing line token (#222226).
 */
export function GridSubstrate() {
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 220])
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.14])
  const opacity = useTransform(scrollYProgress, [0, 0.15, 0.85, 1], [0.45, 0.75, 0.75, 0.45])
  return (
    <motion.div
      aria-hidden
      style={{ y, scale, opacity }}
      className="pointer-events-none fixed inset-0 z-0"
    >
      <div
        className="absolute -inset-[10%]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(34,34,38,0.55) 1px, transparent 1px), linear-gradient(90deg, rgba(34,34,38,0.55) 1px, transparent 1px)',
          backgroundSize: 'min(11vw, 140px) min(11vw, 140px)',
          backgroundPosition: 'center center',
        }}
      />
    </motion.div>
  )
}

/**
 * Restrained cursor layer (desktop only): a brand dot + lagging ring that
 * expands over interactive elements. Native cursor stays for accessibility.
 */
export function Cursor() {
  const reduce = useReducedMotion()
  const desktop = useIsDesktop(1024)
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const ringX = useSpring(x, { stiffness: 260, damping: 26, mass: 0.6 })
  const ringY = useSpring(y, { stiffness: 260, damping: 26, mass: 0.6 })
  const [hover, setHover] = useState(false)

  useEffect(() => {
    if (reduce || !desktop) return undefined
    const move = (e) => {
      x.set(e.clientX)
      y.set(e.clientY)
    }
    const over = (e) => {
      const t = e.target
      setHover(!!(t && t.closest && t.closest('a, button, [role="button"], input, textarea, select')))
    }
    window.addEventListener('mousemove', move, { passive: true })
    window.addEventListener('mouseover', over, { passive: true })
    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseover', over)
    }
  }, [reduce, desktop, x, y])

  if (reduce || !desktop) return null

  return (
    <>
      <motion.div
        aria-hidden
        style={{ x, y, translateX: '-50%', translateY: '-50%' }}
        className="pointer-events-none fixed left-0 top-0 z-[80] h-1.5 w-1.5 rounded-full bg-brand-400"
      />
      <motion.div
        aria-hidden
        style={{ x: ringX, y: ringY, translateX: '-50%', translateY: '-50%' }}
        animate={{ scale: hover ? 1.9 : 1, opacity: hover ? 0.45 : 0.8 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        className="pointer-events-none fixed left-0 top-0 z-[79] h-8 w-8 rounded-full border border-zinc-500/80"
      />
    </>
  )
}
