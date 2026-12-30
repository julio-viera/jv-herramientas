import { Modulo } from "../../Modulo.js";

function parseBigIntBase(str, base) {
	const limpio = str.trim().replace(/[\s_]/g, "");
	if (!limpio) return null;
	const neg = limpio.startsWith("-");
	const body = neg ? limpio.slice(1) : limpio;
	if (!body) return null;

	let acc = 0n;
	const b = BigInt(base);
	const digits = "0123456789abcdef";
	for (const ch of body.toLowerCase()) {
		const idx = digits.indexOf(ch);
		if (idx === -1 || idx >= base) throw new Error(`Dígito inválido '${ch}' para base ${base}`);
		acc = acc * b + BigInt(idx);
	}
	return neg ? -acc : acc;
}

export default class ConversorBasesModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "conversor-bases";
		this._mod_nombre = this._("Conversor de Bases Numéricas");
		this.tomaUI = this.tomaUI.bind(this);
		this._bloqueo = false;
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.campos = {
			2: this.querySelector('[modulo-elemento="bin"]'),
			8: this.querySelector('[modulo-elemento="oct"]'),
			10: this.querySelector('[modulo-elemento="dec"]'),
			16: this.querySelector('[modulo-elemento="hex"]')
		};
		this.elError = this.querySelector('[modulo-elemento="error"]');

		for (const baseStr of Object.keys(this.campos)) {
			const base = parseInt(baseStr, 10);
			this.campos[base].addEventListener("input", () => this.actualizar(base));
		}

		this.campos[10].value = "255";
		this.actualizar(10);
	}

	actualizar(origenBase) {
		if (this._bloqueo) return;
		this._bloqueo = true;
		this.elError.textContent = "";

		const valStr = this.campos[origenBase].value;
		if (!valStr.trim()) {
			for (const b of [2, 8, 10, 16]) {
				if (b !== origenBase) this.campos[b].value = "";
			}
			this._bloqueo = false;
			return;
		}

		try {
			const n = parseBigIntBase(valStr, origenBase);
			for (const b of [2, 8, 10, 16]) {
				if (b === origenBase) continue;
				const formatted = n.toString(b);
				this.campos[b].value = b === 16 ? formatted.toUpperCase() : formatted;
			}
		} catch (e) {
			this.elError.textContent = e.message;
		}
		this._bloqueo = false;
	}
}

customElements.define("conversor-bases", ConversorBasesModulo);
