// ============================================================================
// send-push — scheduled Web Push sender
//
// Runs hourly (cron). For every user with a push subscription it computes what
// is due right now in THEIR timezone (daily reminder, streak-at-risk,
// overload nudge) from the cloud data, and sends it as an encrypted Web Push
// message. This is what makes notifications work on iOS while the app is
// fully closed — the server pushes, the browser never needs to be woken.
//
// Zero dependencies: VAPID (ES256 JWT) and RFC 8291 aes128gcm encryption are
// implemented on WebCrypto directly.
//
// Deploy:
//   supabase functions deploy send-push --no-verify-jwt
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=...
// Cron (dashboard → Edge Functions → Schedules): hourly, POST /send-push.
// Auth: requires header x-push-cron-secret matching the CRON_SECRET secret
// (scheduled invocations can't carry it via the dashboard scheduler — set the
// schedule via pg_cron + pg_net with the header, or use a trusted runner).
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SB_URL = Deno.env.get('SUPABASE_URL')!
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY')! // raw P-256 point, base64url (same value as VITE_VAPID_PUBLIC_KEY)
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')! // 32-byte d, base64url
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:grind@example.com'
const CRON_SECRET = Deno.env.get('CRON_SECRET')

const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } })

// ---------------------------------------------------------------------------
// base64url helpers
// ---------------------------------------------------------------------------

const enc = new TextEncoder()

function b64urlToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const b64 = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
  return Uint8Array.from(b64, (c) => c.charCodeAt(0))
}

function bytesToB64url(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// ---------------------------------------------------------------------------
// Timezone-aware "now"
// ---------------------------------------------------------------------------

function localNow(tz) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date())
    const get = (t) => parts.find((p) => p.type === t)?.value
    const hour = Number(get('hour')) % 24
    const minute = Number(get('minute'))
    return { date: `${get('year')}-${get('month')}-${get('day')}`, minutes: hour * 60 + minute }
  } catch {
    const d = new Date()
    const date = d.toISOString().slice(0, 10)
    return { date, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() }
  }
}

// ---------------------------------------------------------------------------
// Ported client logic (src/logic) — dates, streaks, overload, due computation
// ---------------------------------------------------------------------------

function fromKey(key) {
  if (typeof key !== 'string' || !key) return new Date(NaN)
  const [y, m, d] = key.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return new Date(NaN)
  return new Date(y, m - 1, d)
}

