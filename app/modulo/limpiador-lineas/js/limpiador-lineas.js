import { Modulo } from "../../Modulo.js";

export default class LimpiadorLineasModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "limpiador-lineas";
		this._mod_nombre = this._("Limpiador y Ordenador de Líneas");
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
		this.elTrim = this.querySelector('[modulo-elemento="trim"]');
		this.elSinVacias = this.querySelector('[modulo-elemento="sin-vacias"]');
		this.elSinDup = this.querySelector('[modulo-elemento="sin-duplicados"]');
		this.elDupMay = this.querySelector('[modulo-elemento="dup-sensible"]');
		this.elOrden = this.querySelector('[modulo-elemento="orden"]');
		this.elNumerar = this.querySelector('[modulo-elemento="numerar"]');
		this.elPrefijo = this.querySelector('[modulo-elemento="prefijo"]');
		this.elSufijo = this.querySelector('[modulo-elemento="sufijo"]');
		this.elStats = this.querySelector('[modulo-elemento="stats"]');
		this.elBtn = this.querySelector('[modulo-elemento="btn-procesar"]');

		this.elEntrada.addEventListener("AreaTextoCambio", this.procesar);
		this.elBtn.onclick = this.procesar;
		[this.elTrim, this.elSinVacias, this.elSinDup, this.elDupMay, this.elOrden, this.elNumerar, this.elPrefijo, this.elSufijo].forEach((el) => {
			el.addEventListener("change", this.procesar);
			el.addEventListener("input", this.procesar);
		});

		this.elEntrada.texto = "banana\nmanzana\n  pera  \n\nbanana\nkiwi\nManzana";
		this.procesar();
	}

	procesar() {
		const raw = (this.elEntrada.texto || "").replace(/\r\n/g, "\n");
		let lineas = raw === "" ? [] : raw.split("\n");
		const totalEntrada = lineas.length;

		if (this.elTrim.checked) lineas = lineas.map((l) => l.trim());
		if (this.elSinVacias.checked) lineas = lineas.filter((l) => l.trim() !== "");

		if (this.elSinDup.checked) {
			const seen = new Set();
			const sensible = this.elDupMay.checked;
			lineas = lineas.filter((l) => {
				const k = sensible ? l : l.toLowerCase();
				if (seen.has(k)) return false;
				seen.add(k);
				return true;
			});
		}

		const orden = this.elOrden.value;
		if (orden === "az") lineas.sort((a, b) => a.localeCompare(b));
		else if (orden === "za") lineas.sort((a, b) => b.localeCompare(a));
		else if (orden === "len-asc") lineas.sort((a, b) => a.length - b.length);
		else if (orden === "len-desc") lineas.sort((a, b) => b.length - a.length);
		else if (orden === "num-asc") lineas.sort((a, b) => parseFloat(a) - parseFloat(b));
		else if (orden === "reverse") lineas.reverse();

		const pre = this.elPrefijo.value;
		const suf = this.elSufijo.value;
		const numerar = this.elNumerar.checked;

		lineas = lineas.map((l, idx) => `${numerar ? idx + 1 + ". " : ""}${pre}${l}${suf}`);

		this.elSalida.texto = lineas.join("\n");
		this.elStats.textContent = `${this._("Entrada")}: ${totalEntrada} → ${this._("Salida")}: ${lineas.length} ${this._("líneas")}`;
	}
}

customElements.define("limpiador-lineas", LimpiadorLineasModulo);
