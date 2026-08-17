import { describe, it, expect } from 'vitest'
import { buildCoachPrompt, parseCoachResponse, validateQuestion, COACH_SYSTEM_PROMPT } from '../src/logic/coach.js'

const ctx = { date: '2026-08-17', daily: { progress: 50 } }

describe('buildCoachPrompt', () => {
  it('inclui idioma, data e contexto serializado no daily', () => {
    const p = buildCoachPrompt({ type: 'daily', context: ctx, lang: 'pt' })
    expect(p).toContain('Language: pt')
    expect(p).toContain('2026-08-17')
    expect(p).toContain('"date":"2026-08-17"')
    expect(p).toContain('daily coaching summary')
  })

  it('pede revisão semanal', () => {
    const p = buildCoachPrompt({ type: 'weekly', context: ctx, lang: 'en' })
    expect(p).toContain('weekly review')
  })

  it('inclui a pergunta no modo ask', () => {
    const p = buildCoachPrompt({ type: 'ask', context: ctx, question: 'Devo subir a meta?', lang: 'pt' })
    expect(p).toContain('Devo subir a meta?')
  })

  it('não perde contexto quando o question falta no ask', () => {
    const p = buildCoachPrompt({ type: 'ask', context: ctx, lang: 'en' })
    expect(p).toContain('Question from the user: ')
  })
})

describe('validateQuestion', () => {
  it('retorna string limpa', () => {
    expect(validateQuestion('  hey  ')).toBe('hey')
  })
  it('devolve string vazia para whitespace ou não-string', () => {
    expect(validateQuestion('   ')).toBe('')
    expect(validateQuestion(undefined)).toBe('')
    expect(validateQuestion(null)).toBe('')
    expect(validateQuestion(42)).toBe('')
  })
})

describe('parseCoachResponse', () => {
  it('aceita resposta válida e limpa espaços', () => {
    expect(parseCoachResponse({ ok: true, text: '  boom  ' })).toBe('boom')
  })
  it('rejeita ok:false', () => {
    expect(parseCoachResponse({ ok: false, text: 'x' })).toBeNull()
  })
  it('rejeita texto vazio ou não-string', () => {
    expect(parseCoachResponse({ ok: true, text: '   ' })).toBeNull()
    expect(parseCoachResponse({ ok: true, text: 42 })).toBeNull()
    expect(parseCoachResponse({ ok: true })).toBeNull()
  })
  it('rejeita payloads malformados', () => {
    expect(parseCoachResponse(null)).toBeNull()
    expect(parseCoachResponse(undefined)).toBeNull()
    expect(parseCoachResponse('nope')).toBeNull()
  })
})

describe('COACH_SYSTEM_PROMPT', () => {
  it('contém as regras obrigatórias', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Never invent')
    expect(COACH_SYSTEM_PROMPT).toContain('no write access')
    expect(COACH_SYSTEM_PROMPT).toContain('zero guilt-trip')
    expect(COACH_SYSTEM_PROMPT).toContain('medical')
  })
})