function toKey(d) {
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function addDays(key, n) {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

function isOneTime(h) {
  return !!h && h.tipo === 'onetime'
}

function isScheduledDay(h, date) {
  if (!h) return true
  if (isOneTime(h)) return false
  if (h.frequencia === 'diaria') return true
  if (!Array.isArray(h.frequencia) || h.frequencia.length === 0) return true
  return h.frequencia.includes(fromKey(date).getDay())
}

function prevScheduledDay(h, date) {
  if (isOneTime(h) || Number.isNaN(fromKey(date).getTime())) return date
  let d = addDays(date, -1)
  for (let i = 0; i < 7; i += 1) {
    if (isScheduledDay(h, d)) return d
    d = addDays(d, -1)
  }
  return date
}

function isDayCompleted(habit, entry) {
  return !!entry?.completo
}

function computeStreaks(habit, entries, today) {
  if (isOneTime(habit)) return { current: 0 }
  const created = (typeof habit.data_criacao === 'string' ? habit.data_criacao : '').slice(0, 10) || ''
  const createdLimit = created || '0000-00-00'

  let current = 0
  let cursor = today
  if (!isScheduledDay(habit, cursor)) cursor = prevScheduledDay(habit, cursor)
  if (cursor < createdLimit) return { current: 0 }
  if (!isDayCompleted(habit, entries[cursor])) {
    if (cursor === today) {
      cursor = prevScheduledDay(habit, cursor)
      if (cursor < createdLimit) return { current: 0 }
    } else {
      return { current: 0 }
    }
  }
  while (isDayCompleted(habit, entries[cursor]) && cursor >= createdLimit) {
    current += 1
    cursor = prevScheduledDay(habit, cursor)
  }
  return { current }
}

function isStreakAtRisk(habit, entries, today) {
  if (!habit || isOneTime(habit)) return false
  if (habit.ativo === false) return false
  if (!isScheduledDay(habit, today)) return false
  if (isDayCompleted(habit, entries[today])) return false
  return computeStreaks(habit, entries, today).current > 0
}

const OVERLOAD_NUDGE_WINDOW = 2

function getOverloadNudge(habit, entries, today) {
  if (!habit) return null
  if (habit.tipo === 'binario' || isOneTime(habit)) return null
  if (habit.ativo === false) return null
  const target = Number(habit.dias_sucesso_seguidos) || 0
  if (target <= 0) return null
  const current = computeStreaks(habit, entries, today).current
  const remaining = target - current
  if (remaining <= 0 || remaining > OVERLOAD_NUDGE_WINDOW) return null
  return { current, target, remaining }
}

function parseTime(time) {
  if (typeof time !== 'string') return null
  const m = time.match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

// Copy of the client i18n notification strings (en.js / pt.js).
const COPY = {
  en: {
    dailyTitle: 'Grind — contract still open',
    dailyBody: (n) => `${n} commitment${n === 1 ? '' : 's'} still open. Don't fuck up the contract.`,
    streakTitle: 'Streak on the line',
    streakBody: (names) => `${names.join(', ')} ${names.length === 1 ? 'needs' : 'need'} you. Don't fuck up the streak.`,
    overloadTitle: 'Standard raise close',
    overloadBody: (names) => `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} close to a raise. Don't fucking stop now.`,
  },
  pt: {
    dailyTitle: 'Grind — contrato em aberto',
    dailyBody: (n) => `${n} compromisso${n === 1 ? '' : 's'} em aberto. Não fodas o contrato.`,
    streakTitle: 'Streak na corda',
    streakBody: (names) => `${names.join(', ')} ${names.length === 1 ? 'precisa' : 'precisam'} de ti. Não fodas o streak.`,
    overloadTitle: 'Subida de padrão perto',
    overloadBody: (names) => `${names.join(', ')} ${names.length === 1 ? 'está' : 'estão'} perto de subir. Não pares agora, caralho.`,
  },
}

function computeDue(habits, entries, settings, today, nowMinutes) {
  const due = []
  const recurring = habits.filter((h) => h.ativo !== false && !isOneTime(h))
  const scheduled = recurring.filter((h) => isScheduledDay(h, today))
  const remaining = scheduled.filter((h) => !isDayCompleted(h, entries[h.id])).length

  const reminderMin = parseTime(settings.reminder_time)
  if (settings.daily_reminder && reminderMin !== null && nowMinutes >= reminderMin && remaining > 0) {
    due.push({ kind: 'daily', remaining })
  }

  if (settings.streak_warnings) {
    const atRisk = recurring.filter((h) => isStreakAtRisk(h, entries, today)).map((h) => h.nome)
    if (atRisk.length > 0) due.push({ kind: 'streak', atRisk })
  }

  if (settings.overload_reminders) {
    const overload = recurring
      .map((h) => ({ h, n: getOverloadNudge(h, entries, today) }))
      .filter((x) => x.n)
      .map((x) => x.h.nome)
    if (overload.length > 0) due.push({ kind: 'overload', overload })
  }

  return due
}

// ---------------------------------------------------------------------------
// VAPID — ES256 JWT
// ---------------------------------------------------------------------------

// Lazy: with secrets unset this would throw at module load and crash every
// invocation; deferred so the function only fails when it actually runs.
let vapidPublicBytes = null
function vapidBytes() {
  if (!vapidPublicBytes) vapidPublicBytes = b64urlToBytes(VAPID_PUBLIC)
  return vapidPublicBytes
}

// VAPID aud must match the push service host. Apple's web push endpoint
// (web.push.apple.com) REJECTS other audiences (403 BadJwtToken) — deriving
// aud from the endpoint origin itself is correct for Apple, FCM and Mozilla.
function audienceFor(endpoint) {
  return new URL(endpoint).origin
}

let vapidKeyCache = null
async function vapidSigningKey() {
  if (vapidKeyCache) return vapidKeyCache
  const pub = vapidBytes()
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: bytesToB64url(pub.slice(1, 33)),
    y: bytesToB64url(pub.slice(33, 65)),
    d: VAPID_PRIVATE,
    ext: true,
  }
  vapidKeyCache = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return vapidKeyCache
}

async function vapidAuthorization(endpoint) {
  const header = enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  const payload = enc.encode(
    JSON.stringify({
      aud: audienceFor(endpoint),
      exp: Math.floor(Date.now() / 1000) + 12 * 3600,
      sub: VAPID_SUBJECT,
    }),
  )
  const signingInput = `${bytesToB64url(header)}.${bytesToB64url(payload)}`
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    await vapidSigningKey(),
    enc.encode(signingInput),
  )
  return `vapid t=${signingInput}.${bytesToB64url(new Uint8Array(sig))}, k=${bytesToB64url(vapidBytes())}`
}

// ---------------------------------------------------------------------------
// RFC 8291 aes128gcm encryption
// ---------------------------------------------------------------------------

async function encryptPayload(userPubB64url, authB64url, plaintextBytes) {
  const userPub = await crypto.subtle.importKey(
    'raw',
    b64urlToBytes(userPubB64url),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )

  // Ephemeral server keypair for this message.
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const ephPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey))

  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: userPub }, eph.privateKey, 256))
  const authSecret = b64urlToBytes(authB64url)

  // PRK_key = HKDF(ecdh_secret, salt=auth, info="WebPush: info" 0x00 | user_pub | eph_pub)
  const up = b64urlToBytes(userPubB64url)
  const infoKey = new Uint8Array(enc.encode('WebPush: info').length + 1 + up.length + ephPubRaw.length)
  {
    const base = enc.encode('WebPush: info')
    infoKey.set(base, 0)
    infoKey.set(new Uint8Array([0]), base.length)
    infoKey.set(up, base.length + 1)
    infoKey.set(ephPubRaw, base.length + 1 + up.length)
  }
  const prkKey = await hkdf(ecdhSecret, authSecret, infoKey, 32)

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(prkKey, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(prkKey, salt, enc.encode('Content-Encoding: nonce\0'), 12)

  // aes128gcm header: salt(16) | rs(4) | idlen(1) | keyid(65)
  const rs = 4096
  const header = new Uint8Array(16 + 4 + 1 + ephPubRaw.length)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(16, rs)
  header[20] = ephPubRaw.length
  header.set(ephPubRaw, 21)

  // Payload: plaintext + padding delimiter 0x02.
  const padded = new Uint8Array(plaintextBytes.length + 1)
  padded.set(plaintextBytes, 0)
  padded[plaintextBytes.length] = 0x02

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  // RFC 8188 §2: "The additional data passed to each invocation of
  // AEAD_AES_128_GCM is a zero-length octet sequence." The AAD must be EMPTY
  // (header-as-AAD was the legacy aesgcm convention — using it here makes the
  // payload undecryptable, and user agents drop it silently).
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: new Uint8Array(0), tagLength: 128 }, aesKey, padded),
  )

  const out = new Uint8Array(header.length + cipher.length)
  out.set(header, 0)
  out.set(cipher, header.length)
  return out
}

