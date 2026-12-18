import { Modulo } from "../../Modulo.js"


export default class URLParseador extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'url-parseador'
		this._mod_nombre = this._("URL Parseador")

		this.cargar = this.cargar.bind(this)
		this.descargar = this.descargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)
		this.procesar = this.procesar.bind(this)
		this.limpiarEntrada = this.limpiarEntrada.bind(this)

		this._cargado = false
	}

	connectedCallback() {
		super.connectedCallback()
	}

	disconnectedCallback() { }

	cargar(app_config, opciones) {
		if (this._cargado) return

		super.cargar(app_config, opciones)

		this.cargarIndexDefecto()

		this.addEventListener('ModuloCargado', this.tomaUI)
	}
	descargar() { }

	tomaUI(){
		this.url_entrada = this.querySelector('[modulo-elemento="url-entrada"]')
		this.btn_url_pegar = this.querySelector('[modulo-elemento="btn-url-pegar"]')
		this.btn_url_copiar = this.querySelector('[modulo-elemento="btn-url-copiar"]')
		this.btn_url_limpiar = this.querySelector('[modulo-elemento="btn-url-limpiar"]')

		this.url_protocolo = this.querySelector('[modulo-elemento="url-protocolo"]')
		this.url_usuario = this.querySelector('[modulo-elemento="url-usuario"]')
		this.url_clave = this.querySelector('[modulo-elemento="url-clave"]')
		this.url_host = this.querySelector('[modulo-elemento="url-host"]')
		this.url_puerto = this.querySelector('[modulo-elemento="url-puerto"]')
		this.url_ruta = this.querySelector('[modulo-elemento="url-ruta"]')
		this.url_parametros = this.querySelector('[modulo-elemento="url-parametros"]')
		this.url_parametros_desplegados = this.querySelector('[modulo-elemento="url-parametros-desplegados"]')

		this.btn_url_pegar.onclick = () => { this.pegarDelPortapapeles(this.url_entrada) }
		this.btn_url_copiar.onclick = () => { this.copiarAlPortapapeles(this.url_entrada) }
		this.btn_url_limpiar.onclick = this.limpiarEntrada

		this.url_entrada.addEventListener('change', this.procesar)
		this.url_entrada.addEventListener('input', this.procesar)
	}

	_limpiarSalida(){
		this.url_protocolo.textContent = ''
		this.url_usuario.textContent = ''
		this.url_clave.textContent = ''
		this.url_host.textContent = ''
		this.url_puerto.textContent = ''
		this.url_ruta.textContent = ''
		this.url_parametros.textContent = ''
		this.url_parametros_desplegados.innerHTML = ''
	}

	procesar(){

		const entrada = this.url_entrada.value.trim()

		if(!entrada){
			this._limpiarSalida()
			this.mensaje = ''
			return
		}

		try{
			this._url = new URL(entrada)
		}
		catch(er){
			this._limpiarSalida()
			this.mensaje = this._('La URL no es válida.')
			return
		}

		this.mensaje = ''
		this.url_protocolo.textContent = this._url.protocol
		this.url_usuario.textContent = this._url.username
		this.url_clave.textContent = this._url.password
		this.url_host.textContent = this._url.hostname
		this.url_puerto.textContent = this._url.port
		this.url_ruta.textContent = this._url.pathname
		this.url_parametros.textContent = this._url.search

		let iter = 0;
		const listado = this.crear('div', {class: 'listado-v'})

		const fila = this.crear('div', {class: 'grilla-c3 pd-1'}, [
			this.crear('div', {}, this._('Nombre del Parámetro')),
			this.crear('div', {}, this._('Valor del Parámetro'))
		])

		listado.appendChild(fila)

		this.url_parametros_desplegados.innerHTML = ''
		this._url.searchParams.forEach((valor, nombre) => {
			let clase = iter++ % 2 == 0 ? 'par' : 'impar';
			const fila = this.crear('div', {class: 'grilla-c3 pd-1 ' + clase}, [
				this.crear('div', {}, nombre),
				this.crear('div', {}, valor)
			])

			listado.appendChild(fila)
		})

		if(iter > 0) this.url_parametros_desplegados.appendChild(listado)

	}

	limpiarEntrada() {
		this.url_entrada.value = ''
		this._limpiarSalida()
		this.mensaje = ''
	}

}

customElements.define("ui-url-parseador-modulo", URLParseador)
