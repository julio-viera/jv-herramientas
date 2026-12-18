import { Modulo } from "../../Modulo.js"
import "../../../componente/diagnostico_json/js/DiagnosticoJson.js"


export default class JsonParseoModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'json-parseo'
		this._mod_nombre = this._("Parseo JSON")

		this.cargar = this.cargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)
		this.procesar = this.procesar.bind(this)
		this.descargar = this.descargar.bind(this)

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

	tomaUI(){
		this.entrada = this.querySelector('[modulo-elemento="entrada"]');
		this.btn_ejemplo_error = this.querySelector('[modulo-elemento="btn-ejemplo-error"]');
		this.btn_formatear = this.querySelector('[modulo-elemento="btn-formatear"]');
		this.diagnostico = this.querySelector('[modulo-elemento="diagnostico"]');

		this.salida_indentacion = this.querySelector('[modulo-elemento="salida-indentacion"]');
		this.salida_indentacion_cantidad = this.querySelector('[modulo-elemento="salida-indentacion-cantidad"]');
		this.salida_indentacion_tabuladores = this.querySelector('[modulo-elemento="salida-indentacion-tabuladores"]');

		this.salida = this.querySelector('[modulo-elemento="salida"]');

		this.entrada.addEventListener('AreaTextoCambio', this.procesar);
		this.salida_indentacion.onchange = this.procesar;
		this.salida_indentacion_tabuladores.onchange = this.procesar;

		if (this.btn_ejemplo_error) {
			this.btn_ejemplo_error.onclick = () => {
				this.entrada.texto = `{
  "proyecto": "inventario",
  "version": 3,
  "activo": true,
  "etiquetas": ["a", "b", "c",],
  "responsable": {
    "nombre": "Ana",
    "email": "ana@example.com"
  }
}`;
			};
		}

		if (this.btn_formatear) {
			this.btn_formatear.onclick = () => {
				const res = this.diagnostico.evaluar(this.entrada.texto);
				if (res.valido) {
					this.entrada.texto = JSON.stringify(res.value, null, this.obtenerIndentacion());
				}
			};
		}
	}

	obtenerIndentacion(){
		this.salida_indentacion_cantidad.textContent = parseInt(this.salida_indentacion.value, 10);
		if (this.salida_indentacion_tabuladores.checked) return "\t";
		return parseInt(this.salida_indentacion.value, 10);
	}

	procesar(){
		const indentacion = this.obtenerIndentacion();
		this.mensaje = '';

		const texto = this.entrada.texto;
		if (!texto.trim()) {
			if (this.diagnostico) this.diagnostico.evaluar('');
			this.salida.texto = '';
			return;
		}

		const res = this.diagnostico.evaluar(texto);
		if (!res.valido) {
			const loc = res.error && res.error.line ? ` (${this._('línea')} ${res.error.line}, ${this._('columna')} ${res.error.col})` : '';
			this.mensaje = this._('El JSON no es válido.') + loc;
			this.salida.texto = '';
			return;
		}

		this.salida.texto = JSON.stringify(res.value, null, indentacion);
	}

	descargar() { }


}

customElements.define("ui-json-parseo", JsonParseoModulo)
