import { Modulo } from "../../Modulo.js";

export default class EstadisticasTextoModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "estadisticas-texto";
		this._mod_nombre = this._("Estadísticas de Texto");
		this.tomaUI = this.tomaUI.bind(this);
		this.calcular = this.calcular.bind(this);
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
		this.elMetricas = this.querySelector('[modulo-elemento="metricas"]');
		this.elTop = this.querySelector('[modulo-elemento="top-palabras"]');

		this.elEntrada.addEventListener("AreaTextoCambio", this.calcular);
		this.calcular();
	}

	calcular() {
		const texto = this.elEntrada.texto || "";
		const chars = texto.length;
		const charsSinEsp = texto.replace(/\s/g, "").length;
		const bytes = new TextEncoder().encode(texto).length;
		const lineas = texto === "" ? 0 : texto.replace(/\r\n/g, "\n").split("\n").length;
		const parrafos = texto.trim() ? texto.trim().split(/\n\s*\n/).length : 0;
		const palabrasArr = texto.match(/[\p{L}\p{N}_'-]+/gu) || [];
		const palabras = palabrasArr.length;
		const unicas = new Set(palabrasArr.map((w) => w.toLowerCase())).size;
		const minutos = palabras > 0 ? Math.max(1, Math.ceil(palabras / 200)) : 0;

		const items = [
			[this._("Caracteres"), chars],
			[this._("Sin espacios"), charsSinEsp],
			[this._("Palabras"), palabras],
			[this._("Palabras únicas"), unicas],
			[this._("Líneas"), lineas],
			[this._("Párrafos"), parrafos],
			[this._("Bytes UTF-8"), bytes],
			[this._("Lectura est."), `${minutos} min`]
		];

		this.elMetricas.innerHTML = items
			.map(
				([k, v]) => `
			<div style="padding:0.85em;border:1px solid var(--br-sutil);border-radius:var(--radio-sm);background:var(--bg-panel-2);text-align:center;">
				<div style="font-size:1.5em;font-weight:700;color:var(--acento);font-family:var(--fuente-mono);">${this.util.escaparHTML(v)}</div>
				<div style="font-size:0.85em;color:var(--fc-suave);">${this.util.escaparHTML(k)}</div>
			</div>`
			)
			.join("");

		const freq = new Map();
		for (const w of palabrasArr) {
			const k = w.toLowerCase();
			freq.set(k, (freq.get(k) || 0) + 1);
		}
		const top = Array.from(freq.entries())
			.sort((a, b) => b[1] - a[1])
			.slice(0, 20);

		this.elTop.innerHTML = top.length
			? top
					.map(([w, c]) => {
						const pct = ((c / palabras) * 100).toFixed(1);
						return `<div class="flex-h flex-h-cent-v" style="justify-content:space-between;padding:0.35em 0.6em;border-bottom:1px solid var(--br-sutil);">
							<span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(w)}</span>
							<span style="color:var(--fc-suave);">${c} (${pct}%)</span>
						</div>`;
					})
					.join("")
			: `<div style="opacity:0.7;">${this.util.escaparHTML(this._("Sin palabras para analizar."))}</div>`;
	}
}

customElements.define("estadisticas-texto", EstadisticasTextoModulo);
