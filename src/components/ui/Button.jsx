import { Link } from 'react-router-dom'

const VARIANTS = {
  primary: 'bg-zinc-100 text-zinc-900 hover:bg-white',
  dark: 'bg-zinc-900 text-zinc-100 border border-line hover:bg-zinc-800',
  outline: 'border border-line text-zinc-200 hover:border-zinc-500 hover:bg-white/[0.03]',
  brand: 'border border-brand-400/30 bg-brand-400/10 text-brand-200 hover:bg-brand-400/20',
}

const SIZES = {
  sm: 'px-4 py-2 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-[15px]',
}

export default function Button({ to, href, variant = 'primary', size = 'md', className = '', children, ...props }) {
  const cls = `inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-tight transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`

  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {children}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={cls} {...props}>
        {children}
      </a>
    )
  }
  return (
    <button type="button" className={cls} {...props}>
      {children}
    </button>
  )
}