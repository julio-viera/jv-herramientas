import { Modulo } from "../../Modulo.js";

function bufferAHex(buffer) {
	return Array.from(new Uint8Array(buffer))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

function bufferABase64(buffer) {
	const bytes = new Uint8Array(buffer);
	let bin = "";
	for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
	return btoa(bin);
}

function comparacionTiempoConstante(a, b) {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export default class HmacModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "hmac";
		this._mod_nombre = this._("Firmador / Verificador HMAC");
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
		this.elClave = this.querySelector('[modulo-elemento="clave"]');
		this.elAlgoritmo = this.querySelector('[modulo-elemento="algoritmo"]');
		this.elFormato = this.querySelector('[modulo-elemento="formato"]');
		this.elSalida = this.querySelector('[modulo-elemento="salida"]');
		this.elVerificar = this.querySelector('[modulo-elemento="verificar"]');
		this.elVerificarRes = this.querySelector('[modulo-elemento="verificar-resultado"]');

		this.elEntrada.addEventListener("AreaTextoCambio", this.calcular);
		this.elClave.addEventListener("input", this.calcular);
		this.elAlgoritmo.addEventListener("change", this.calcular);
		this.elFormato.addEventListener("change", this.calcular);
		this.elVerificar.addEventListener("input", this.calcular);

		this.calcular();
	}

	async calcular() {
		const msg = this.elEntrada.texto || "";
		const clave = this.elClave.value || "";
		if (!clave) {
			this.elSalida.texto = "";
			this.elVerificarRes.textContent = "";
			return;
		}
		try {
			const enc = new TextEncoder();
			const key = await crypto.subtle.importKey(
				"raw",
				enc.encode(clave),
				{ name: "HMAC", hash: { name: this.elAlgoritmo.value } },
				false,
				["sign"]
			);
			const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
			const fmt = this.elFormato.value;
			const out =
				fmt === "base64"
					? bufferABase64(sig)
					: fmt === "hex-upper"
					? bufferAHex(sig).toUpperCase()
					: bufferAHex(sig);

			this.elSalida.texto = out;

			const esperado = (this.elVerificar.value || "").trim();
			if (!esperado) {
				this.elVerificarRes.textContent = "";
			} else {
				const ok =
					fmt === "base64"
						? comparacionTiempoConstante(out, esperado)
						: comparacionTiempoConstante(out.toLowerCase(), esperado.toLowerCase());
				this.elVerificarRes.innerHTML = ok
					? `<span style="color:#16a34a;font-weight:600;">✓ ${this.util.escaparHTML(this._("Firma válida."))}</span>`
					: `<span style="color:#dc2626;font-weight:600;">✗ ${this.util.escaparHTML(this._("La firma no coincide."))}</span>`;
			}
		} catch (e) {
			this.mensaje = e.message;
		}
	}
}

customElements.define("hmac-modulo", HmacModulo);
