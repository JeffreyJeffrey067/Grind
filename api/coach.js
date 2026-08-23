import Groq from 'groq-sdk'
import { COACH_SYSTEM_PROMPT, buildCoachPrompt, validateQuestion, COACH_TYPES, COACH_MAX_QUESTION } from '../src/logic/coach.js'

const PRIMARY_MODEL = 'llama-3.3-70b-versatile'
const FALLBACK_MODEL = 'openai/gpt-oss-20b'
const UPSTREAM_TIMEOUT_MS = 15000
// 768 tokens — enough for a full daily/weekly response (prompt enforces 40-150 word limit)
// while giving the model breathing room to avoid truncation at the very end.
const MAX_OUTPUT_TOKENS = 768

// Production-safe logging: never log API keys, tokens, or personal data.
function safeLog(level, msg, meta = {}) {
  const entry = { ts: new Date().toISOString(), msg, ...meta }
  const method = console[level] || console.error
  method(JSON.stringify(entry))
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

async function callGroq(model, apiKey, messages, signal) {
  const groq = new Groq({ apiKey, timeout: UPSTREAM_TIMEOUT_MS })

  const completion = await groq.chat.completions.create(
    {
      messages,
      model,
      temperature: 0.6,
      max_tokens: MAX_OUTPUT_TOKENS,
    },
    { signal },
  )

  const choice = completion?.choices?.[0]
  const finishReason = choice?.finish_reason || 'none'
  const text = choice?.message?.content

  safeLog('info', `groq-response`, {
    model,
    finish_reason: finishReason,
    content_len: typeof text === 'string' ? text.length : null,
    content_type: typeof text,
  })

  if (!text || !text.trim()) {
    safeLog('warn', `groq-empty-content`, { model, finish_reason: finishReason })
    // Retry with fallback — the other model might produce content.
    return { retry: true, code: 'empty-response' }
  }

  const truncated =
    completion.choices[0].finish_reason === 'length' ||
    completion.choices[0].finish_reason === 'max_tokens'

  return { retry: false, ok: true, text: text.trim(), truncated }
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
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }

  const { type, context, question, lang } = body
  safeLog('info', `coach-request`, { type, lang, ctx_keys: context ? Object.keys(context).length : 0 })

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

  const key = process.env.GROQ_API_KEY
  if (!key) {
    safeLog('warn', `coach-no-key`, {})
    respond(res, 503, { ok: false, error: 'no-key' })
    return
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

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)

  try {
    const models = [PRIMARY_MODEL, FALLBACK_MODEL]
    let lastCode = 'upstream'

    for (const model of models) {
      try {
        const result = await callGroq(model, key, messages, ctrl.signal)
        if (result.ok) {
          safeLog('info', `coach-ok`, { model, text_len: result.text.length })
          respond(res, 200, { ok: true, text: result.text })
          clearTimeout(timer)
          return
        }
        // Not retryable (empty content, auth error, model missing)
        if (!result.retry) {
          safeLog('warn', `coach-nonretryable`, { model, code: result.code })
          respond(res, 502, { ok: false, error: result.code })
          clearTimeout(timer)
          return
        }
        safeLog('warn', `coach-retrying`, { model, code: result.code })
        lastCode = result.code
      } catch (e) {
        if (e && e.name === 'AbortError') {
          safeLog('warn', 'coach-timeout', { model })
          respond(res, 504, { ok: false, error: 'timeout' })
          clearTimeout(timer)
          return
        }
        const status = e?.status || e?.statusCode
        safeLog('error', 'coach-groq-error', { model, status, msg: e?.message || String(e) })
        if (status === 401 || status === 403) {
          respond(res, 502, { ok: false, error: 'upstream' })
          clearTimeout(timer)
          return
        }
        if (status === 429) {
          if (model === PRIMARY_MODEL) { lastCode = 'rate-limit'; continue }
          respond(res, 429, { ok: false, error: 'rate-limit' })
          clearTimeout(timer)
          return
        }
        if (model === PRIMARY_MODEL) {
          lastCode = 'upstream'
          continue
        }
        respond(res, 502, { ok: false, error: 'upstream' })
        clearTimeout(timer)
        return
      }
    }

    safeLog('error', 'coach-all-models-failed', { lastCode })
    respond(res, 502, { ok: false, error: lastCode })
  } catch (e) {
    if (e && e.name === 'AbortError') {
      respond(res, 504, { ok: false, error: 'timeout' })
      return
    }
    safeLog('error', 'coach-unexpected', { msg: e?.message || String(e) })
    respond(res, 502, { ok: false, error: 'upstream' })
  } finally {
    clearTimeout(timer)
  }
}