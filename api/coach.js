import { COACH_SYSTEM_PROMPT, buildCoachPrompt, validateQuestion, COACH_TYPES, COACH_MAX_QUESTION } from '../src/logic/coach.js'

// Groq speaks the OpenAI chat-completions dialect; a direct fetch keeps this
// serverless function dependency-free and its cold start tiny.
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

const PRIMARY_MODEL = 'openai/gpt-oss-20b'
const UPSTREAM_TIMEOUT_MS = 15000
const MAX_OUTPUT_TOKENS = 2048

function log(level, msg, meta = {}) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...meta }))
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

  if (req.method === 'OPTIONS') return respond(res, 204, {})
  if (req.method !== 'POST') return respond(res, 405, { ok: false, error: 'bad-request' })

  let body
  try { body = JSON.parse((await readBody(req)) || '{}') }
  catch { return respond(res, 400, { ok: false, error: 'bad-request' }) }

  const { type, context, question, lang } = body
  log('info', 'coach-request', { type, lang, ctx_keys: context && typeof context === 'object' ? Object.keys(context).length : 0 })

  if (!COACH_TYPES.includes(type) || !context || typeof context !== 'object') {
    return respond(res, 400, { ok: false, error: 'bad-request' })
  }
  const cleanQuestion = validateQuestion(question)
  if (type === 'ask' && !cleanQuestion) return respond(res, 400, { ok: false, error: 'bad-request' })
  if (cleanQuestion.length > COACH_MAX_QUESTION) return respond(res, 400, { ok: false, error: 'bad-request' })

  const key = process.env.GROQ_API_KEY
  if (!key) {
    log('warn', 'coach-no-key', {})
    return respond(res, 503, { ok: false, error: 'no-key' })
  }

  const userPrompt = buildCoachPrompt({
    type,
    context,
    question: cleanQuestion,
    lang: lang === 'pt' ? 'pt' : 'en',
  })

  const messages = [
    { role: 'system', content: COACH_SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ]

  log('info', 'coach-calling', { model: PRIMARY_MODEL })

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)

  try {
    const upstream = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: PRIMARY_MODEL,
        messages,
        temperature: 0.6,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: ctrl.signal,
    })

    if (!upstream.ok) {
      const status = upstream.status
      log('error', 'coach-groq-error', { model: PRIMARY_MODEL, status, msg: (await upstream.text().catch(() => '')).slice(0, 200) })
      if (status === 401 || status === 403) return respond(res, 502, { ok: false, error: 'upstream' })
      if (status === 429) return respond(res, 429, { ok: false, error: 'rate-limit' })
      return respond(res, 502, { ok: false, error: 'upstream' })
    }

    const completion = await upstream.json()

    const finishReason = completion?.choices?.[0]?.finish_reason || 'none'
    const content = completion?.choices?.[0]?.message?.content
    const text = typeof content === 'string' ? content.trim() : ''

    log('info', 'coach-response', {
      model: completion?.model || PRIMARY_MODEL,
      finish_reason: finishReason,
      content_len: text.length,
    })

    if (!text) {
      log('warn', 'coach-empty-response', { finish_reason: finishReason })
      return respond(res, 502, { ok: false, error: 'empty-response' })
    }

    // If finish_reason is 'length' but we have content, keep it — the model was just cut off.
    // At 2048 tokens this should be rare, but we never want to throw away usable output.
    if (finishReason === 'length') {
      log('warn', 'coach-length-truncated', { content_len: text.length })
    }

    respond(res, 200, { ok: true, text })
  } catch (e) {
    if (e && e.name === 'AbortError') {
      log('warn', 'coach-timeout', { model: PRIMARY_MODEL })
      return respond(res, 504, { ok: false, error: 'timeout' })
    }

    log('error', 'coach-groq-error', { model: PRIMARY_MODEL, msg: e?.message || String(e) })
    respond(res, 502, { ok: false, error: 'upstream' })
  } finally {
    clearTimeout(timer)
  }
}