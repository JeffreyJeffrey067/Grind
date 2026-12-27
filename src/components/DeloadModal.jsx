import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { useNativeTabBarHold } from '../services/nativeTabBarOverlay.js'

export default function DeloadModal({ pending, onAccept, onDecline }) {
  const { t } = useT()
  useNativeTabBarHold(!!pending, 'deload-modal')
  const habit = useStore((s) => s.habits.find((h) => h.id === pending?.habitId))

  return (
    pending && (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-overlay/70 px-8">
        <div className="relative w-full max-w-sm text-center">
            <h2 className="font-display text-xl font-bold leading-snug text-fg">
              {t('deload.title')}
            </h2>
            <p className="mt-2 text-sm text-muted">{t('deload.sub')}</p>

            {habit && (
              <div className="mt-5 rounded-xl border border-edge bg-panel p-3 text-left">
                <p className="text-xs font-semibold text-fg">{habit.nome}</p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-fg">
                  {t('deload.avg', pending.metrics.avg7, pending.metrics.delta)}
                </p>
                <p className="mt-1 text-xs text-muted">{t('deload.metaLine', pending.metaAnterior, pending.metaNova)}</p>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button className="btn-brand w-full" onClick={onAccept}>
                {t('deload.accept')}
              </button>
              <button className="btn-outline-brand w-full" onClick={onDecline}>
                {t('deload.decline')}
              </button>
          </div>
        </div>
      </div>
    )
  )
}