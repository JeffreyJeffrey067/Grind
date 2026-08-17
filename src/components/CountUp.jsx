import { useEffect, useState } from 'react'
import { useSpring, useMotionValueEvent } from 'framer-motion'

export default function CountUp({ value, className, style, duration = 0.5 }) {
  const spring = useSpring(0, { stiffness: 140, damping: 22 })
  const [display, setDisplay] = useState(String(value))

  useMotionValueEvent(spring, 'change', (v) => {
    setDisplay(String(Math.round(v)))
  })

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      spring.jump(value)
      return
    }
    spring.set(value)
  }, [value, spring, duration])

  return (
    <span className={className} style={style}>
      {display}
    </span>
  )
}