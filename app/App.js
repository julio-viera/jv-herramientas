/*
*    @author     Julio Viera 2023
*/
import { Util } from "./Util.js"
import { Conector } from "./Conector.js"
import { AlmacenajeLocal } from "./AlmacenajeLocal.js"
import { MenuUI } from "./componente/menu/js/MenuUI.js"
import { MensajeUI } from "./componente/mensaje/js/MensajeUI.js"
import { PopUp } from "./componente/popup/js/PopUp.js"
import { PantallaCarga } from "./componente/pantalla_carga/js/PantallaCarga.js"
import { PantallaSinContenido } from "./componente/pantalla_sin_contenido/js/PantallaSinContenido.js"
import "./componente/areatexto/js/AreaTexto.js"
import "./componente/visor_doc/js/VisorDoc.js"
import "./componente/cargador_de_archivos/js/CargadorDeArchivos.js"

window.addEventListener("load", () => {
	window.App = new App()
})

export class App {
	static _instancia

	constructor() {
		if (App._instancia) return App._instancia

		this.modulos_map = {}
		this.modulo_actual = null
		this.configuracion = {}
		this.almacenaje = new AlmacenajeLocal()

		this.cargar = this.cargar.bind(this)
		this.comprobarCarga = this.comprobarCarga.bind(this)
		this.navegarHash = this.navegarHash.bind(this)
		this.comprobarCierre = this.comprobarCierre.bind(this)
		this.cargarModulo = this.cargarModulo.bind(this)
		this.presentarModulo = this.presentarModulo.bind(this)
		this.cargarIconos = this.cargarIconos.bind(this)
		this.cargarIdioma = this.cargarIdioma.bind(this)
		this.cargarMenu = this.cargarMenu.bind(this)
		this.infoApp = this.infoApp.bind(this)

		this.main = document.getElementsByTagName("main")[0]
		this.contenido = this.main.querySelector("#contenido")
		this.contenido_transicion = this.contenido.querySelector("#contenido-transicion")
		this.contenido_modulo_no_existe = new PantallaSinContenido()

		this.contenido.appendChild(this.contenido_modulo_no_existe)

		for(const nodo of document.querySelectorAll('[app_info]')){
			nodo.onclick = this.infoApp
		}

		this.pantalla_carga = new PantallaCarga()
		this.main.appendChild(this.pantalla_carga)
		this.pantalla_carga.mensaje = this._("Cargando")
		this.pantalla_carga.porcentaje_carga = 0

		this.ui_msj = new MensajeUI()
		this.main.appendChild(this.ui_msj)

		this.caja_menu = document.getElementById("caja-menu")
		this.menu = new MenuUI()
		this.caja_menu.appendChild(this.menu)

		this.btn_menu_mobile = document.getElementById("btn-menu-mobile")
		if (this.btn_menu_mobile) {
			this.btn_menu_mobile.onclick = () => {
				this.btn_menu_mobile.classList.toggle("desplegado")
				this.caja_menu.classList.toggle("abierto")
			}
		}

		this.app_configuracion = document.getElementsByTagName('app-configuracion')[0]
		this.btn_configuracion = document.getElementById('btn-menu-configuracion')
		if(this.btn_configuracion && this.app_configuracion){
			this.btn_configuracion.onclick = () => {
				this.app_configuracion.abrir()
			}
		}

		this.conector = new Conector({ ruta_base: '', app_ref: this })

		window.addEventListener("hashchange", this.navegarHash)
		window.addEventListener("beforeunload", this.comprobarCierre)

		this.estado_carga = {
			configuracion: false,
			idioma: false,
			icono: false,
			menu: false,
		}
		//setTimeout(this.cargar, 10)

		App._instancia = this

		this.pantalla_carga.mensaje = this._("Cargando configuración") + "..."
		this.pantalla_carga.porcentaje_carga = 10

		this.app_configuracion.addEventListener('AppConfiguracionCargada', this.cargar)
		this.app_configuracion.addEventListener('AppConfiguracionErrorCarga', (e) => {
			this.mensaje = this._('Error al cargar la configuración.')
			this.pantalla_carga.mensaje = this._('Error al cargar la configuración.')
		})
		this.app_configuracion.cargar()
	}

