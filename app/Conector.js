/*
*    @author     Julio Viera 2023
*/
export class Conector {
	constructor(config = {}) {
		this.config = config
		this.ruta_base = this.config && this.config.ruta_base ? this.config.ruta_base : ''
		this.cabeceras = this.config && this.config.cabeceras ? this.config.cabeceras : {}
		this.app = this.config && this.config.app_ref ? this.config.app_ref : null
	}

	agregarCabecera(nombre, valor) {
		this.cabeceras[nombre] = valor
	}
	quitarCabecera(nombre) {
		delete this.cabeceras[nombre]
	}

	async get(uri, cabeceras_extra = {}) {
		const cab = { ...(this.cabeceras ?? {}), ...cabeceras_extra }

		return fetch(this.ruta_base + uri, { method: 'GET', headers: cab }).then((res) => {
			if (res.status == 402) {
				if(this.app){
					this.app.mensaje = this.app._("No está logeado.")
				}
				return null
			}
			return res
		})
	}

	async post(uri, datos, cabeceras_extra = {}) {
		const cab = { ...(this.cabeceras ?? {}), ...cabeceras_extra }

		if (!(datos instanceof FormData)) {
			datos = this.construirParametros(datos)
			if (!cab['Content-Type']) cab['Content-Type'] = 'application/x-www-form-urlencoded'
		}

		return fetch(this.ruta_base + uri, { method: 'POST', headers: cab, body: datos }).then((res) => {
			if (res.status == 402) {
				if(this.app){
					this.app.mensaje = this.app._("No está logeado.")
				}
				return null
			}
			return res
		})
	}

	construirParametros(datos) {
		if (datos instanceof FormData) return datos

		if (Array.isArray(datos) || typeof datos === 'object') {
			const partes = []
			for (const k in datos) {
				partes.push(encodeURIComponent(k) + '=' + encodeURIComponent(datos[k]))
			}
			return partes.join('&')
		}
		return datos;
	}
}
