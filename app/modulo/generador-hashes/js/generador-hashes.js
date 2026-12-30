import { Modulo } from "../../Modulo.js";

function bufferAHex(buffer) {
	return Array.from(new Uint8Array(buffer))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export default class GeneradorHashesModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "generador-hashes";
		this._mod_nombre = this._("Generador de Hashes");
		this.tomaUI = this.tomaUI.bind(this);
		this.calcularTexto = this.calcularTexto.bind(this);
		this.calcularArchivo = this.calcularArchivo.bind(this);
		this.verificar = this.verificar.bind(this);
		this._hashes = {};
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
		this.elArchivo = this.querySelector('[modulo-elemento="archivo"]');
		this.elArchivoInfo = this.querySelector('[modulo-elemento="archivo-info"]');
		this.elMayus = this.querySelector('[modulo-elemento="mayusculas"]');
		this.elComparar = this.querySelector('[modulo-elemento="comparar"]');
		this.elCompararRes = this.querySelector('[modulo-elemento="comparar-resultado"]');
		this.elResultados = this.querySelector('[modulo-elemento="resultados"]');

		this.elEntrada.addEventListener("AreaTextoCambio", () => {
			this.elArchivo.value = "";
			this.elArchivoInfo.textContent = "";
			this.calcularTexto();
		});
		this.elArchivo.onchange = this.calcularArchivo;
		this.elMayus.onchange = () => this.renderResultados();
		this.elComparar.addEventListener("input", this.verificar);

		this.calcularTexto();
	}

	async calcularBuffer(buffer) {
		const algos = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
		const out = {};
		for (const algo of algos) {
			const digest = await crypto.subtle.digest(algo, buffer);
			out[algo] = bufferAHex(digest);
		}
		this._hashes = out;
		this.renderResultados();
	}

	async calcularTexto() {
		const texto = this.elEntrada.texto || "";
		if (!texto) {
			this._hashes = {};
			this.renderResultados();
			return;
		}
		const bytes = new TextEncoder().encode(texto);
		await this.calcularBuffer(bytes);
	}

	async calcularArchivo() {
		const file = this.elArchivo.files && this.elArchivo.files[0];
		if (!file) return;
		this.elArchivoInfo.textContent = `${file.name} (${file.size.toLocaleString()} bytes)`;
		try {
			const buf = await file.arrayBuffer();
			await this.calcularBuffer(buf);
		} catch (e) {
			this.mensaje = this._("No se pudo leer el archivo.");
		}
	}

	renderResultados() {
		const mayus = this.elMayus.checked;
		const keys = Object.keys(this._hashes);
		if (!keys.length) {
			this.elResultados.innerHTML = `<div style="opacity:0.7;">${this.util.escaparHTML(this._("Ingresa texto o selecciona un archivo para calcular sus hashes."))}</div>`;
			this.verificar();
			return;
		}
		this.elResultados.innerHTML = keys
			.map((algo) => {
				const h = mayus ? this._hashes[algo].toUpperCase() : this._hashes[algo];
				return `
				<div class="flex-v" style="gap:0.35em;padding:0.75em;border:1px solid var(--br-sutil);border-radius:var(--radio-sm);background:var(--bg-panel-2);">
					<div class="flex-h flex-h-cent-v" style="justify-content:space-between;">
						<b>${this.util.escaparHTML(algo)}</b>
						<button type="button" class="btn" data-copiar="${this.util.escaparHTML(h)}">${this.util.escaparHTML(this._("Copiar"))}</button>
					</div>
					<div style="font-family:var(--fuente-mono);word-break:break-all;font-size:0.95em;">${this.util.escaparHTML(h)}</div>
				</div>`;
			})
			.join("");

		this.elResultados.querySelectorAll("[data-copiar]").forEach((btn) => {
			btn.onclick = async () => {
				try {
					await this.util.copiarPortapapeles(btn.dataset.copiar);
					this.mensaje = this._("Hash copiado al portapapeles.");
				} catch {
					this.mensaje = this._("No se pudo copiar.");
				}
			};
		});
		this.verificar();
	}

	verificar() {
		const buscado = (this.elComparar.value || "").trim().toLowerCase();
		if (!buscado) {
			this.elCompararRes.textContent = "";
			return;
		}
		const match = Object.entries(this._hashes).find(([, val]) => val.toLowerCase() === buscado);
		if (match) {
			this.elCompararRes.innerHTML = `<span style="color:#16a34a;font-weight:600;">✓ ${this.util.escaparHTML(this._("Coincide con"))} ${this.util.escaparHTML(match[0])}</span>`;
		} else {
			this.elCompararRes.innerHTML = `<span style="color:#dc2626;font-weight:600;">✗ ${this.util.escaparHTML(this._("No coincide con ningún hash calculado."))}</span>`;
		}
	}
}

customElements.define("generador-hashes", GeneradorHashesModulo);
