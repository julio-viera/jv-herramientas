import { Modulo } from "../../Modulo.js"


export default class JwtModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'jwt'
		this._mod_nombre = this._("JWT")

		this.cargar = this.cargar.bind(this)
		this.descargar = this.descargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)
		this.decodificarJWT = this.decodificarJWT.bind(this)
		this.limpiar = this.limpiar.bind(this)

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
		this.entrada = this.querySelector('[modulo-elemento="entrada"]')
		this.btn_entrada_pegar = this.querySelector('[modulo-elemento="btn-entrada-pegar"]')
		this.btn_entrada_copiar = this.querySelector('[modulo-elemento="btn-entrada-copiar"]')
		this.btn_entrada_limpiar = this.querySelector('[modulo-elemento="btn-entrada-limpiar"]')

		this.salida_cabecera = this.querySelector('[modulo-elemento="salida-cabecera"]')
		this.btn_salida_cabecera_copiar = this.querySelector('[modulo-elemento="btn-salida-cabecera-copiar"]')
		this.btn_salida_cabecera_limpiar = this.querySelector('[modulo-elemento="btn-salida-cabecera-limpiar"]')

		this.salida_carga = this.querySelector('[modulo-elemento="salida-carga"]')
		this.btn_salida_carga_copiar = this.querySelector('[modulo-elemento="btn-salida-carga-copiar"]')
		this.btn_salida_carga_limpiar = this.querySelector('[modulo-elemento="btn-salida-carga-limpiar"]')

		this.salida_firma = this.querySelector('[modulo-elemento="salida-firma"]')
		this.btn_salida_firma_copiar = this.querySelector('[modulo-elemento="btn-salida-firma-copiar"]')
		this.btn_salida_firma_limpiar = this.querySelector('[modulo-elemento="btn-salida-firma-limpiar"]')

		this.btn_entrada_pegar.onclick = () => { this.pegarDelPortapapeles(this.entrada) }
		this.btn_entrada_copiar.onclick = () => { this.copiarAlPortapapeles(this.entrada) }
		this.btn_entrada_limpiar.onclick = () => {
			this.limpiar(this.entrada)
			this.salida_cabecera.value = ''
			this.salida_carga.value = ''
			this.salida_firma.value = ''
		}

		if (this.btn_salida_cabecera_copiar) this.btn_salida_cabecera_copiar.onclick = () => { this.copiarAlPortapapeles(this.salida_cabecera) }
		if (this.btn_salida_cabecera_limpiar) this.btn_salida_cabecera_limpiar.onclick = () => { this.limpiar(this.salida_cabecera) }
		if (this.btn_salida_carga_copiar) this.btn_salida_carga_copiar.onclick = () => { this.copiarAlPortapapeles(this.salida_carga) }
		if (this.btn_salida_carga_limpiar) this.btn_salida_carga_limpiar.onclick = () => { this.limpiar(this.salida_carga) }
		if (this.btn_salida_firma_copiar) this.btn_salida_firma_copiar.onclick = () => { this.copiarAlPortapapeles(this.salida_firma) }
		if (this.btn_salida_firma_limpiar) this.btn_salida_firma_limpiar.onclick = () => { this.limpiar(this.salida_firma) }

		this.entrada.addEventListener('change', this.decodificarJWT)
		this.entrada.addEventListener('input', this.decodificarJWT)
	}

	decodificarJWT(){
		const jwt = this.entrada.value.trim()

		if(!jwt){
			this.salida_cabecera.value = ''
			this.salida_carga.value = ''
			this.salida_firma.value = ''
			this.mensaje = ''
			return
		}

		const partes = jwt.split('.')

		if(partes.length != 3){
			this.mensaje = this._('El JWT no parece válido.')
			return
		}

		this.mensaje = ''

		try{
			const json = this.util.decodificarBase64UrlUTF8(partes[0])
			this.salida_cabecera.value = JSON.stringify(JSON.parse(json), null, 2)
		}
		catch(er){
			console.error(er)
			this.salida_cabecera.value = ''
			if(er.name == 'InvalidCharacterError') this.mensaje = this._('No es un base64 válido.')
			else this.mensaje = this._('El JWT no parece válido.')
		}

		try{
			const json = this.util.decodificarBase64UrlUTF8(partes[1])
			this.salida_carga.value = JSON.stringify(JSON.parse(json), null, 2)
		}
		catch(er){
			console.error(er)
			this.salida_carga.value = ''
			if(er.name == 'InvalidCharacterError') this.mensaje = this._('No es un base64 válido.')
			else this.mensaje = this._('El JWT no parece válido.')
		}

		this.salida_firma.value = partes[2]
	}

	limpiar(nodo) {
		nodo.value = ''
		this.mensaje = ''
	}

}

customElements.define("ui-jwt-modulo", JwtModulo)
