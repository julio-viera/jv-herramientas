import { Modulo } from "../../Modulo.js";

function ipAInt(ip) {
	const partes = ip.trim().split(".");
	if (partes.length !== 4) return null;
	let res = 0;
	for (const p of partes) {
		if (!/^\d+$/.test(p)) return null;
		const n = parseInt(p, 10);
		if (n < 0 || n > 255) return null;
		res = (res << 8) | n;
	}
	return res >>> 0;
}

function intAIp(n) {
	return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

function intABin(n) {
	return [
		((n >>> 24) & 255).toString(2).padStart(8, "0"),
		((n >>> 16) & 255).toString(2).padStart(8, "0"),
		((n >>> 8) & 255).toString(2).padStart(8, "0"),
		(n & 255).toString(2).padStart(8, "0")
	].join(".");
}

function tipoIp(ipInt) {
	const a = (ipInt >>> 24) & 255;
	const b = (ipInt >>> 16) & 255;
	if (a === 10) return "Privada (RFC 1918)";
	if (a === 172 && b >= 16 && b <= 31) return "Privada (RFC 1918)";
	if (a === 192 && b === 168) return "Privada (RFC 1918)";
	if (a === 127) return "Loopback";
	if (a === 169 && b === 254) return "Link-local (APIPA)";
	if (a >= 224 && a <= 239) return "Multicast";
	if (a >= 240) return "Reservada";
	return "Pública";
}

function claseIp(ipInt) {
	const a = (ipInt >>> 24) & 255;
	if (a < 128) return "A";
	if (a < 192) return "B";
	if (a < 224) return "C";
	if (a < 240) return "D (Multicast)";
	return "E (Experimental)";
}

export default class CalculadoraCidrModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "calculadora-cidr";
		this._mod_nombre = this._("Calculadora IPv4 / CIDR");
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
		this.elInput = this.querySelector('[modulo-elemento="cidr"]');
		this.elError = this.querySelector('[modulo-elemento="error"]');
		this.elResultados = this.querySelector('[modulo-elemento="resultados"]');

		this.elInput.addEventListener("input", this.calcular);
		this.calcular();
	}

	calcular() {
		const raw = (this.elInput.value || "").trim();
		const [ipStr, prefixStr] = raw.split("/");
		const ipInt = ipAInt(ipStr || "");
		const prefix = prefixStr !== undefined ? parseInt(prefixStr, 10) : 24;

		if (ipInt === null || isNaN(prefix) || prefix < 0 || prefix > 32 || (prefixStr !== undefined && !/^\d+$/.test(prefixStr))) {
			this.elError.textContent = this._("Ingresa una dirección IPv4/CIDR válida (ej: 192.168.1.10/24).");
			this.elResultados.innerHTML = "";
			return;
		}
		this.elError.textContent = "";

		const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
		const wildcard = (~mask) >>> 0;
		const network = (ipInt & mask) >>> 0;
		const broadcast = (network | wildcard) >>> 0;
		const total = 2 ** (32 - prefix);
		const utilizables = prefix >= 31 ? total : Math.max(0, total - 2);
		const primerHost = prefix >= 31 ? network : (network + 1) >>> 0;
		const ultimoHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

		const filas = [
			[this._("Dirección IP"), intAIp(ipInt), intABin(ipInt)],
			[this._("Dirección de red"), `${intAIp(network)}/${prefix}`, intABin(network)],
			[this._("Máscara de subred"), intAIp(mask), intABin(mask)],
			[this._("Máscara Wildcard"), intAIp(wildcard), intABin(wildcard)],
			[this._("Broadcast"), intAIp(broadcast), intABin(broadcast)],
			[this._("Primer host utilizable"), intAIp(primerHost), intABin(primerHost)],
			[this._("Último host utilizable"), intAIp(ultimoHost), intABin(ultimoHost)],
			[this._("Total de direcciones"), total.toLocaleString(), ""],
			[this._("Hosts utilizables"), utilizables.toLocaleString(), ""],
			[this._("Clase / Tipo"), `${claseIp(ipInt)} · ${tipoIp(ipInt)}`, ""]
		];

		this.elResultados.innerHTML = filas
			.map(
				([k, v, bin]) => `
			<div style="display:grid;grid-template-columns:14em 1fr 1fr;gap:0.75em;padding:0.65em 0.8em;border-bottom:1px solid var(--br-sutil);align-items:center;">
				<b>${this.util.escaparHTML(k)}</b>
				<span style="font-family:var(--fuente-mono);color:var(--acento);">${this.util.escaparHTML(v)}</span>
				<span style="font-family:var(--fuente-mono);font-size:0.85em;color:var(--fc-suave);">${this.util.escaparHTML(bin)}</span>
			</div>`
			)
			.join("");
	}
}

customElements.define("calculadora-cidr", CalculadoraCidrModulo);