	cargar() {

		this.estado_carga.configuracion = true

		this.configuracion = this.app_configuracion.configuracion

		for(const app_nombre of this.main.querySelectorAll('[app_nombre]')){
			app_nombre.textContent = this.configuracion.app.nombre
		}
		for(const app_version of this.main.querySelectorAll('[app_version]')){
			app_version.textContent = this.configuracion.app.version
		}

		this.contenido_modulo_no_existe.idioma = this.configuracion.ui.idioma

		this.pantalla_carga.titulo = this.configuracion.app.nombre
		this.pantalla_carga.logo = this.configuracion.app.logos.mediano
		this.pantalla_carga.porcentaje_carga = 12

		for(const app_logo of this.main.querySelectorAll('[app_logo_chico]')){
			app_logo.onload = (e) => {
				e.target.style.display = 'block'
			}
			app_logo.src = this.configuracion.app.logos.chico
		}

		for(const app_logo of this.main.querySelectorAll('[app_logo_mediano]')){
			app_logo.onload = (e) => {
				e.target.style.display = 'block'
			}
			app_logo.src = this.configuracion.app.logos.mediano
		}

		for(const app_logo of this.main.querySelectorAll('[app_logo_grande]')){
			app_logo.onload = (e) => {
				e.target.style.display = 'block'
			}
			app_logo.src = this.configuracion.app.logos.grande
		}

		this.cargarIconos()
	}
	comprobarCarga() {
		for (const estado in this.estado_carga) {
			if (!this.estado_carga[estado]) return
		}

		this.navegarHash()
		this.pantalla_carga.mensaje = this._("Carga completada.")
		this.pantalla_carga.porcentaje_carga = 100
		this.pantalla_carga.ocultar()
	}

	navegarHash(e) {
		let hash = window.location.hash.replace("#", "")

		if (!hash) hash = "inicio"

		if (this.modulo_id != hash) {

			if (!this.comprobarCierre()) {
				window.location.hash = this.modulo_id
				return
			}

			this.modulo_id = hash

			this.btn_menu_mobile.classList.remove("desplegado")
			this.caja_menu.classList.remove("abierto")

			if (this.modulos_map[this.modulo_id]) this.presentarModulo(this.modulo_id)
			else this.cargarModulo(this.modulo_id)
		}
	}

	comprobarCierre(e) {
		if (this.modulo_actual && this.modulo_actual.hayCambios()) {
			if (e) {
				e.preventDefault()
				return false
			}
			else return confirm(this._('Hay cambios pendientes. ¿Seguro que desea continuar?'))
		}
		return true
	}

	descargarModuloActual() {
		if (!this.modulo_actual) return

		if (this.modulo_actual.descargar) {
			this.modulo_actual.descargar()
		}
		this.modulo_actual.remove()
		this.modulo_actual = null
	}

	cargarModulo(modulo_id) {
		if (!/^[a-z0-9-]+$/i.test(modulo_id)) {
			this.descargarModuloActual()
			this.contenido_modulo_no_existe.mostrar()
			Util.ocultar(this.contenido_transicion)
			return
		}

		Util.mostrar(this.contenido_transicion, "flex")
		this.contenido_modulo_no_existe.ocultar()

		import('../' + this.configuracion.ruta.modulo + "/" + modulo_id + "/js/" + modulo_id + ".js")
			.then((res) => {
				this.modulos_map[modulo_id] = new res.default()
				this.presentarModulo(modulo_id)
			})
			.catch((er) => {
				console.error(er)
				this.descargarModuloActual()
				this.contenido_modulo_no_existe.mostrar()
			})
			.finally(() => {
				Util.ocultar(this.contenido_transicion)
			})
	}