async function hkdf(ikm, salt, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8)
  return new Uint8Array(bits)
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

async function sendToSubscription(sub, payload) {
  const body = await encryptPayload(sub.p256dh, sub.auth, enc.encode(JSON.stringify(payload)))
  const authorization = await vapidAuthorization(sub.endpoint)
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    // No Topic header: Apple rejects non-origin topics (400 BadWebPushTopic);
    // the header is optional so we simply omit it everywhere.
    headers: {
      Authorization: authorization,
      'Content-Length': String(body.length),
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: String(4 * 3600),
      Urgency: 'normal',
    },
    body,
  })
  return { status: res.status, reason: await res.text().catch(() => ''), endpoint: sub.endpoint }
}

function payloadFor(kind, item, lang) {
  const c = COPY[lang] || COPY.en
  if (kind === 'daily') return { title: c.dailyTitle, body: c.dailyBody(item.remaining) }
  if (kind === 'streak') return { title: c.streakTitle, body: c.streakBody(item.atRisk) }
  return { title: c.overloadTitle, body: c.overloadBody(item.overload) }
}

// ---------------------------------------------------------------------------
// Sweep
// ---------------------------------------------------------------------------

let lastRunStart = 0
const MIN_RUN_INTERVAL_MS = 10 * 60 * 1000

function missingSecrets() {
  const missing = []
  if (!VAPID_PUBLIC) missing.push('VAPID_PUBLIC_KEY')
  if (!VAPID_PRIVATE) missing.push('VAPID_PRIVATE_KEY')
  return missing
}

