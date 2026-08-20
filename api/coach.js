import { COACH_SYSTEM_PROMPT, buildCoachPrompt, extractGeminiText, validateQuestion, COACH_TYPES, COACH_MAX_QUESTION } from '../src/logic/coach.js'

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
const UPSTREAM_TIMEOUT_MS = 9000
// Coach responses target 60-140 words (~200-300 tokens); 1024 leaves room for
// longer weekly/ask answers without risking a MAX_TOKENS cut-off.
const MAX_OUTPUT_TOKENS = 1024

function geminiUrl(model, key) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 1_000_000) {
        reject(new Error('body too large'))
        req.destroy()
      }
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function respond(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Vary', 'Origin')

  if (req.method === 'OPTIONS') {
    respond(res, 204, {})
    return
  }
  if (req.method !== 'POST') {
    respond(res, 405, { ok: false, error: 'bad-request' })
    return
  }

  let body
  try {
    body = JSON.parse(await readBody(req) || '{}')
  } catch {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }

  const { type, context, question, lang } = body
  if (!COACH_TYPES.includes(type) || !context || typeof context !== 'object') {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }
  const cleanQuestion = validateQuestion(question)
  if (type === 'ask' && !cleanQuestion) {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }
  if (cleanQuestion.length > COACH_MAX_QUESTION) {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    respond(res, 503, { ok: false, error: 'no-key' })
    return
  }

  const userPrompt = buildCoachPrompt({ type, context, question: cleanQuestion, lang: lang === 'pt' ? 'pt' : 'en' })
  const geminiBody = {
    systemInstruction: { parts: [{ text: COACH_SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: { temperature: 0.6, maxOutputTokens: MAX_OUTPUT_TOKENS },
  }

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const upstream = await fetch(geminiUrl(MODEL, key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiBody),
      signal: ctrl.signal,
    })
    if (upstream.status === 429) {
      respond(res, 429, { ok: false, error: 'rate-limit' })
      return
    }
    if (!upstream.ok) {
      respond(res, 502, { ok: false, error: 'upstream' })
      return
    }
    const data = await upstream.json()
    const extracted = extractGeminiText(data)
    // Never ship a partial response: if generation hit the token cap, the text
    // may end mid-sentence. Signal invalid so the client can retry instead of
    // rendering a cut-off answer.
    if (!extracted || extracted.truncated) {
      respond(res, 502, { ok: false, error: 'invalid' })
      return
    }
    respond(res, 200, { ok: true, text: extracted.text })
  } catch (e) {
    if (e && e.name === 'AbortError') {
      respond(res, 504, { ok: false, error: 'timeout' })
      return
    }
    respond(res, 502, { ok: false, error: 'upstream' })
  } finally {
    clearTimeout(timer)
  }
}