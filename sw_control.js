async function sw_control(ruta) {
	if (!("serviceWorker" in navigator)) return

	const servicio = navigator.serviceWorker
	let teniaControladora = Boolean(servicio.controller)
	servicio.addEventListener("controllerchange", () => {
		if (teniaControladora) window.location.reload()
		teniaControladora = Boolean(servicio.controller)
	})

	try {
		const registro = await servicio.register(ruta)
		let consultada
		const ofrecerActualizacion = () => {
			const esperando = registro.waiting
			if (!esperando || esperando === consultada || !servicio.controller) return
			consultada = esperando
			if (confirm("Hay una nueva versión de la aplicación. ¿Quieres recargar la página para actualizar?")) {
				esperando.postMessage("SW_SKIP_WAITING")
			}
		}
		const observarInstalacion = () => registro.installing?.addEventListener("statechange", ofrecerActualizacion)
		registro.addEventListener("updatefound", observarInstalacion)
		observarInstalacion()
		ofrecerActualizacion()
	} catch (error) {
		console.error(error)
	}
}

sw_control("sw.js")
