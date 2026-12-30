import { Modulo } from "../../Modulo.js";

function base32ADecode(str) {
	const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
	const limpio = String(str || "").toUpperCase().replace(/[\s\-=]+/g, "");
	if (!limpio) return new Uint8Array(0);

	let bits = "";
	for (let i = 0; i < limpio.length; i++) {
		const idx = alfabeto.indexOf(limpio[i]);
		if (idx === -1) {
			throw new Error("Carácter Base32 inválido: " + limpio[i]);
		}
		bits += idx.toString(2).padStart(5, "0");
	}

	const bytes = new Uint8Array(Math.floor(bits.length / 8));
	for (let i = 0; i < bytes.length; i++) {
		bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
	}
	return bytes;
}

async function calcularTOTP({ secreto, algoritmo = "SHA-1", digitos = 6, periodo = 30, timestamp = Date.now() }) {
	const keyBytes = base32ADecode(secreto);
	if (!keyBytes.length) throw new Error("Secreto vacío.");

	const counter = Math.floor(timestamp / 1000 / periodo);
	const buf = new ArrayBuffer(8);
	const view = new DataView(buf);
	const high = Math.floor(counter / 0x100000000);
	const low = counter >>> 0;
	view.setUint32(0, high, false);
	view.setUint32(4, low, false);

	const key = await crypto.subtle.importKey(
		"raw",
		keyBytes,
		{ name: "HMAC", hash: { name: algoritmo } },
		false,
		["sign"]
	);

	const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", key, buf));
	const offset = hmac[hmac.length - 1] & 0x0f;
	const binCode =
		((hmac[offset] & 0x7f) << 24) |
		((hmac[offset + 1] & 0xff) << 16) |
		((hmac[offset + 2] & 0xff) << 8) |
		(hmac[offset + 3] & 0xff);

	const modulo = 10 ** digitos;
	return String(binCode % modulo).padStart(digitos, "0");
}

function parsearOtpAuth(uri) {
	const url = new URL(uri.trim());
	if (url.protocol !== "otpauth:") throw new Error("URI inválida");
	const label = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
	const secret = url.searchParams.get("secret") || "";
	const issuer = url.searchParams.get("issuer") || "";
	const algoRaw = (url.searchParams.get("algorithm") || "SHA1").toUpperCase();
	const algoMap = { SHA1: "SHA-1", "SHA-1": "SHA-1", SHA256: "SHA-256", "SHA-256": "SHA-256", SHA512: "SHA-512", "SHA-512": "SHA-512" };
	const algoritmo = algoMap[algoRaw] || "SHA-1";
	const digitos = Math.min(8, Math.max(6, parseInt(url.searchParams.get("digits") || "6", 10) || 6));
	const periodo = Math.max(10, parseInt(url.searchParams.get("period") || "30", 10) || 30);
	return { nombre: issuer ? `${issuer} (${label})` : label || "Cuenta OTP", secreto: secret, algoritmo, digitos, periodo };
}

const STORAGE_KEY = "jv_herramientas_otp_cuentas";

