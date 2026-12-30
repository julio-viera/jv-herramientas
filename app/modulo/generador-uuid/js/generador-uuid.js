import { Modulo } from "../../Modulo.js";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function generarUUIDv4() {
	if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
	const b = new Uint8Array(16);
	crypto.getRandomValues(b);
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function generarUUIDv7() {
	const b = new Uint8Array(16);
	crypto.getRandomValues(b);
	const ts = BigInt(Date.now());
	b[0] = Number((ts >> 40n) & 0xffn);
	b[1] = Number((ts >> 32n) & 0xffn);
	b[2] = Number((ts >> 24n) & 0xffn);
	b[3] = Number((ts >> 16n) & 0xffn);
	b[4] = Number((ts >> 8n) & 0xffn);
	b[5] = Number(ts & 0xffn);
	b[6] = (b[6] & 0x0f) | 0x70;
	b[8] = (b[8] & 0x3f) | 0x80;
	const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function generarULID() {
	let ts = Date.now();
	let timeChars = "";
	for (let i = 0; i < 10; i++) {
		timeChars = CROCKFORD[ts % 32] + timeChars;
		ts = Math.floor(ts / 32);
	}
	const rand = new Uint8Array(16);
	crypto.getRandomValues(rand);
	let randChars = "";
	for (let i = 0; i < 16; i++) {
		randChars += CROCKFORD[rand[i] % 32];
	}
	return timeChars + randChars;
}

function decodificarId(id) {
	const limpio = String(id || "").trim();
	const uuidSinGuiones = limpio.replace(/-/g, "");
	if (/^[0-9a-fA-F]{32}$/.test(uuidSinGuiones) && uuidSinGuiones[12] === "7") {
		const ms = Number(BigInt("0x" + uuidSinGuiones.slice(0, 12)));
		return `UUIDv7 · ${new Date(ms).toISOString()} (${ms} ms)`;
	}
	if (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(limpio)) {
		let ts = 0;
		for (let i = 0; i < 10; i++) {
			const idx = CROCKFORD.indexOf(limpio[i].toUpperCase());
			if (idx === -1) return null;
			ts = ts * 32 + idx;
		}
		return `ULID · ${new Date(ts).toISOString()} (${ts} ms)`;
	}
	return null;
}

export default class GeneradorUuidModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "generador-uuid";
		this._mod_nombre = this._("Generador UUID / ULID");
		this.tomaUI = this.tomaUI.bind(this);
		this.generar = this.generar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elTipo = this.querySelector('[modulo-elemento="tipo"]');
		this.elCantidad = this.querySelector('[modulo-elemento="cantidad"]');
		this.elMayus = this.querySelector('[modulo-elemento="mayusculas"]');
		this.elSinGuiones = this.querySelector('[modulo-elemento="sin-guiones"]');
		this.elBtn = this.querySelector('[modulo-elemento="btn-generar"]');
		this.elSalida = this.querySelector('[modulo-elemento="salida"]');
		this.elDecInput = this.querySelector('[modulo-elemento="decodificar-input"]');
		this.elDecOut = this.querySelector('[modulo-elemento="decodificar-salida"]');

		this.elBtn.onclick = this.generar;
		this.elTipo.onchange = this.generar;
		this.elMayus.onchange = this.generar;
		this.elSinGuiones.onchange = this.generar;
		this.elDecInput.addEventListener("input", () => {
			const info = decodificarId(this.elDecInput.value);
			this.elDecOut.textContent = info || (this.elDecInput.value.trim() ? this._("No es un UUIDv7 ni ULID válido.") : "");
		});

		this.generar();
	}

	generar() {
		const tipo = this.elTipo.value;
		const cantidad = Math.min(500, Math.max(1, parseInt(this.elCantidad.value, 10) || 1));
		const mayus = this.elMayus.checked;
		const sinGuiones = this.elSinGuiones.checked;

		const res = [];
		for (let i = 0; i < cantidad; i++) {
			let v = tipo === "uuidv7" ? generarUUIDv7() : tipo === "ulid" ? generarULID() : generarUUIDv4();
			if (sinGuiones) v = v.replace(/-/g, "");
			if (mayus) v = v.toUpperCase();
			else if (tipo !== "ulid") v = v.toLowerCase();
			res.push(v);
		}
		this.elSalida.texto = res.join("\n");
	}
}

customElements.define("generador-uuid", GeneradorUuidModulo);