	presentarModulo(modulo_id) {

		this.descargarModuloActual()

		Util.mostrar(this.contenido_transicion, "flex")
		this.contenido_modulo_no_existe.ocultar()

		if (this.modulos_map[modulo_id]) {
			this.modulo_actual = this.modulos_map[modulo_id]
			this.contenido.appendChild(this.modulo_actual)
			const opciones = {
				conector: this.conector,
				app_ref: this
			}
			this.modulo_actual.cargar(this.configuracion, opciones)

			document.title = this.modulo_actual.moduloNombre() + ' - ' + this.configuracion.app.nombre

			Util.ocultar(this.contenido_transicion)

			this.caja_menu.classList.remove("abierto")
			this.mensaje = ''
		} else {
			this.mensaje = this._("No existe el recurso.")
			this.contenido_modulo_no_existe.mostrar()
		}
	}

	cargarIconos() {

		this.pantalla_carga.mensaje = this._("Cargando Iconos") + "..."
		this.pantalla_carga.porcentaje_carga = 40

		fetch(this.configuracion.ruta.icono)
			.then(res => res.json())
			.then((res) => {
				if (res.ui) {
					window.ui_iconos = res
					this.icono = res
					this.estado_carga.icono = true

					this.cargarIdioma(this.configuracion.ui.idioma)
				} else {
					this.mensaje = this._('No se puede cargar:') + " Iconos."
				}
			})
			.catch((er) => {
				console.error(er)
				this.mensaje = this._('No se puede cargar:') + " Iconos."
			})
	}

	cargarIdioma(idioma) {

		this.pantalla_carga.mensaje = this._("Cargando idioma") + "..."
		this.pantalla_carga.porcentaje_carga = 50

		import('../' + this.configuracion.ruta.localizacion + "/textos/" + idioma + ".js")
			.then((res) => {
				if (res.ui_idioma) {
					window.ui_idioma = res.ui_idioma
					this.estado_carga.idioma = true

					this.cargarMenu(idioma)
				} else {
					this.mensaje = this._('No se puede cargar:') + " Idioma."
				}
			})
			.catch((er) => {
				console.error(er)
				this.mensaje = this._('No se puede cargar:') + " Idioma."
			})
	}

	cargarMenu(idioma) {

		this.pantalla_carga.mensaje = this._("Cargando menu") + "..."
		this.pantalla_carga.porcentaje_carga = 70

		this.getFetch(this.configuracion.ruta.menu + "/" + idioma + ".json")
			.then(res => res.json())
			.then((json) => {

				if(this.menu.cargarJson(json, this.icono.menu)) {
					this.estado_carga.menu = true
					this.comprobarCarga()
				}
				else this.mensaje = this._('No se puede cargar:') + " Menu."

			})
			.catch((er) => {
				console.error(er)
				this.mensaje = this._('No se puede cargar:') + " Menu."
			})
	}

	infoApp(){
		const esc = Util.escaparHTML
		const app = this.configuracion.app
		new PopUp({
			id: 'ui-popop-defecto',
			modo: 'info',
			titulo: '<h1>' + esc(app.nombre) + '</h1>',
			html: '<div><center>' +
			'<img class="logo-mediano" src="' + esc(app.logos.mediano) + '" alt="Logo"/><br /><br />' +
			'<p><b>' + esc(app.nombre) + '</b></p>' +
			'<p>' + esc(this._('Versión')) + ': ' + esc(app.version) + '</p>' +
			'<p><b>' + esc(this._('Autor')) + ': ' + esc(app.autor) + '</b></p>' +
			'<p>' + esc(this._('Licencia')) + ': ' + esc(app.licencia) + '</p>' +
			(app.contacto ? '<p>' + esc(this._('Contacto')) + ': ' + esc(app.contacto) + '</p>' : '') +
			'</center></div>'
		})
	}

	get mensaje() {
		return this.ui_msj.mensaje
	}

	set mensaje(m) {
		if (this.ui_msj) this.ui_msj.mensaje = m
	}

	_(t) {
		return window.ui_idioma && window.ui_idioma[t] ? window.ui_idioma[t] : t
	}
	_iconos(t) {
		return window.ui_iconos && window.ui_iconos[t] ? window.ui_iconos[t] : null
	}

	async getFetch(ruta) {
		return this.conector.get(ruta)
	}

	async postFetch(ruta, datos) {
		return this.conector.post(ruta, datos)
	}
}
