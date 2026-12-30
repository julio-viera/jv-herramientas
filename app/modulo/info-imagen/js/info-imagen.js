import { Modulo } from "../../Modulo.js";

const EXIF_TAGS = {
	0x010f: "Fabricante (Make)",
	0x0110: "Modelo",
	0x0112: "Orientación",
	0x0131: "Software",
	0x0132: "Fecha de modificación",
	0x829a: "Tiempo de exposición",
	0x829d: "Apertura (FNumber)",
	0x8827: "ISO",
	0x9003: "Fecha original",
	0x920a: "Distancia focal",
	0xa402: "Modo de exposición",
	0xa403: "Balance de blancos"
};

function leerExifJpeg(buffer) {
	const view = new DataView(buffer);
	if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return {};
	let offset = 2;
	const tags = {};
	while (offset < view.byteLength - 2) {
		const marker = view.getUint16(offset, false);
		offset += 2;
		if (marker === 0xffe1) {
			offset += 2; // length
			if (
				view.getUint8(offset) === 0x45 &&
				view.getUint8(offset + 1) === 0x78 &&
				view.getUint8(offset + 2) === 0x69 &&
				view.getUint8(offset + 3) === 0x66
			) {
				const tiffStart = offset + 6;
				const little = view.getUint16(tiffStart, false) === 0x4949;
				const firstIFD = view.getUint32(tiffStart + 4, little);
				leerIFD(view, tiffStart, tiffStart + firstIFD, little, tags, true);
			}
			break;
		} else if ((marker & 0xff00) !== 0xff00) {
			break;
		} else {
			offset += view.getUint16(offset, false);
		}
	}
	return tags;
}

function leerIFD(view, tiffStart, dirStart, little, tags, seguirSubIfd) {
	if (dirStart + 2 > view.byteLength) return;
	const entries = view.getUint16(dirStart, little);
	for (let i = 0; i < entries; i++) {
		const entry = dirStart + 2 + i * 12;
		if (entry + 12 > view.byteLength) break;
		const tag = view.getUint16(entry, little);
		const type = view.getUint16(entry + 2, little);
		const count = view.getUint32(entry + 4, little);
		const valOff = entry + 8;

		if (tag === 0x8769 && seguirSubIfd) {
			const sub = view.getUint32(valOff, little);
			leerIFD(view, tiffStart, tiffStart + sub, little, tags, false);
			continue;
		}
		if (!EXIF_TAGS[tag]) continue;

		if (type === 2) {
			const ptr = count > 4 ? tiffStart + view.getUint32(valOff, little) : valOff;
			let s = "";
			for (let c = 0; c < count && ptr + c < view.byteLength; c++) {
				const ch = view.getUint8(ptr + c);
				if (ch === 0) break;
				s += String.fromCharCode(ch);
			}
			tags[EXIF_TAGS[tag]] = s;
		} else if (type === 3) {
			tags[EXIF_TAGS[tag]] = view.getUint16(valOff, little);
		} else if (type === 4) {
			tags[EXIF_TAGS[tag]] = view.getUint32(valOff, little);
		} else if (type === 5) {
			const ptr = tiffStart + view.getUint32(valOff, little);
			if (ptr + 8 <= view.byteLength) {
				const num = view.getUint32(ptr, little);
				const den = view.getUint32(ptr + 4, little);
				tags[EXIF_TAGS[tag]] = den ? (tag === 0x829a ? `${num}/${den} s` : `${(num / den).toFixed(2)}`) : `${num}`;
			}
		}
	}
}

export default class InfoImagenModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "info-imagen";
		this._mod_nombre = this._("Info y Metadatos EXIF de Imagen");
		this.tomaUI = this.tomaUI.bind(this);
		this.analizar = this.analizar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elFile = this.querySelector('[modulo-elemento="archivo"]');
		this.elPreview = this.querySelector('[modulo-elemento="preview"]');
		this.elInfo = this.querySelector('[modulo-elemento="info"]');
		this.elExif = this.querySelector('[modulo-elemento="exif"]');

		this.elFile.onchange = this.analizar;
	}

	async analizar() {
		const f = this.elFile.files && this.elFile.files[0];
		if (!f) return;

		const url = URL.createObjectURL(f);
		this.elPreview.src = url;
		this.elPreview.style.display = "block";

		const dims = await new Promise((resolve) => {
			const img = new Image();
			img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
			img.onerror = () => resolve(null);
			img.src = url;
		});

		const filas = [
			[this._("Nombre"), f.name],
			[this._("Tipo MIME"), f.type || "desconocido"],
			[this._("Tamaño"), `${f.size.toLocaleString()} bytes (${(f.size / 1024).toFixed(1)} KB)`],
			[this._("Última modificación"), new Date(f.lastModified).toLocaleString()]
		];
		if (dims) {
			const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
			const g = gcd(dims.w, dims.h) || 1;
			filas.push([this._("Dimensiones"), `${dims.w} × ${dims.h} px (${(dims.w * dims.h / 1e6).toFixed(2)} MP)`]);
			filas.push([this._("Relación de aspecto"), `${dims.w / g}:${dims.h / g}`]);
		}

		this.elInfo.innerHTML = filas
			.map(
				([k, v]) =>
					`<div class="flex-h" style="justify-content:space-between;padding:0.55em 0.8em;border-bottom:1px solid var(--br-sutil);">
						<b>${this.util.escaparHTML(k)}</b>
						<span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(v)}</span>
					</div>`
			)
			.join("");

		let exif = {};
		if (f.type === "image/jpeg" || /\.jpe?g$/i.test(f.name)) {
			try {
				exif = leerExifJpeg(await f.arrayBuffer());
			} catch {}
		}

		const keys = Object.keys(exif);
		this.elExif.innerHTML = keys.length
			? keys
					.map(
						(k) =>
							`<div class="flex-h" style="justify-content:space-between;padding:0.55em 0.8em;border-bottom:1px solid var(--br-sutil);">
								<b>${this.util.escaparHTML(k)}</b>
								<span style="font-family:var(--fuente-mono);">${this.util.escaparHTML(exif[k])}</span>
							</div>`
					)
					.join("")
			: `<div style="padding:0.8em;opacity:0.7;">${this.util.escaparHTML(this._("Sin metadatos EXIF detectados (soportado para archivos JPEG)."))}</div>`;
	}
}

customElements.define("info-imagen", InfoImagenModulo);
