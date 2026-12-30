import { Modulo } from "../../Modulo.js";

const NAMED = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;"
};

function escaparEntidades(str, modo) {
	if (modo === "decimal") {
		return Array.from(str, (ch) => {
			const cp = ch.codePointAt(0);
			return cp > 127 || NAMED[ch] ? `&#${cp};` : ch;
		}).join("");
	}
	if (modo === "hex") {
		return Array.from(str, (ch) => {
			const cp = ch.codePointAt(0);
			return cp > 127 || NAMED[ch] ? `&#x${cp.toString(16)};` : ch;
		}).join("");
	}
	return str.replace(/[&<>"']/g, (ch) => NAMED[ch]);
}

function desescaparEntidades(str) {
	const ta = document.createElement("textarea");
	ta.innerHTML = str;
	return ta.value;
}

export default class EntidadesHtmlModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "entidades-html";
		this._mod_nombre = this._("Entidades HTML");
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

		this.elEntrada.addEventListener("AreaTextoCambio", this.procesar);
		this.elAccion.onchange = this.procesar;
		this.elModo.onchange = this.procesar;

		this.elEntrada.texto = '<a href="https://ejemplo.com?a=1&b=2">Café & "té"</a>';
		this.procesar();
	}

	procesar() {
		const txt = this.elEntrada.texto || "";
		if (!txt) {
			this.elSalida.texto = "";
			return;
		}
		if (this.elAccion.value === "escapar") {
			this.elSalida.texto = escaparEntidades(txt, this.elModo.value);
		} else {
			this.elSalida.texto = desescaparEntidades(txt);
		}
	}
}

customElements.define("entidades-html", EntidadesHtmlModulo);
