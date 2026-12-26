import { useT } from '../i18n/index.js'

export default function EmptyState({ onAction, actionLabel }) {
  const { t } = useT()
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <p className="text-sm text-muted">{t('empty.text')}</p>
      {onAction && (
        <button className="btn-primary" onClick={onAction}>
          {actionLabel || t('empty.action')}
        </button>
      )}
    </div>
  )
}
