import { Modulo } from "../../Modulo.js"


export default class URLParametros extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'url-parametros'
		this._mod_nombre = this._("URL Parametros")

		this.cargar = this.cargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)
		this.codificarParametros = this.codificarParametros.bind(this)
		this.decodificarParametros = this.decodificarParametros.bind(this)
		this.descargar = this.descargar.bind(this)
		this.limpiarEncoEntrada = this.limpiarEncoEntrada.bind(this)
		this.limpiarDecoEntrada = this.limpiarDecoEntrada.bind(this)
		this.copiarTodaDecoSalida = this.copiarTodaDecoSalida.bind(this)

		this._cargado = false
		this.params_decodificados = []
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

		this.encode_entrada = this.querySelector('[modulo-elemento="param-encode-entrada"]')
		this.btn_encode_pegar = this.querySelector('[modulo-elemento="btn-param-encode-pegar"]')
		this.btn_encode_copiar = this.querySelector('[modulo-elemento="btn-param-encode-copiar"]')
		this.btn_encode_limpiar = this.querySelector('[modulo-elemento="btn-param-encode-limpiar"]')

		this.btn_encode_salida_copiar = this.querySelector('[modulo-elemento="btn-param-encode-salida-copiar"]')
		this.encode_salida = this.querySelector('[modulo-elemento="param-encode-salida"]')


		this.decode_entrada = this.querySelector('[modulo-elemento="param-decode-entrada"]')
		this.btn_decode_pegar = this.querySelector('[modulo-elemento="btn-param-decode-pegar"]')
		this.btn_decode_copiar = this.querySelector('[modulo-elemento="btn-param-decode-copiar"]')
		this.btn_decode_limpiar = this.querySelector('[modulo-elemento="btn-param-decode-limpiar"]')

		this.btn_decode_salida_copiar = this.querySelector('[modulo-elemento="btn-param-decode-salida-copiar"]')
		this.decode_salida = this.querySelector('[modulo-elemento="param-decode-salida"]')

		this.btn_encode_pegar.onclick = () => { this.pegarDelPortapapeles(this.encode_entrada) }
		this.btn_encode_copiar.onclick = () => { this.copiarAlPortapapeles(this.encode_entrada) }
		this.btn_encode_limpiar.onclick = this.limpiarEncoEntrada
		this.btn_encode_salida_copiar.onclick = () => { this.copiarAlPortapapeles(this.encode_salida) }

		this.encode_entrada.addEventListener('change', this.codificarParametros)
		this.encode_entrada.addEventListener('input', this.codificarParametros)

		this.btn_decode_pegar.onclick = () => { this.pegarDelPortapapeles(this.decode_entrada) }
		this.btn_decode_copiar.onclick = () => { this.copiarAlPortapapeles(this.decode_entrada) }
		this.btn_decode_limpiar.onclick = this.limpiarDecoEntrada
		this.btn_decode_salida_copiar.onclick = this.copiarTodaDecoSalida

		this.decode_entrada.addEventListener('change', this.decodificarParametros)
		this.decode_entrada.addEventListener('input', this.decodificarParametros)
	}

	codificarParametros(){
		const params = this.encode_entrada.value.trim()

		if(!params){
			this.encode_salida.value = ''
			return
		}

		this.encode_salida.value = encodeURIComponent(params)
	}

	_decodificarComponenteSeguro(cadena){
		try {
			return decodeURIComponent(cadena.replace(/\+/g, ' '))
		} catch (er) {
			return cadena
		}
	}

	decodificarParametros(){
		const entrada = this.decode_entrada.value.trim()

		if(!entrada){
			this.decode_salida.innerHTML = ''
			this.params_decodificados = []
			return
		}

		this.params_decodificados = [];

		const qIdx = entrada.indexOf('?');
		const parametros = qIdx >= 0 ? entrada.slice(qIdx + 1) : entrada;

		const partes = parametros.split('&').filter(p => p !== '');
		const filas = [];
		let filas_c = 0;
		for(const p of partes){
			filas_c++;
			const eqIdx = p.indexOf('=');
			const rawNombre = eqIdx >= 0 ? p.slice(0, eqIdx) : p;
			const rawValor = eqIdx >= 0 ? p.slice(eqIdx + 1) : '';
			const nombre = this._decodificarComponenteSeguro(rawNombre);
			const valor = this._decodificarComponenteSeguro(rawValor);

			const fila = document.createElement('tr');
			fila.setAttribute('class', 'pd-1' + (filas_c % 2 == 0 ? ' par' : ' impar'));
			fila.setAttribute('url_param_deco', filas_c);
			const td_nombre = document.createElement('td');
			td_nombre.textContent = nombre;
			td_nombre.id = 'url-deco-param-nombre-' + filas_c;

			const td_valor = document.createElement('td');
			td_valor.textContent = valor;
			td_valor.id = 'url-deco-param-valor-' + filas_c;

			const td_btn = document.createElement('td');
			const cp_btn = document.createElement('button');
			cp_btn.type = 'button';
			cp_btn.textContent = this._('Copiar');
			cp_btn.setAttribute('class', 'btn');
			cp_btn.onclick = () => {
				this.copiarAlPortapapeles(valor);
			}

			td_btn.appendChild(cp_btn);

			fila.append(td_nombre, td_valor, td_btn);
			this.params_decodificados.push({ nombre, valor });

			filas.push(fila);
		}

		const tabla = document.createElement('table');

		for(const f of filas){
			tabla.appendChild(f);
		}

		this.decode_salida.innerHTML = '';
		this.decode_salida.appendChild(tabla);
	}

	limpiarEncoEntrada() {
		this.encode_entrada.value = ''
		this.encode_salida.value = ''
		this.mensaje = ''
	}

	limpiarDecoEntrada() {
		this.decode_entrada.value = ''
		this.decode_salida.innerHTML = ''
		this.params_decodificados = []
		this.mensaje = ''
	}

	copiarTodaDecoSalida(){
		if (!this.params_decodificados || !this.params_decodificados.length) return;

		const val = this.params_decodificados
			.map(item => item.nombre + '=' + item.valor)
			.join("\n");

		if(!val) return
		this.copiarAlPortapapeles(val)
	}

}

customElements.define("ui-url-parametros-modulo", URLParametros)
