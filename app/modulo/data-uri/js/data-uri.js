import { Modulo } from "../../Modulo.js";

export default class DataUriModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "data-uri";
		this._mod_nombre = this._("Generador de Data URI / SVG");
		this.tomaUI = this.tomaUI.bind(this);
		this.desdeArchivo = this.desdeArchivo.bind(this);
		this.desdeSvg = this.desdeSvg.bind(this);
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
		this.elSvg = this.querySelector('[modulo-elemento="svg"]');
		this.elModoSvg = this.querySelector('[modulo-elemento="modo-svg"]');
		this.elDataUri = this.querySelector('[modulo-elemento="data-uri"]');
		this.elCss = this.querySelector('[modulo-elemento="css"]');
		this.elImgTag = this.querySelector('[modulo-elemento="img-tag"]');
		this.elPreview = this.querySelector('[modulo-elemento="preview"]');
		this.elTam = this.querySelector('[modulo-elemento="tamanio"]');

		this.elFile.onchange = this.desdeArchivo;
		this.elSvg.addEventListener("AreaTextoCambio", this.desdeSvg);
		this.elModoSvg.onchange = this.desdeSvg;

		this.elSvg.texto = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\n  <circle cx="32" cy="32" r="28" fill="#2563eb"/>\n  <text x="32" y="38" font-size="22" text-anchor="middle" fill="#fff" font-family="sans-serif">JV</text>\n</svg>`;
		this.desdeSvg();
	}

	mostrarSalida(uri, esImagen = true) {
		this.elDataUri.texto = uri;
		this.elCss.texto = `background-image: url("${uri}");`;
		this.elImgTag.texto = `<img src="${uri}" alt="" />`;
		this.elTam.textContent = `${uri.length.toLocaleString()} chars`;
		if (esImagen) {
			this.elPreview.src = uri;
			this.elPreview.style.display = "block";
		} else {
			this.elPreview.style.display = "none";
		}
	}

	desdeArchivo() {
		const f = this.elFile.files && this.elFile.files[0];
		if (!f) return;
		const reader = new FileReader();
		reader.onload = () => {
			this.mostrarSalida(String(reader.result || ""), (f.type || "").startsWith("image/"));
		};
		reader.readAsDataURL(f);
	}

	desdeSvg() {
		const svg = (this.elSvg.texto || "").trim();
		if (!svg) return;
		if (this.elModoSvg.value === "base64") {
			const b64 = this.util.codificarBase64UTF8(svg);
			this.mostrarSalida(`data:image/svg+xml;base64,${b64}`, true);
		} else {
			const encoded = encodeURIComponent(svg).replace(/'/g, "%27").replace(/"/g, "%22");
			this.mostrarSalida(`data:image/svg+xml;utf8,${encoded}`, true);
		}
	}
}

customElements.define("data-uri", DataUriModulo);
