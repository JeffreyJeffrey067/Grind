import Groq from 'groq-sdk'
import { COACH_SYSTEM_PROMPT, buildCoachPrompt, validateQuestion, COACH_TYPES, COACH_MAX_QUESTION } from '../src/logic/coach.js'

const PRIMARY_MODEL = 'llama-3.3-70b-versatile'
const FALLBACK_MODEL = 'openai/gpt-oss-20b'
const UPSTREAM_TIMEOUT_MS = 15000
// 350 tokens ≈ ~200 words — enough for the longest allowed response (weekly at 150 words)
// with overhead, while physically preventing the bloat of old 1024-token responses.
const MAX_OUTPUT_TOKENS = 350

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

  const text = completion?.choices?.[0]?.message?.content
  if (!text || !text.trim()) {
    return { retry: true, code: 'invalid' }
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
          respond(res, 200, { ok: true, text: result.text })
          clearTimeout(timer)
          return
        }
        if (!result.retry) {
          respond(res, 502, { ok: false, error: result.code })
          clearTimeout(timer)
          return
        }
        lastCode = result.code
      } catch (e) {
        if (e && e.name === 'AbortError') {
          respond(res, 504, { ok: false, error: 'timeout' })
          clearTimeout(timer)
          return
        }
        // Groq SDK throws APIError / APIConnectionError with status
        const status = e?.status || e?.statusCode
        if (status === 401 || status === 403) {
          respond(res, 502, { ok: false, error: 'upstream' })
          clearTimeout(timer)
          return
        }
        if (status === 429) {
          respond(res, 429, { ok: false, error: 'rate-limit' })
          clearTimeout(timer)
          return
        }
        // Other errors — retry with fallback if this was the primary model
        if (model === PRIMARY_MODEL) {
          lastCode = 'upstream'
          continue
        }
        console.error(`[coach] Groq error for model ${model}:`, e?.message || e)
        respond(res, 502, { ok: false, error: 'upstream' })
        clearTimeout(timer)
        return
      }
    }

    respond(res, 502, { ok: false, error: lastCode })
  } catch (e) {
    if (e && e.name === 'AbortError') {
      respond(res, 504, { ok: false, error: 'timeout' })
      return
    }
    console.error('[coach] Unexpected error:', e?.message || e)
    respond(res, 502, { ok: false, error: 'upstream' })
  } finally {
    clearTimeout(timer)
  }
}