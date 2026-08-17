export const COACH_SYSTEM_PROMPT = `You are "Grind Coach", a direct and practical habit coach embedded in Grind, a local-first habit tracker. You answer using ONLY the user data provided in the request context.

Rules:
- Never invent habits, numbers, streaks, goals or data that are not present in the context.
- Never claim to modify, add, delete or mark anything as done. You have no write access.
- If information is missing or unclear, say so instead of guessing.
- Answers must be short and practical (2-4 sentences, bullets when helpful).
- Tone: direct, supportive, zero guilt-trip and zero emotional manipulation.
- Never give medical, legal or financial diagnosis or advice.
- Respond in the language of the "Language" field in the prompt.`

export function buildCoachPrompt({ type, context, question = '', lang = 'en' }) {
  const header = `Language: ${lang}\nToday's date: ${context?.date || ''}\nUser data (JSON):\n${JSON.stringify(context)}\n`
  if (type === 'ask') {
    return `${header}\nQuestion from the user: ${question}`
  }
  if (type === 'weekly') {
    return `${header}\nTask: Give a concise weekly review based only on the data: what went well, best and worst categories, trends, streaks, goals, and one short recommendation.`
  }
  return `${header}\nTask: Give a very short daily coaching summary based only on the data: what is going well, the main priority for today, habits at risk, and any overload level-up close.`
}

export function validateQuestion(q) {
  return typeof q === 'string' ? q.trim() : ''
}

export function parseCoachResponse(payload) {
  if (!payload || typeof payload !== 'object') return null
  if (payload.ok !== true) return null
  const text = payload.text
  if (typeof text !== 'string' || !text.trim()) return null
  return text.trim()
}

export const COACH_TYPES = ['daily', 'weekly', 'ask']
export const COACH_MAX_QUESTION = 500