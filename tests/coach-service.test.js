import { describe, it, expect } from 'vitest'
import { requestCoach, CoachError } from '../src/services/coach.js'

const okFetch = (payload) => async () => ({ ok: true, status: 200, json: async () => payload })

const endpoint = 'http://x/api/coach'

describe('requestCoach', () => {
  it('recusa pergunta vazia no modo ask', async () => {
    await expect(requestCoach({ type: 'ask', context: {}, question: '   ', fetcher: okFetch({ ok: true, text: 'x' }), endpoint })).rejects.toMatchObject({ code: 'empty' })
  })

  it('faz POST com corpo correto e devolve a resposta válida', async () => {
    let captured
    const fetcher = async (url, opts) => {
      captured = { url, opts }
      return { ok: true, status: 200, json: async () => ({ ok: true, text: '  hey coach  ' }) }
    }
    const { text } = await requestCoach({ type: 'daily', context: { date: '2026-08-17' }, lang: 'pt', fetcher, endpoint })
    expect(text).toBe('hey coach')
    expect(captured.url).toBe(endpoint)
    expect(captured.opts.method).toBe('POST')
    const body = JSON.parse(captured.opts.body)
    expect(body.type).toBe('daily')
    expect(body.context.date).toBe('2026-08-17')
    expect(body.lang).toBe('pt')
  })

  it('mapeia erro com corpo estruturado (ex.: no-key)', async () => {
    const fetcher = async () => ({ ok: false, status: 503, json: async () => ({ ok: false, error: 'no-key' }) })
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'no-key' })
  })

  it('mapeia 429 para rate-limit mesmo sem corpo', async () => {
    const fetcher = async () => ({ ok: false, status: 429, json: async () => { throw new Error('no body') } })
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'rate-limit' })
  })

  it('mapeia 500 sem corpo para upstream', async () => {
    const fetcher = async () => ({ ok: false, status: 500, json: async () => { throw new Error('no body') } })
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'upstream' })
  })

  it('rejeita resposta JSON inválida', async () => {
    const fetcher = async () => ({ ok: true, status: 200, json: async () => ({ ok: false }) })
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'invalid' })
  })

  it('rejeita JSON que não faz parse', async () => {
    const fetcher = async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad json') } })
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'invalid' })
  })

  it('mapeia falha de rede para network', async () => {
    const fetcher = async () => { throw new Error('offline') }
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint })).rejects.toMatchObject({ code: 'network' })
  })

  it('mapeia timeout para timeout', async () => {
    const fetcher = () => new Promise(() => {})
    await expect(requestCoach({ type: 'daily', context: {}, fetcher, endpoint, timeoutMs: 30 })).rejects.toMatchObject({ code: 'timeout' })
  })

  it('lança CoachError instanciável com code', () => {
    const e = new CoachError('network')
    expect(e).toBeInstanceOf(Error)
    expect(e.code).toBe('network')
    expect(e.name).toBe('CoachError')
  })
})