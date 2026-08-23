import { describe, it, expect } from 'vitest'
import { buildCoachPrompt, parseCoachResponse, validateQuestion, extractGeminiText, COACH_SYSTEM_PROMPT } from '../src/logic/coach.js'

const ctx = { date: '2026-08-17', daily: { progress: 50 } }

describe('buildCoachPrompt', () => {
  it('inclui idioma, data e contexto serializado no daily', () => {
    const p = buildCoachPrompt({ type: 'daily', context: ctx, lang: 'pt' })
    expect(p).toContain('Language: pt')
    expect(p).toContain('2026-08-17')
    expect(p).toContain('"date":"2026-08-17"')
    expect(p).toContain('Daily coaching verdict')
  })

  it('pede revisão semanal', () => {
    const p = buildCoachPrompt({ type: 'weekly', context: ctx, lang: 'en' })
    expect(p).toContain('Weekly review')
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
    expect(COACH_SYSTEM_PROMPT).toContain('Zero guilt-trip')
    expect(COACH_SYSTEM_PROMPT).toContain('medical')
  })

  it('define o comprimento-alvo e proíbe frases cortadas', () => {
    expect(COACH_SYSTEM_PROMPT).toMatch(/40-80/)
    expect(COACH_SYSTEM_PROMPT).toContain('Never output a partial')
    expect(COACH_SYSTEM_PROMPT).toContain('Never bloat')
  })

  it('define a estrutura curta: WHAT HAPPENED / WHAT IT MEANS / WHAT TO DO', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('WHAT HAPPENED')
    expect(COACH_SYSTEM_PROMPT).toContain('WHAT IT MEANS')
    expect(COACH_SYSTEM_PROMPT).toContain('WHAT TO DO')
  })

  it('autoriza profanidade naturalmente e sem exagero', () => {
    expect(COACH_SYSTEM_PROMPT.toLowerCase()).toContain('profanity')
    expect(COACH_SYSTEM_PROMPT).toContain('Profanity is part of your voice')
    expect(COACH_SYSTEM_PROMPT).toContain('If you remove the profanity and the sentence loses nothing')
  })

  it('proíbe frases genéricas de IA e linguagem parental', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Keep up the great work!')
    expect(COACH_SYSTEM_PROMPT).toContain('I believe in you')
    expect(COACH_SYSTEM_PROMPT).toContain('no write access')
  })

  it('exige português europeu quando o idioma é pt', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('European Portuguese')
    expect(COACH_SYSTEM_PROMPT).toContain('Language')
  })

  it('exige interpretação dos dados em vez de os listar', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Interpret')
    expect(COACH_SYSTEM_PROMPT).toContain('never list')
    expect(COACH_SYSTEM_PROMPT).toContain('Never invent')
  })

  it('proíbe explicação interna do sistema', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Never explain the system')
    expect(COACH_SYSTEM_PROMPT).toContain('the system is flagging')
  })

  it('define word counts máximos para daily (40-80) e weekly (80-150)', () => {
    expect(COACH_SYSTEM_PROMPT).toMatch(/40-80/)
    expect(COACH_SYSTEM_PROMPT).toMatch(/80-150/)
  })

  it('exige profanidade como parte da voz e não cosmético', () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Profanity is part of your voice')
    expect(COACH_SYSTEM_PROMPT).toContain('If you remove the profanity')
    expect(COACH_SYSTEM_PROMPT).toContain('the profanity was wrong')
  })
})

describe('buildCoachPrompt — daily task formatting', () => {
  it('daily impõe estrutura de 3 blocos com limites de comprimento', () => {
    const p = buildCoachPrompt({ type: 'daily', context: {}, lang: 'en' })
    expect(p).toContain('3 blocks')
    expect(p).toContain('40-80 words')
    expect(p).toContain('max 15 words')
    expect(p).toContain('WHAT HAPPENED')
    expect(p).toContain('WHAT IT MEANS')
    expect(p).toContain('WHAT TO DO')
  })

  it('daily proíbe explicar o sistema ou o algoritmo', () => {
    const p = buildCoachPrompt({ type: 'daily', context: {}, lang: 'en' })
    expect(p).toContain('NEVER explain the system')
  })

  it('daily nunca deve exceder 90 palavras', () => {
    const p = buildCoachPrompt({ type: 'daily', context: {}, lang: 'en' })
    expect(p).toContain('NEVER exceed 90 words')
  })

  it('weekly limita a 80-150 palavras e proíbe explicações do sistema', () => {
    const p = buildCoachPrompt({ type: 'weekly', context: {}, lang: 'en' })
    expect(p).toContain('80-150 words')
    expect(p).toContain('Never explain the system')
  })

  it('ask mode mantém-se com a pergunta do utilizador', () => {
    const p = buildCoachPrompt({ type: 'ask', context: {}, question: 'What now?', lang: 'en' })
    expect(p).toContain('What now?')
  })
})

describe('extractGeminiText', () => {
  it('extrai texto completo de uma resposta válida', () => {
    const r = extractGeminiText({ candidates: [{ content: { parts: [{ text: '  two habits done.  ' }] }, finishReason: 'STOP' }] })
    expect(r).toEqual({ text: 'two habits done.', truncated: false })
  })

  it('junta múltiplas partes', () => {
    const r = extractGeminiText({ candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] }, finishReason: 'STOP' }] })
    expect(r).toEqual({ text: 'ab', truncated: false })
  })

  it('marca como truncada quando o limite de tokens é atingido', () => {
    const r = extractGeminiText({ candidates: [{ content: { parts: [{ text: 'cut mid-sen' }] }, finishReason: 'MAX_TOKENS' }] })
    expect(r).toEqual({ text: 'cut mid-sen', truncated: true })
  })

  it('devolve null sem candidatos, texto vazio ou payload inválido', () => {
    expect(extractGeminiText({})).toBeNull()
    expect(extractGeminiText({ candidates: [] })).toBeNull()
    expect(extractGeminiText({ candidates: [{ content: { parts: [{ text: '   ' }] }, finishReason: 'STOP' }] })).toBeNull()
    expect(extractGeminiText(null)).toBeNull()
    expect(extractGeminiText('nope')).toBeNull()
  })
})