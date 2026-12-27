import { describe, it, expect, beforeEach, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
}))

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: mock }))

import { useSettings } from '../src/store/settings.js'
import { useLang } from '../src/i18n/index.js'
import {
  syncNativeReminders,
  getPermission,
  requestPermission,
  showNotification,
} from '../src/services/notifications.js'

describe('native local notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mock.checkPermissions.mockResolvedValue({ display: 'granted' })
    mock.requestPermissions.mockResolvedValue({ display: 'granted' })
    mock.schedule.mockResolvedValue({})
    mock.cancel.mockResolvedValue({})
    useLang.setState({ lang: 'pt' })
    useSettings.setState({
      notificationsEnabled: true,
      dailyReminder: true,
      reminderTime: '07:30',
    })
  })

  it('agenda o lembrete diário à hora definida', async () => {
    await syncNativeReminders()
    expect(mock.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1001 }] })
    expect(mock.schedule).toHaveBeenCalledTimes(1)
    const n = mock.schedule.mock.calls[0][0].notifications[0]
    expect(n.id).toBe(1001)
    expect(n.schedule).toMatchObject({ on: { hour: 7, minute: 30 }, repeats: true })
    expect(n.title).toContain('Grind')
  })

  it('não agenda quando as notificações estão desligadas', async () => {
    useSettings.setState({ notificationsEnabled: false })
    await syncNativeReminders()
    expect(mock.cancel).toHaveBeenCalled()
    expect(mock.schedule).not.toHaveBeenCalled()
  })

  it('não agenda quando o lembrete diário está desligado', async () => {
    useSettings.setState({ dailyReminder: false })
    await syncNativeReminders()
    expect(mock.schedule).not.toHaveBeenCalled()
  })

  it('mapeia permissões nativas', async () => {
    expect(await getPermission()).toBe('granted')
    mock.requestPermissions.mockResolvedValueOnce({ display: 'denied' })
    expect(await requestPermission()).toBe('denied')
  })

  it('mostra a notificação de teste com agendamento imediato', async () => {
    const ok = await showNotification('Teste', { body: 'Body' })
    expect(ok).toBe(true)
    const n = mock.schedule.mock.calls[0][0].notifications[0]
    expect(n).toMatchObject({ id: 1002, title: 'Teste', body: 'Body' })
    expect(n.schedule.at).toBeInstanceOf(Date)
  })
})
