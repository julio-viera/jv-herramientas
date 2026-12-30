import { Modulo } from "../../Modulo.js";

function formatBytes(b) {
	if (b < 1024) return b + " B";
	if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
	return (b / (1024 * 1024)).toFixed(2) + " MB";
}

export default class ConversorImagenModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "conversor-imagen";
		this._mod_nombre = this._("Conversor / Redimensionador de Imágenes");
		this.tomaUI = this.tomaUI.bind(this);
		this.cargarArchivo = this.cargarArchivo.bind(this);
		this.renderizar = this.renderizar.bind(this);
		this.actualizarCajaUI = this.actualizarCajaUI.bind(this);
		this.iniciarArrastre = this.iniciarArrastre.bind(this);
		this.moverArrastre = this.moverArrastre.bind(this);
		this.terminarArrastre = this.terminarArrastre.bind(this);
		this.resetearRecorte = this.resetearRecorte.bind(this);

		this._img = null;
		this._origSize = 0;
		this._origName = "imagen";
		this._origUrl = null;
		this._blobUrl = null;
		this._crop = { x: 0, y: 0, w: 1, h: 1 }; // normalizado 0..1
		this._drag = null;
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	descargar() {
		window.removeEventListener("pointermove", this.moverArrastre);
		window.removeEventListener("pointerup", this.terminarArrastre);
		if (this._blobUrl) {
			URL.revokeObjectURL(this._blobUrl);
			this._blobUrl = null;
		}
		if (this._origUrl) {
			URL.revokeObjectURL(this._origUrl);
			this._origUrl = null;
		}
	}

	disconnectedCallback() {
		this.descargar();
		super.disconnectedCallback();
	}

	tomaUI() {
		this.elFile = this.querySelector('[modulo-elemento="archivo"]');
		this.elFormato = this.querySelector('[modulo-elemento="formato"]');
		this.elCalidad = this.querySelector('[modulo-elemento="calidad"]');
		this.elCalidadVal = this.querySelector('[modulo-elemento="calidad-val"]');
		this.elAncho = this.querySelector('[modulo-elemento="ancho"]');
		this.elAlto = this.querySelector('[modulo-elemento="alto"]');
		this.elMantener = this.querySelector('[modulo-elemento="mantener"]');
		this.elUsarRecorte = this.querySelector('[modulo-elemento="usar-recorte"]');
		this.elBtnResetRecorte = this.querySelector('[modulo-elemento="btn-reset-recorte"]');
		this.elCropInfo = this.querySelector('[modulo-elemento="crop-info"]');
		this.elCropWrap = this.querySelector('[modulo-elemento="crop-wrap"]');
		this.elCropImg = this.querySelector('[modulo-elemento="crop-img"]');
		this.elCropBox = this.querySelector('[modulo-elemento="crop-box"]');
		this.elInfo = this.querySelector('[modulo-elemento="info"]');
		this.elPreview = this.querySelector('[modulo-elemento="preview"]');
		this.elDescargar = this.querySelector('[modulo-elemento="btn-descargar"]');

		this.elFile.onchange = this.cargarArchivo;
		this.elFormato.onchange = this.renderizar;
		this.elCalidad.oninput = () => {
			this.elCalidadVal.textContent = Math.round(parseFloat(this.elCalidad.value) * 100) + "%";
			this.renderizar();
		};
		this.elUsarRecorte.onchange = () => {
			this.elCropBox.style.display = this.elUsarRecorte.checked && this._img ? "block" : "none";
			this.sincronizarDimensionesConRecorte();
			this.renderizar();
		};
		this.elBtnResetRecorte.onclick = this.resetearRecorte;

		this.elAncho.oninput = () => {
			if (this.elMantener.checked && this._img) {
				const w = parseInt(this.elAncho.value, 10);
				const r = this.obtenerRatioActual();
				if (w > 0 && r > 0) this.elAlto.value = Math.max(1, Math.round(w / r));
			}
			this.renderizar();
		};
		this.elAlto.oninput = () => {
			if (this.elMantener.checked && this._img) {
				const h = parseInt(this.elAlto.value, 10);
				const r = this.obtenerRatioActual();
				if (h > 0 && r > 0) this.elAncho.value = Math.max(1, Math.round(h * r));
			}
			this.renderizar();
		};

		this.elCropBox.addEventListener("pointerdown", this.iniciarArrastre);
		window.addEventListener("pointermove", this.moverArrastre);
		window.addEventListener("pointerup", this.terminarArrastre);
	}

	obtenerRectanguloOrigen() {
		if (!this._img) return { sx: 0, sy: 0, sw: 0, sh: 0 };
		if (!this.elUsarRecorte.checked) {
			return { sx: 0, sy: 0, sw: this._img.naturalWidth, sh: this._img.naturalHeight };
		}
		const sx = Math.round(this._crop.x * this._img.naturalWidth);
		const sy = Math.round(this._crop.y * this._img.naturalHeight);
		const sw = Math.max(1, Math.round(this._crop.w * this._img.naturalWidth));
		const sh = Math.max(1, Math.round(this._crop.h * this._img.naturalHeight));
		return { sx, sy, sw, sh };
	}

	obtenerRatioActual() {
		const { sw, sh } = this.obtenerRectanguloOrigen();
		return sh > 0 ? sw / sh : 1;
	}

	sincronizarDimensionesConRecorte() {
		const { sx, sy, sw, sh } = this.obtenerRectanguloOrigen();
		if (sw > 0 && sh > 0) {
			this.elAncho.value = sw;
			this.elAlto.value = sh;
			this.elCropInfo.textContent = this.elUsarRecorte.checked
				? `${this._("Recorte")}: x=${sx}, y=${sy}, ${sw}×${sh} px`
				: `${this._("Imagen completa")}: ${sw}×${sh} px`;
		}
	}

	resetearRecorte() {
		this._crop = { x: 0, y: 0, w: 1, h: 1 };
		this.actualizarCajaUI();
		this.sincronizarDimensionesConRecorte();
		this.renderizar();
	}

	cargarArchivo() {
		const f = this.elFile.files && this.elFile.files[0];
		if (!f) return;
		this._origSize = f.size;
		this._origName = f.name.replace(/\.[^.]+$/, "") || "imagen";
		if (this._origUrl) URL.revokeObjectURL(this._origUrl);
		this._origUrl = URL.createObjectURL(f);

		const img = new Image();
		img.onload = () => {
			this._img = img;
			this.elCropImg.src = this._origUrl;
			this.elCropWrap.style.display = "inline-block";
			this._crop = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
			this.elCropBox.style.display = this.elUsarRecorte.checked ? "block" : "none";
			this.actualizarCajaUI();
			this.sincronizarDimensionesConRecorte();
			this.renderizar();
		};
		img.onerror = () => {
			this.mensaje = this._("No se pudo cargar la imagen.");
		};
		img.src = this._origUrl;
	}

	actualizarCajaUI() {
		this.elCropBox.style.left = this._crop.x * 100 + "%";
		this.elCropBox.style.top = this._crop.y * 100 + "%";
		this.elCropBox.style.width = this._crop.w * 100 + "%";
		this.elCropBox.style.height = this._crop.h * 100 + "%";
	}

	iniciarArrastre(e) {
		if (!this._img || !this.elUsarRecorte.checked) return;
		e.preventDefault();
		const handle = e.target.dataset ? e.target.dataset.handle || "move" : "move";
		const rect = this.elCropImg.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return;
		this._drag = {
			handle,
			startX: e.clientX,
			startY: e.clientY,
			rectW: rect.width,
			rectH: rect.height,
			orig: { ...this._crop }
		};
	}

	moverArrastre(e) {
		if (!this._drag) return;
		const dx = (e.clientX - this._drag.startX) / this._drag.rectW;
		const dy = (e.clientY - this._drag.startY) / this._drag.rectH;
		const o = this._drag.orig;
		const minSize = 0.03;
		let { x, y, w, h } = o;
		const mode = this._drag.handle;

		if (mode === "move") {
			x = Math.max(0, Math.min(1 - w, o.x + dx));
			y = Math.max(0, Math.min(1 - h, o.y + dy));
		} else {
			if (mode.includes("w")) {
				const maxLeft = o.x + o.w - minSize;
				const nx = Math.max(0, Math.min(maxLeft, o.x + dx));
				w = o.w + (o.x - nx);
				x = nx;
			}
			if (mode.includes("e")) {
				w = Math.max(minSize, Math.min(1 - o.x, o.w + dx));
			}
			if (mode.includes("n")) {
				const maxTop = o.y + o.h - minSize;
				const ny = Math.max(0, Math.min(maxTop, o.y + dy));
				h = o.h + (o.y - ny);
				y = ny;
			}
			if (mode.includes("s")) {
				h = Math.max(minSize, Math.min(1 - o.y, o.h + dy));
			}
		}

		this._crop = { x, y, w, h };
		this.actualizarCajaUI();
		this.sincronizarDimensionesConRecorte();
	}

	terminarArrastre() {
		if (!this._drag) return;
		this._drag = null;
		this.renderizar();
	}

	renderizar() {
		if (!this._img) return;
		const { sx, sy, sw, sh } = this.obtenerRectanguloOrigen();
		const w = Math.max(1, parseInt(this.elAncho.value, 10) || sw);
		const h = Math.max(1, parseInt(this.elAlto.value, 10) || sh);
		const mime = this.elFormato.value;
		const calidad = parseFloat(this.elCalidad.value);

		const canvas = document.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d");
		if (mime === "image/jpeg") {
			ctx.fillStyle = "#ffffff";
			ctx.fillRect(0, 0, w, h);
		}
		ctx.drawImage(this._img, sx, sy, sw, sh, 0, 0, w, h);

		canvas.toBlob(
			(blob) => {
				if (!blob) return;
				if (this._blobUrl) URL.revokeObjectURL(this._blobUrl);
				this._blobUrl = URL.createObjectURL(blob);
				this.elPreview.src = this._blobUrl;
				this.elPreview.style.display = "block";
				const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
				this.elDescargar.href = this._blobUrl;
				this.elDescargar.download = `${this._origName}.${ext}`;
				this.elDescargar.style.display = "inline-flex";
				const ahorro = (((blob.size - this._origSize) / this._origSize) * 100).toFixed(1);
				this.elInfo.textContent = `${this._img.naturalWidth}×${this._img.naturalHeight} (${formatBytes(this._origSize)}) → ${w}×${h} (${formatBytes(blob.size)}, ${ahorro > 0 ? "+" : ""}${ahorro}%)`;
			},
			mime,
			mime === "image/png" ? undefined : calidad
		);
	}
}

customElements.define("conversor-imagen", ConversorImagenModulo);
