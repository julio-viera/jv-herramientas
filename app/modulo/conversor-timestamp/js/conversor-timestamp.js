import { Modulo } from "../../Modulo.js";

function tiempoRelativo(ms) {
	const diffSec = Math.round((ms - Date.now()) / 1000);
	const abs = Math.abs(diffSec);
	const rtf = new Intl.RelativeTimeFormat(document.documentElement.lang || "es", { numeric: "auto" });
	if (abs < 60) return rtf.format(diffSec, "second");
	if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
	if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
	if (abs < 2592000) return rtf.format(Math.round(diffSec / 86400), "day");
	if (abs < 31536000) return rtf.format(Math.round(diffSec / 2592000), "month");
	return rtf.format(Math.round(diffSec / 31536000), "year");
}

export default class ConversorTimestampModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "conversor-timestamp";
		this._mod_nombre = this._("Conversor de Timestamp");
		this.tomaUI = this.tomaUI.bind(this);
		this.actualizarReloj = this.actualizarReloj.bind(this);
		this.desdeEpoch = this.desdeEpoch.bind(this);
		this.desdeFecha = this.desdeFecha.bind(this);
		this._intervalo = null;
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) {
			this.iniciarReloj();
			return;
		}
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	descargar() {
		if (this._intervalo) clearInterval(this._intervalo);
		this._intervalo = null;
	}

	disconnectedCallback() {
		this.descargar();
		super.disconnectedCallback();
	}

	iniciarReloj() {
		this.descargar();
		this.actualizarReloj();
		this._intervalo = setInterval(this.actualizarReloj, 1000);
	}

	actualizarReloj() {
		if (!this.elAhoraSeg) return;
		const now = Date.now();
		this.elAhoraSeg.textContent = Math.floor(now / 1000);
		this.elAhoraMs.textContent = now;
		this.elAhoraIso.textContent = new Date(now).toISOString();
	}

	tomaUI() {
		this.elAhoraSeg = this.querySelector('[modulo-elemento="ahora-seg"]');
		this.elAhoraMs = this.querySelector('[modulo-elemento="ahora-ms"]');
		this.elAhoraIso = this.querySelector('[modulo-elemento="ahora-iso"]');
		this.elEpoch = this.querySelector('[modulo-elemento="epoch"]');
		this.elUnidad = this.querySelector('[modulo-elemento="unidad"]');
		this.elResEpoch = this.querySelector('[modulo-elemento="res-epoch"]');
		this.elFecha = this.querySelector('[modulo-elemento="fecha"]');
		this.elResFecha = this.querySelector('[modulo-elemento="res-fecha"]');
		this.elBtnAhora = this.querySelector('[modulo-elemento="btn-ahora"]');

		this.elEpoch.addEventListener("input", this.desdeEpoch);
		this.elUnidad.onchange = this.desdeEpoch;
		this.elFecha.addEventListener("input", this.desdeFecha);
		this.elBtnAhora.onclick = () => {
			this.elEpoch.value = Math.floor(Date.now() / 1000);
			this.elUnidad.value = "s";
			this.desdeEpoch();
		};

		this.elEpoch.value = Math.floor(Date.now() / 1000);
		const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19);
		this.elFecha.value = local;
		this.desdeEpoch();
		this.desdeFecha();
		this.iniciarReloj();
	}

	desdeEpoch() {
		const raw = (this.elEpoch.value || "").trim();
		if (!raw || isNaN(Number(raw))) {
			this.elResEpoch.innerHTML = "";
			return;
		}
		let n = Number(raw);
		const unidad = this.elUnidad.value;
		const ms = unidad === "auto" ? (Math.abs(n) > 1e11 ? n : n * 1000) : unidad === "ms" ? n : n * 1000;
		const d = new Date(ms);
		if (isNaN(d.getTime())) {
			this.elResEpoch.innerHTML = `<span style="color:#dc2626;">${this.util.escaparHTML(this._("Timestamp inválido"))}</span>`;
			return;
		}
		this.elResEpoch.innerHTML = `
			<div><b>UTC / ISO:</b> <span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(d.toISOString())}</span></div>
			<div><b>Local:</b> <span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(d.toLocaleString())}</span></div>
			<div><b>Relativo:</b> ${this.util.escaparHTML(tiempoRelativo(ms))}</div>
		`;
	}

	desdeFecha() {
		const raw = this.elFecha.value;
		if (!raw) {
			this.elResFecha.innerHTML = "";
			return;
		}
		const d = new Date(raw);
		if (isNaN(d.getTime())) {
			this.elResFecha.innerHTML = "";
			return;
		}
		const ms = d.getTime();
		this.elResFecha.innerHTML = `
			<div><b>Segundos:</b> <span style="font-family:var(--fuente-mono);">${Math.floor(ms / 1000)}</span></div>
			<div><b>Milisegundos:</b> <span style="font-family:var(--fuente-mono);">${ms}</span></div>
			<div><b>UTC / ISO:</b> <span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(d.toISOString())}</span></div>
		`;
	}
}

customElements.define("conversor-timestamp", ConversorTimestampModulo);
