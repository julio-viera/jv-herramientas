import { Modulo } from "../../Modulo.js";

function hexARgb(hex) {
	let h = hex.replace("#", "").trim();
	if (h.length === 3) h = h.split("").map((c) => c + c).join("");
	if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
	return {
		r: parseInt(h.slice(0, 2), 16),
		g: parseInt(h.slice(2, 4), 16),
		b: parseInt(h.slice(4, 6), 16)
	};
}

function rgbAHex(r, g, b) {
	return "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
}

function rgbAHsl(r, g, b) {
	r /= 255; g /= 255; b /= 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	let h = 0, s = 0, l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
		else if (max === g) h = (b - r) / d + 2;
		else h = (r - g) / d + 4;
		h /= 6;
	}
	return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function linearizar(c) {
	const v = c / 255;
	return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function rgbAOklch(r, g, b) {
	const rl = linearizar(r), gl = linearizar(g), bl = linearizar(b);
	const l = Math.cbrt(0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl);
	const m = Math.cbrt(0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl);
	const s = Math.cbrt(0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl);
	const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
	const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
	const C = Math.sqrt(a * a + bb * bb);
	let H = (Math.atan2(bb, a) * 180) / Math.PI;
	if (H < 0) H += 360;
	return { l: (L * 100).toFixed(1), c: C.toFixed(3), h: Math.round(H) };
}

function luminancia(r, g, b) {
	return 0.2126 * linearizar(r) + 0.7152 * linearizar(g) + 0.0722 * linearizar(b);
}

function contrasteWcag(c1, c2) {
	const l1 = luminancia(c1.r, c1.g, c1.b);
	const l2 = luminancia(c2.r, c2.g, c2.b);
	return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export default class ConversorColoresModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "conversor-colores";
		this._mod_nombre = this._("Conversor de Colores");
		this.tomaUI = this.tomaUI.bind(this);
		this.actualizar = this.actualizar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elPicker = this.querySelector('[modulo-elemento="picker"]');
		this.elHex = this.querySelector('[modulo-elemento="hex"]');
		this.elBgPicker = this.querySelector('[modulo-elemento="bg-picker"]');
		this.elMuestra = this.querySelector('[modulo-elemento="muestra"]');
		this.elFormatos = this.querySelector('[modulo-elemento="formatos"]');
		this.elContraste = this.querySelector('[modulo-elemento="contraste"]');

		this.elPicker.addEventListener("input", () => {
			this.elHex.value = this.elPicker.value;
			this.actualizar();
		});
		this.elHex.addEventListener("input", () => {
			const rgb = hexARgb(this.elHex.value);
			if (rgb) {
				this.elPicker.value = rgbAHex(rgb.r, rgb.g, rgb.b);
				this.actualizar();
			}
		});
		this.elBgPicker.addEventListener("input", this.actualizar);

		this.actualizar();
	}

	actualizar() {
		const rgb = hexARgb(this.elPicker.value);
		const bgRgb = hexARgb(this.elBgPicker.value);
		if (!rgb || !bgRgb) return;

		const hex = rgbAHex(rgb.r, rgb.g, rgb.b).toUpperCase();
		const hsl = rgbAHsl(rgb.r, rgb.g, rgb.b);
		const oklch = rgbAOklch(rgb.r, rgb.g, rgb.b);
		const ratio = contrasteWcag(rgb, bgRgb);

		this.elMuestra.style.backgroundColor = this.elBgPicker.value;
		this.elMuestra.style.color = hex;

		const formatos = [
			["HEX", hex],
			["RGB", `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`],
			["HSL", `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
			["OKLCH", `oklch(${oklch.l}% ${oklch.c} ${oklch.h})`]
		];

		this.elFormatos.innerHTML = formatos
			.map(
				([label, val]) => `
			<div class="flex-h flex-h-cent-v" style="justify-content:space-between;padding:0.6em;border:1px solid var(--br-sutil);border-radius:var(--radio-sm);background:var(--bg-panel-2);">
				<div><b>${label}:</b> <span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(val)}</span></div>
				<button type="button" class="btn" data-copiar="${this.util.escaparHTML(val)}">${this.util.escaparHTML(this._("Copiar"))}</button>
			</div>`
			)
			.join("");

		this.elFormatos.querySelectorAll("[data-copiar]").forEach((btn) => {
			btn.onclick = async () => {
				try {
					await this.util.copiarPortapapeles(btn.dataset.copiar);
					this.mensaje = this._("Color copiado.");
				} catch {}
			};
		});

		const badge = (ok, txt) =>
			`<span style="padding:0.2em 0.6em;border-radius:999px;font-size:0.85em;font-weight:600;background:${ok ? "#16a34a" : "#dc2626"};color:#fff;">${txt}</span>`;

		this.elContraste.innerHTML = `
			<div class="flex-h flex-h-cent-v">
				<b>${this.util.escaparHTML(this._("Ratio de contraste"))}:</b>
				<span style="font-family:var(--fuente-mono);font-size:1.25em;font-weight:700;">${ratio.toFixed(2)}:1</span>
				${badge(ratio >= 4.5, "AA Normal")}
				${badge(ratio >= 3, "AA Grande")}
				${badge(ratio >= 7, "AAA Normal")}
			</div>`;
	}
}

customElements.define("conversor-colores", ConversorColoresModulo);
