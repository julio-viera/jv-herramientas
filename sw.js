const version = 29
const ambito = self.registration.scope
const prefijo_cache = `jv-herramientas:${ambito}:v`
const nombre_cache = prefijo_cache + version
const inicio = new URL("index.html", ambito)

self.addEventListener("install", (evento) => {
	evento.waitUntil((async () => {
		const respuesta = await fetch(new URL("sw_cache_rutas.json", ambito), { cache: "no-store" })
		if (!respuesta.ok) throw new Error("No se pudo obtener el listado de precarga")
		const { rutas } = await respuesta.json()
		if (!Array.isArray(rutas) || !rutas.includes("index.html")) throw new Error("Listado de precarga incompleto")

		const cache = await caches.open(nombre_cache)
		await cache.addAll(rutas.map((ruta) => new Request(new URL(ruta, ambito), { cache: "reload" })))
	})())
})

self.addEventListener("activate", (evento) => {
	evento.waitUntil((async () => {
		const claves = await caches.keys()
		await Promise.all(claves.map(async (clave) => {
			if (clave === nombre_cache) return
			if (clave.startsWith(prefijo_cache) ||
				(/^app-cache-v\d+$/.test(clave) && await caches.match(inicio, { cacheName: clave }))) {
				await caches.delete(clave)
			}
		}))
		await self.clients.claim()
	})())
})

self.addEventListener("fetch", (evento) => {
	const solicitud = evento.request
	if (solicitud.method !== "GET" || !solicitud.url.startsWith(ambito)) return

	const enRed = fetch(solicitud)
	evento.waitUntil(enRed.then(async (respuesta) => {
		if (!respuesta.ok || respuesta.status === 206) return
		const copia = respuesta.clone()
		const cache = await caches.open(nombre_cache)
		await cache.put(solicitud, copia)
	}).catch(() => {}))

	evento.respondWith(enRed.catch(async (error) => {
		const cache = await caches.open(nombre_cache)
		const guardado = await cache.match(solicitud)
		if (guardado) return guardado
		if (solicitud.mode === "navigate") {
			const portada = await cache.match(inicio)
			if (portada) return portada
		}
		throw error
	}))
})

self.addEventListener("message", (evento) => {
	if (evento.data === "SW_SKIP_WAITING") evento.waitUntil(self.skipWaiting())
})
