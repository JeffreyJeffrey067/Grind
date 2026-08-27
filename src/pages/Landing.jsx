import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import LandingNav from './landing/LandingNav.jsx'
import { Cursor, GridSubstrate, ScrollProgress } from './landing/anim.jsx'
import Hero from './landing/Hero.jsx'
import Problem from './landing/Problem.jsx'
import System from './landing/System.jsx'
import Day from './landing/Day.jsx'
import Progress from './landing/Progress.jsx'
import Goals from './landing/Goals.jsx'
import Philosophy from './landing/Philosophy.jsx'
import FinalCta from './landing/FinalCta.jsx'
import Footer from './landing/Footer.jsx'

const CHAPTERS = [
  { id: 'problem', label: 'Problem' },
  { id: 'system', label: 'System' },
  { id: 'day', label: 'Day' },
  { id: 'progress', label: 'Progress' },
  { id: 'goals', label: 'Goals' },
  { id: 'philosophy', label: 'Philosophy' },
  { id: 'standard', label: 'Standard' },
]

function SectionRail() {
  const reduce = useReducedMotion()
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY + window.innerHeight * 0.35
        let idx = 0
        for (let i = 0; i < CHAPTERS.length; i++) {
          const el = document.getElementById(CHAPTERS[i].id)
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY
            if (top <= y) idx = i
          }
        }
        setCurrent(idx)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  const go = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className="fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex">
      {CHAPTERS.map((s, i) => (
        <button
          key={s.id}
          type="button"
          onClick={() => go(s.id)}
          aria-label={s.label}
          className={`group flex items-center gap-2 font-display text-[10px] font-bold uppercase tracking-[0.22em] transition-colors duration-300 ${
            i === current ? 'text-zinc-100' : 'text-zinc-700 hover:text-zinc-400'
          }`}
        >
          <span
            className={`h-px transition-all duration-300 ${
              i === current ? 'w-6 bg-brand-400' : 'w-3 bg-zinc-700 group-hover:bg-zinc-500'
            }`}
          />
          0{i + 1}
        </button>
      ))}
    </div>
  )
}

export default function Landing() {
  useEffect(() => {
    document.title = 'Grind — Set the standard.'
  }, [])

  return (
    <div className="min-h-dvh bg-ink text-zinc-100 antialiased">
      <GridSubstrate />
      <ScrollProgress />
      <Cursor />
      <LandingNav />
      <SectionRail />
      <div className="relative z-10">
        <main>
          <Hero />
          <Problem />
          <System />
          <Day />
          <Progress />
          <Goals />
          <Philosophy />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </div>
  )
}