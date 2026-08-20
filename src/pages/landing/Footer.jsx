import { Link } from 'react-router-dom'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'

export default function Footer() {
  const { user, profile } = useAuth()
  const dest = nextStepFor(user, profile)

  return (
    <footer className="border-t border-line/60">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-col items-center justify-between gap-8 sm:flex-row sm:items-start">
          <div className="text-center sm:text-left">
            <p className="font-display text-sm font-extrabold tracking-[0.28em] text-zinc-100">GRIND</p>
            <p className="mt-2 text-xs text-zinc-600">Standards over streaks. Evidence over excuses.</p>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold text-zinc-500">
            <a href="#problem" className="transition hover:text-zinc-200">Problem</a>
            <a href="#system" className="transition hover:text-zinc-200">System</a>
            <a href="#day" className="transition hover:text-zinc-200">Your day</a>
            <a href="#goals" className="transition hover:text-zinc-200">Goals</a>
            <Link to="/login" className="transition hover:text-zinc-200">Log in</Link>
            <Link to="/privacy" className="transition hover:text-zinc-200">Privacy</Link>
            <Link to="/terms" className="transition hover:text-zinc-200">Terms</Link>
          </nav>
          <Button to={dest} variant="outline" size="sm">
            START GRINDING
          </Button>
        </div>
        <div className="mt-10 border-t border-line/40 pt-6 text-center text-[11px] text-zinc-700 sm:text-left">
          © {new Date().getFullYear()} Grind. Offline-first. Yours.
        </div>
      </div>
    </footer>
  )
}