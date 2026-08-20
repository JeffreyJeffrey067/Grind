import { useEffect } from 'react'
import LandingNav from './landing/LandingNav.jsx'
import Hero from './landing/Hero.jsx'
import Problem from './landing/Problem.jsx'
import System from './landing/System.jsx'
import Day from './landing/Day.jsx'
import Progress from './landing/Progress.jsx'
import Goals from './landing/Goals.jsx'
import Philosophy from './landing/Philosophy.jsx'
import FinalCta from './landing/FinalCta.jsx'
import Footer from './landing/Footer.jsx'

export default function Landing() {
  useEffect(() => {
    document.title = 'Grind — Set the standard.'
  }, [])

  return (
    <div className="min-h-dvh bg-ink text-zinc-100 antialiased">
      <LandingNav />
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
  )
}