async function sweep() {
  // Simple guard so an overlapping schedule can't double-fire (push_log is the
  // real dedupe, this just saves work).
  if (Date.now() - lastRunStart < MIN_RUN_INTERVAL_MS) return { skipped: true }
  lastRunStart = Date.now()

  const missing = missingSecrets()
  if (missing.length > 0) {
    throw new Error(`Missing function secrets: ${missing.join(', ')}. Set them with: supabase secrets set ...`)
  }

  const { data: subs, error: subErr } = await sb
    .from('push_subscriptions')
    .select('endpoint,user_id,p256dh,auth')
  if (subErr) throw subErr
  const userIds = [...new Set((subs || []).map((s) => s.user_id))]

  let sent = 0
  let failed = 0
  const deadEndpoints = []

  for (const userId of userIds) {
    const { data: prefs } = await sb.from('user_preferences').select('*').eq('user_id', userId).maybeSingle()
    if (!prefs || prefs.notifications_enabled !== true) continue

    const { date: today, minutes: nowMinutes } = localNow(prefs.timezone || 'UTC')

    const { data: habits } = await sb.from('habits').select('*').eq('user_id', userId)
    const { data: entryRows } = await sb
      .from('entries')
      .select('habit_id,data,valor,completo')
      .eq('user_id', userId)
      .gte('data', addDays(today, -45))
    const entries = {}
    for (const e of entryRows || []) (entries[e.habit_id] ||= {})[e.data] = e

    const settings = {
      reminder_time: prefs.reminder_time,
      daily_reminder: prefs.daily_reminder,
      streak_warnings: prefs.streak_warnings,
      overload_reminders: prefs.overload_reminders,
    }
    const due = computeDue(habits || [], entries, settings, today, nowMinutes)
    if (due.length === 0) continue

    const { data: logged } = await sb
      .from('push_log')
      .select('kind')
      .eq('user_id', userId)
      .eq('data', today)
      .in('kind', due.map((d) => d.kind))
    const doneKinds = new Set((logged || []).map((r) => r.kind))

    for (const item of due) {
      if (doneKinds.has(item.kind)) continue
      const payload = payloadFor(item.kind, item, prefs.lang)
      // Fire-once: claim first by writing the log row immediately, so a crash
      // mid-sweep can never spam duplicates on the next run.
      // eslint-disable-next-line no-await-in-loop
      const { error: logErr } = await sb
        .from('push_log')
        .upsert({ id: `${userId}|${today}|${item.kind}`, user_id: userId, data: today, kind: item.kind }, { onConflict: 'id' })
      // eslint-disable-next-line no-await-in-loop
      if (logErr) continue
      const userSubs = (subs || []).filter((s) => s.user_id === userId)
      const results = []
      for (const sub of userSubs) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const r = await sendToSubscription(sub, payload)
          results.push(r)
          if (r.status === 201 || r.status === 200 || r.status === 202) sent += 1
          else failed += 1
          if (r.status === 404 || r.status === 410) deadEndpoints.push(sub.endpoint)
        } catch (e) {
          results.push({ status: 0, reason: String(e?.message || e), endpoint: sub.endpoint })
          failed += 1
        }
      }
      // If EVERY send failed, release the fire-once claim so the next run can
      // retry (e.g. after fixing VAPID config). A partial success keeps it to
      // avoid duplicates. 404/410 endpoints are pruned below regardless.
      const anyOk = results.some((r) => r.status === 200 || r.status === 201 || r.status === 202)
      if (results.length > 0 && !anyOk) {
        await sb.from('push_log').delete().eq('id', `${userId}|${today}|${item.kind}`)
      }
      const bad = results.filter((r) => !(r.status === 200 || r.status === 201 || r.status === 202))
      if (bad.length > 0) {
        console.error(JSON.stringify({ user_id: userId, kind: item.kind, failures: bad.map((r) => ({ status: r.status, reason: (r.reason || '').slice(0, 200) })) }))
      }
    }
  }

  if (deadEndpoints.length > 0) {
    await sb.from('push_subscriptions').delete().in('endpoint', deadEndpoints)
  }

  return { users: userIds.length, sent, failed }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-push-cron-secret',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  // Auth gate: either the shared cron secret or the service role key.
  const secretOk = CRON_SECRET && req.headers.get('x-push-cron-secret') === CRON_SECRET
  const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const serviceOk = SB_KEY && bearer === SB_KEY
  if (!secretOk && !serviceOk) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } })
  }

  try {
    const result = await sweep()
    return new Response(JSON.stringify(result), { headers: { ...cors, 'Content-Type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err?.message || err) }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  }
})
