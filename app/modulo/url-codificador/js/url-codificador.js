import { Modulo } from "../../Modulo.js";

export default class UrlCodificadorModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "url-codificador";
		this._mod_nombre = this._("Codificador / Decodificador URL");
		this.tomaUI = this.tomaUI.bind(this);
		this.procesar = this.procesar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elEntrada = this.querySelector('[modulo-elemento="entrada"]');
		this.elSalida = this.querySelector('[modulo-elemento="salida"]');
		this.elAccion = this.querySelector('[modulo-elemento="accion"]');
		this.elModo = this.querySelector('[modulo-elemento="modo"]');
		this.elMas = this.querySelector('[modulo-elemento="espacio-mas"]');

		this.elEntrada.addEventListener("AreaTextoCambio", this.procesar);
		this.elAccion.onchange = this.procesar;
		this.elModo.onchange = this.procesar;
		this.elMas.onchange = this.procesar;

		this.elEntrada.texto = "https://ejemplo.com/buscar?q=hola mundo&tipo=café";
		this.procesar();
	}

	procesar() {
		this.mensaje = "";
		const txt = this.elEntrada.texto || "";
		if (!txt) {
			this.elSalida.texto = "";
			return;
		}
		const accion = this.elAccion.value;
		const modo = this.elModo.value;
		const mas = this.elMas.checked;

		try {
			if (accion === "codificar") {
				let res = modo === "uri" ? encodeURI(txt) : encodeURIComponent(txt);
				if (mas) res = res.replace(/%20/g, "+");
				this.elSalida.texto = res;
			} else {
				const entrada = mas ? txt.replace(/\+/g, " ") : txt;
				this.elSalida.texto = modo === "uri" ? decodeURI(entrada) : decodeURIComponent(entrada);
			}
		} catch (e) {
			this.mensaje = this._("Secuencia URL inválida para decodificar.");
			this.elSalida.texto = "";
		}
	}
}

customElements.define("url-codificador", UrlCodificadorModulo);