export default class CodigosOtpModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });

		this._mod_id = "codigos-otp";
		this._mod_nombre = this._("Códigos OTP (TOTP)");

		this.tomaUI = this.tomaUI.bind(this);
		this.actualizar = this.actualizar.bind(this);
		this.agregarCuenta = this.agregarCuenta.bind(this);
		this.renderLista = this.renderLista.bind(this);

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
		this.detenerReloj();
	}

	disconnectedCallback() {
		this.detenerReloj();
		super.disconnectedCallback();
	}

	iniciarReloj() {
		this.detenerReloj();
		this.actualizar();
		this._intervalo = setInterval(this.actualizar, 1000);
	}

	detenerReloj() {
		if (this._intervalo) {
			clearInterval(this._intervalo);
			this._intervalo = null;
		}
	}

	leerCuentas() {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			const parsed = raw ? JSON.parse(raw) : [];
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return [];
		}
	}

	guardarCuentas(cuentas) {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(cuentas));
		} catch (e) {
			this.mensaje = this._("No se pudo guardar en almacenamiento local.");
		}
	}

	tomaUI() {
		this.elNombre = this.querySelector('[modulo-elemento="nombre"]');
		this.elSecreto = this.querySelector('[modulo-elemento="secreto"]');
		this.elAlgoritmo = this.querySelector('[modulo-elemento="algoritmo"]');
		this.elDigitos = this.querySelector('[modulo-elemento="digitos"]');
		this.elPeriodo = this.querySelector('[modulo-elemento="periodo"]');
		this.elCodigo = this.querySelector('[modulo-elemento="codigo"]');
		this.elRestante = this.querySelector('[modulo-elemento="restante"]');
		this.elBarra = this.querySelector('[modulo-elemento="barra"]');
		this.elBtnCopiar = this.querySelector('[modulo-elemento="btn-copiar"]');
		this.elBtnGuardar = this.querySelector('[modulo-elemento="btn-guardar"]');
		this.elLista = this.querySelector('[modulo-elemento="lista-cuentas"]');
		this.elUri = this.querySelector('[modulo-elemento="otpauth-uri"]');
		this.elBtnImportar = this.querySelector('[modulo-elemento="btn-importar"]');

		this.elSecreto.addEventListener("input", this.actualizar);
		this.elAlgoritmo.addEventListener("change", this.actualizar);
		this.elDigitos.addEventListener("change", this.actualizar);
		this.elPeriodo.addEventListener("change", this.actualizar);

		this.elBtnCopiar.onclick = async () => {
			const val = (this.elCodigo.textContent || "").replace(/\s+/g, "");
			if (!val || val.includes("-")) return;
			try {
				await this.util.copiarPortapapeles(val);
				this.mensaje = this._("Código copiado al portapapeles.");
			} catch {
				this.mensaje = this._("No se pudo copiar.");
			}
		};

		this.elBtnGuardar.onclick = this.agregarCuenta;

		this.elBtnImportar.onclick = () => {
			try {
				const parsed = parsearOtpAuth(this.elUri.value);
				this.elNombre.value = parsed.nombre;
				this.elSecreto.value = parsed.secreto;
				this.elAlgoritmo.value = parsed.algoritmo;
				this.elDigitos.value = String(parsed.digitos);
				this.elPeriodo.value = String(parsed.periodo);
				this.elUri.value = "";
				this.mensaje = this._("URI importada.");
				this.actualizar();
			} catch {
				this.mensaje = this._("URI otpauth:// no válida.");
			}
		};

		this.iniciarReloj();
	}

	agregarCuenta() {
		const secreto = this.elSecreto.value.trim();
		if (!secreto) {
			this.mensaje = this._("Ingresa un secreto Base32.");
			return;
		}
		try {
			base32ADecode(secreto);
		} catch (e) {
			this.mensaje = e.message;
			return;
		}
		const cuentas = this.leerCuentas();
		cuentas.push({
			id: this.util.uuid(),
			nombre: this.elNombre.value.trim() || this._("Cuenta sin nombre"),
			secreto,
			algoritmo: this.elAlgoritmo.value,
			digitos: parseInt(this.elDigitos.value, 10) || 6,
			periodo: Math.max(10, parseInt(this.elPeriodo.value, 10) || 30)
		});
		this.guardarCuentas(cuentas);
		this.mensaje = this._("Cuenta guardada localmente.");
		this.renderLista();
	}

	async actualizar() {
		if (!this.elSecreto) return;
		const ahora = Date.now();
		const periodo = Math.max(10, parseInt(this.elPeriodo.value, 10) || 30);
		const restante = periodo - (Math.floor(ahora / 1000) % periodo);
		const pct = (restante / periodo) * 100;

		this.elRestante.textContent = restante + "s";
		this.elBarra.style.width = pct + "%";

		const secreto = this.elSecreto.value.trim();
		if (!secreto) {
			this.elCodigo.textContent = "--- ---";
		} else {
			try {
				const code = await calcularTOTP({
					secreto,
					algoritmo: this.elAlgoritmo.value,
					digitos: parseInt(this.elDigitos.value, 10) || 6,
					periodo,
					timestamp: ahora
				});
				const mitad = Math.ceil(code.length / 2);
				this.elCodigo.textContent = code.slice(0, mitad) + " " + code.slice(mitad);
			} catch (e) {
				this.elCodigo.textContent = "------";
			}
		}

		await this.renderLista(ahora);
	}

	async renderLista(ahora = Date.now()) {
		if (!this.elLista) return;
		const cuentas = this.leerCuentas();
		if (!cuentas.length) {
			this.elLista.innerHTML = `<div style="opacity:0.7;">${this.util.escaparHTML(this._("Sin cuentas guardadas."))}</div>`;
			return;
		}

		const filas = [];
		for (const c of cuentas) {
			const periodo = Math.max(10, parseInt(c.periodo, 10) || 30);
			const restante = periodo - (Math.floor(ahora / 1000) % periodo);
			let code = "------";
			try {
				code = await calcularTOTP({
					secreto: c.secreto,
					algoritmo: c.algoritmo || "SHA-1",
					digitos: c.digitos || 6,
					periodo,
					timestamp: ahora
				});
			} catch {}
			const mitad = Math.ceil(code.length / 2);
			const formateado = code.slice(0, mitad) + " " + code.slice(mitad);
			filas.push(`
				<div class="flex-h flex-h-cent-v" style="justify-content:space-between;padding:0.75em;border:1px solid var(--br-sutil);border-radius:var(--radio-sm);background:var(--bg-panel-2);">
					<div>
						<div style="font-weight:600;">${this.util.escaparHTML(c.nombre)}</div>
						<div style="font-size:0.85em;color:var(--fc-suave);">${this.util.escaparHTML(c.algoritmo)} · ${c.digitos} ${this.util.escaparHTML(this._("dígitos"))} · ${restante}s</div>
					</div>
					<div class="flex-h flex-h-cent-v">
						<span style="font-family:var(--fuente-mono);font-size:1.4em;font-weight:700;letter-spacing:0.08em;color:var(--acento);">${this.util.escaparHTML(formateado)}</span>
						<button type="button" class="btn" data-copiar="${this.util.escaparHTML(code)}">${this.util.escaparHTML(this._("Copiar"))}</button>
						<button type="button" class="btn" data-borrar="${this.util.escaparHTML(c.id)}">${this.util.escaparHTML(this._("Eliminar"))}</button>
					</div>
				</div>
			`);
		}
		this.elLista.innerHTML = filas.join("");

		this.elLista.querySelectorAll("[data-copiar]").forEach((btn) => {
			btn.onclick = async () => {
				try {
					await this.util.copiarPortapapeles(btn.dataset.copiar);
					this.mensaje = this._("Código copiado al portapapeles.");
				} catch {
					this.mensaje = this._("No se pudo copiar.");
				}
			};
		});
		this.elLista.querySelectorAll("[data-borrar]").forEach((btn) => {
			btn.onclick = () => {
				const id = btn.dataset.borrar;
				this.guardarCuentas(this.leerCuentas().filter((x) => x.id !== id));
				this.renderLista();
			};
		});
	}
}

customElements.define("codigos-otp", CodigosOtpModulo);
