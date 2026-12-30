import { Modulo } from "../../Modulo.js";

function dividirPalabras(linea) {
	return linea
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
		.replace(/[_\-./]+/g, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
}

function convertirLinea(linea, modo) {
	if (!linea.trim()) return "";
	switch (modo) {
		case "upper":
			return linea.toUpperCase();
		case "lower":
			return linea.toLowerCase();
		case "sentence":
			return linea.toLowerCase().replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (c) => c.toUpperCase());
		case "title":
			return linea.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
		case "invert":
			return Array.from(linea, (ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join("");
		case "camel": {
			const p = dividirPalabras(linea);
			return p.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join("");
		}
		case "pascal": {
			const p = dividirPalabras(linea);
			return p.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("");
		}
		case "snake":
			return dividirPalabras(linea).map((w) => w.toLowerCase()).join("_");
		case "screaming":
			return dividirPalabras(linea).map((w) => w.toUpperCase()).join("_");
		case "kebab":
			return dividirPalabras(linea).map((w) => w.toLowerCase()).join("-");
		case "dot":
			return dividirPalabras(linea).map((w) => w.toLowerCase()).join(".");
		default:
			return linea;
	}
}

export default class TransformadorCaseModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "transformador-case";
		this._mod_nombre = this._("Transformador de Formato (Case)");
		this.tomaUI = this.tomaUI.bind(this);
		this.aplicar = this.aplicar.bind(this);
		this._modoActual = "camel";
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
		this.elPorLinea = this.querySelector('[modulo-elemento="por-linea"]');
		this.botones = this.querySelectorAll("[data-modo]");

		this.botones.forEach((btn) => {
			btn.onclick = () => {
				this._modoActual = btn.dataset.modo;
				this.aplicar();
			};
		});

		this.elEntrada.addEventListener("AreaTextoCambio", this.aplicar);
		this.elPorLinea.onchange = this.aplicar;

		this.elEntrada.texto = "mi variable de ejemplo\nOTRO_IDENTIFICADOR_AQUI\nfooBarBaz";
		this.aplicar();
	}

	aplicar() {
		const txt = this.elEntrada.texto || "";
		if (this.elPorLinea.checked) {
			this.elSalida.texto = txt
				.replace(/\r\n/g, "\n")
				.split("\n")
				.map((l) => convertirLinea(l, this._modoActual))
				.join("\n");
		} else {
			this.elSalida.texto = convertirLinea(txt, this._modoActual);
		}
	}
}

customElements.define("transformador-case", TransformadorCaseModulo);
