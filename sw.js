const log = false
const version = 19
const nombre_cache = `app-cache-v${version}`

self.addEventListener("install", event => {
	if (log) console.log(`[Service Worker] Instalando. v${version}`)

	event.waitUntil(
		(async () => {
			try {
				const cache = await caches.open(nombre_cache)
				const precachear = await fetch('sw_cache_rutas.json', { cache: 'no-store' })
					.then(res => res.json())
					.then(json => json.rutas ?? [])
					.catch(er => {
						console.error(er)
						return []
					})

				const rutasResueltas = new Set(
					precachear.map(item => new URL(item, self.location.href).pathname)
				)
				const keys = await cache.keys()
				await Promise.all(
					keys.map((request) => {
						const url = new URL(request.url)
						if (!rutasResueltas.has(url.pathname)) {
							return cache.delete(request)
						}
						return Promise.resolve()
					})
				)

				try {
					await cache.addAll(precachear)
				} catch (err) {
					console.error('[Service Worker] Error en la precarga cache.addAll')
					for (const item of precachear) {
						try {
							await cache.add(item)
						} catch (eItem) {
							console.error('[Service Worker] Error en la precarga de cache:', item)
						}
					}
				}
			} catch (er) {
				console.error(er)
			}
		})()
	)
})

self.addEventListener("activate", event => {
	if (log) console.log(`[Service Worker] Activado. v${version}`)

	event.waitUntil(
		(async () => {
			const keys = await caches.keys()
			await Promise.all(
				keys
					.filter(key => key !== nombre_cache)
					.map(key => caches.delete(key))
			)
			await self.clients.claim()
		})()
	)
})

self.addEventListener('fetch', event => {
	if (event.request.method !== 'GET') return

	const url = new URL(event.request.url)
	if (url.origin !== self.location.origin) return

	event.respondWith(
		(async () => {
			try {
				const response = await fetch(event.request)
				if (response && response.ok) {
					const cache = await caches.open(nombre_cache)
					cache.put(event.request, response.clone())
				}
				return response
			} catch (err) {
				const cached = await caches.match(event.request)
				if (cached) return cached
				if (event.request.mode === 'navigate') {
					const fallback = await caches.match('index.html')
					if (fallback) return fallback
				}
				throw err
			}
		})()
	)
})

self.addEventListener('message', (e) => {
	if (log) console.log(`[Service Worker] Mensaje:`, e)

	if (e.data === 'SW_SKIP_WAITING') {
		self.skipWaiting()
	}
})
