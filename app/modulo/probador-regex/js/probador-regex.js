import { Modulo } from "../../Modulo.js";

export default class ProbadorRegexModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "probador-regex";
		this._mod_nombre = this._("Probador de Regex");
		this.tomaUI = this.tomaUI.bind(this);
		this.evaluar = this.evaluar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elPatron = this.querySelector('[modulo-elemento="patron"]');
		this.elBanderas = this.querySelector('[modulo-elemento="banderas"]');
		this.elEntrada = this.querySelector('[modulo-elemento="entrada"]');
		this.elReemplazo = this.querySelector('[modulo-elemento="reemplazo"]');
		this.elEstado = this.querySelector('[modulo-elemento="estado"]');
		this.elResaltado = this.querySelector('[modulo-elemento="resaltado"]');
		this.elCoincidencias = this.querySelector('[modulo-elemento="coincidencias"]');
		this.elSalidaReemplazo = this.querySelector('[modulo-elemento="salida-reemplazo"]');

		this.elPatron.addEventListener("input", this.evaluar);
		this.elBanderas.addEventListener("input", this.evaluar);
		this.elReemplazo.addEventListener("input", this.evaluar);
		this.elEntrada.addEventListener("AreaTextoCambio", this.evaluar);

		this.elPatron.value = "([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})";
		this.elBanderas.value = "g";
		this.elEntrada.texto = "Contactos:\nana@ejemplo.com\nadmin@sitio.org\ninvalido@";
		this.evaluar();
	}

	evaluar() {
		const patron = this.elPatron.value;
		const banderas = this.elBanderas.value.replace(/[^gimsuyd]/g, "");
		const texto = this.elEntrada.texto || "";

		if (!patron) {
			this.elEstado.textContent = "";
			this.elResaltado.textContent = texto;
			this.elCoincidencias.innerHTML = "";
			this.elSalidaReemplazo.texto = texto;
			return;
		}

		let regex;
		try {
			regex = new RegExp(patron, banderas);
		} catch (e) {
			this.elEstado.innerHTML = `<span style="color:#dc2626;font-weight:600;">${this.util.escaparHTML(e.message)}</span>`;
			this.elResaltado.textContent = texto;
			this.elCoincidencias.innerHTML = "";
			return;
		}

		const matches = [];
		if (banderas.includes("g")) {
			let m;
			let guard = 0;
			while ((m = regex.exec(texto)) !== null && guard < 1000) {
				matches.push({ index: m.index, text: m[0], grupos: m.slice(1) });
				if (m[0].length === 0) regex.lastIndex++;
				guard++;
			}
		} else {
			const m = regex.exec(texto);
			if (m) matches.push({ index: m.index, text: m[0], grupos: m.slice(1) });
		}

		this.elEstado.innerHTML = `<span style="color:var(--acento);font-weight:600;">${matches.length} ${this.util.escaparHTML(this._("coincidencias"))}</span>`;

		let html = "";
		let cursor = 0;
		for (const m of matches) {
			html += this.util.escaparHTML(texto.slice(cursor, m.index));
			html += `<mark>${this.util.escaparHTML(m.text)}</mark>`;
			cursor = m.index + m.text.length;
		}
		html += this.util.escaparHTML(texto.slice(cursor));
		this.elResaltado.innerHTML = html;

		this.elCoincidencias.innerHTML = matches.length
			? matches
					.slice(0, 100)
					.map((m, idx) => {
						const grupos = m.grupos.length
							? " | " + m.grupos.map((g, gi) => `$${gi + 1}: ${this.util.escaparHTML(g ?? "")}`).join(", ")
							: "";
						return `<div style="padding:0.35em 0.6em;border-bottom:1px solid var(--br-sutil);font-family:var(--fuente-mono);font-size:0.9em;"><b>#${idx + 1}</b> [@${m.index}] <code>${this.util.escaparHTML(m.text)}</code>${grupos}</div>`;
					})
					.join("")
			: `<div style="opacity:0.7;">${this.util.escaparHTML(this._("Sin coincidencias."))}</div>`;

		const rep = this.elReemplazo.value;
		if (rep) {
			try {
				this.elSalidaReemplazo.texto = texto.replace(new RegExp(patron, banderas), rep);
			} catch {
				this.elSalidaReemplazo.texto = "";
			}
		} else {
			this.elSalidaReemplazo.texto = "";
		}
	}
}

customElements.define("probador-regex", ProbadorRegexModulo);
