const CACHE = 'grind-v1'
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// ---------------------------------------------------------------------------
// Notifications
//
// Local notifications are fired by the page (services/notifications.js), which
// also writes a "snapshot" of what is due for the rest of today into IndexedDB
// (db grind-sw / store kv / key notify-snapshot). The SW re-fires items whose
// time has passed and that have not been shown yet, so an installed PWA keeps
// delivering the daily reminder / streak / overload nudges even when the app
// was closed — via Periodic Background Sync where the browser supports it.
// ---------------------------------------------------------------------------

const SW_DB = 'grind-sw'
const SW_STORE = 'kv'
const SNAPSHOT_KEY = 'notify-snapshot'
const VAPID_KEY = 'vapid-public'
const PERIODIC_TAG = 'grind-notify'

// Minimal base64url → Uint8Array (no imports in sw.js).
function base64UrlToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String || '').replace(/-/g, '+').replace(/_/g, '/') + padding
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
}

function openKv() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SW_DB, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(SW_STORE)) req.result.createObjectStore(SW_STORE)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function idbGet(key) {
  return openKv().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(undefined)
        try {
          const tx = db.transaction(SW_STORE, 'readonly')
          const req = tx.objectStore(SW_STORE).get(key)
          tx.oncomplete = () => {
            db.close()
            resolve(req.result)
          }
          tx.onerror = () => {
            db.close()
            resolve(undefined)
          }
        } catch {
          db.close()
          resolve(undefined)
        }
      }),
  )
}

function idbSet(key, value) {
  return openKv().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve()
        try {
          const tx = db.transaction(SW_STORE, 'readwrite')
          tx.objectStore(SW_STORE).put(value, key)
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => {
            db.close()
            resolve()
          }
        } catch {
          db.close()
          resolve()
        }
      }),
  )
}

async function fireSnapshot() {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const snap = await idbGet(SNAPSHOT_KEY)
    if (!snap || !Array.isArray(snap.items) || snap.items.length === 0) return

    const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD local
    if (snap.date !== today) return // stale snapshot; page refreshes it on next open

    const marks = (await idbGet('notified')) || {}
    const kinds = marks.date === today ? marks.kinds || {} : {}
    const now = Date.now()

    for (const item of snap.items) {
      if (kinds[item.kind]) continue
      if (new Date(item.when).getTime() > now) continue // not due yet
      await self.registration.showNotification(item.title, {
        body: item.body || '',
        tag: item.tag,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
      })
      kinds[item.kind] = true
    }

    const remaining = Object.keys(kinds).length
    if (remaining > 0) await idbSet('notified', { date: today, kinds })
  } catch {
    /* best effort */
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === PERIODIC_TAG) event.waitUntil(fireSnapshot())
})

// Wake shortly after the reminder time even if periodic sync hasn't run yet.
// The page also forwards the current VAPID public key here on every launch so
// `pushsubscriptionchange` can re-subscribe with the CORRECT key (an SW-side
// subscribe without a key is how a device ends up silently ignoring pushes).
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'grind:notify-check') {
    event.waitUntil(fireSnapshot())
    return
  }
  if (event.data && event.data.type === 'grind:vapid-key' && typeof event.data.key === 'string') {
    event.waitUntil(idbSet(VAPID_KEY, event.data.key))
  }
})

// ---------------------------------------------------------------------------
// Server Web Push (works while the app is fully closed, incl. iOS PWAs)
// ---------------------------------------------------------------------------

self.addEventListener('push', (event) => {
  // Web Push REQUIRES a visible notification. Without permission the show()
  // below throws or the platform silently force-shows one — neither is good.
  // Bail out cleanly; the next app open reconciles everything anyway.
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return

  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { title: 'Grind', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Grind', {
      body: payload.body || '',
      tag: payload.tag || 'grind-push',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
    }),
  )
})

// Keep the push subscription alive if the server rotation invalidates it.
// MUST re-subscribe with the stored applicationServerKey: subscribing without
// one binds the new subscription to a stale key and pushes silently stop.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const key = await idbGet(VAPID_KEY)
        const options = { userVisibleOnly: true }
        if (key && typeof key === 'string') {
          options.applicationServerKey = base64UrlToUint8Array(key)
        }
        const sub = await self.registration.pushManager.subscribe(options)
        const clientsList = await self.clients.matchAll({ type: 'window' })
        const client = clientsList[0]
        if (client) {
          client.postMessage({ type: 'grind:push-subscription', endpoint: sub.endpoint })
          return
        }
        // No open window: store and let the page reconcile on next launch.
        const db = await openKv()
        if (db) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve) => {
            const tx = db.transaction(SW_STORE, 'readwrite')
            tx.objectStore(SW_STORE).put({ endpoint: sub.endpoint }, 'pending-sub')
            tx.oncomplete = resolve
          })
          db.close()
        }
      } catch {
        /* nothing else we can do from the SW */
      }
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus()
      }
      return clients.openWindow('/')
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy))
          return res
        })
        .catch(() => caches.match('/index.html')),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return res
        })
        .catch(() => cached)
      return cached || fetched
    }),
  )
})
