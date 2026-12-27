import { useEffect } from 'react'
import { useT } from '../i18n/index.js'
import { useNativeTabBarHold } from '../services/nativeTabBarOverlay.js'

export default function DayComplete({ onClose }) {
  const { t } = useT()
  useNativeTabBarHold(true, 'day-complete')

  useEffect(() => {
    const timer = setTimeout(onClose, 1900)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('dayComplete.title')}
      className="day-complete fixed inset-0 z-[60] flex flex-col items-center justify-center bg-ink px-8 text-center"
      onClick={onClose}
      onPointerDown={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') onClose()
      }}
      tabIndex={-1}
    >
      <p className="day-complete-mark font-display text-4xl font-extrabold tracking-tight text-fg">
        {t('dayComplete.title')}
      </p>
      <p className="mt-2 text-sm text-muted">{t('dayComplete.sub')}</p>
    </div>
  )
}
