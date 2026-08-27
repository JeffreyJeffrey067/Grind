import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'

export default function LandingNav() {
  const [scrolled, setScrolled] = useState(false)
  const { user, profile } = useAuth()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const dest = nextStepFor(user, profile)

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${scrolled ? 'border-b border-line/70 bg-ink/80 backdrop-blur-xl' : 'bg-transparent'}`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="font-display text-[17px] font-extrabold tracking-[0.28em] text-zinc-100">
          GRIND
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/login"
            className="relative hidden rounded-full px-3 py-2 text-sm font-semibold text-zinc-400 transition hover:text-zinc-100 sm:block after:absolute after:bottom-1.5 after:left-3 after:h-px after:w-[calc(100%-1.5rem)] after:origin-left after:scale-x-0 after:bg-zinc-300 after:transition-transform after:duration-300 hover:after:scale-x-100"
          >
            Log in
          </Link>
          <Button to={dest} variant={user ? 'primary' : 'primary'} size="sm" className="tracking-wide">
            START GRINDING
          </Button>
        </nav>
      </div>
    </motion.header>
  )
}