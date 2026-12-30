import { Modulo } from "../../Modulo.js";

const PALABRAS = [
	"agua", "aire", "aldea", "alto", "amigo", "ancla", "arbol", "arena", "astro", "atlas",
	"azul", "barco", "brisa", "bosque", "bruma", "cable", "campo", "canto", "carta", "cauce",
	"cerro", "cielo", "claro", "clave", "clima", "cobre", "color", "costa", "cuadro", "cumbre",
	"dato", "delta", "disco", "duna", "eco", "esfera", "estela", "faro", "fibra", "firma",
	"flujo", "fondo", "forma", "fuego", "faro", "globo", "grano", "guia", "hielo", "hoja",
	"islote", "jade", "lago", "lanza", "linea", "lira", "llama", "loma", "luna", "mapa",
	"marea", "marco", "monte", "mundo", "nave", "nexo", "nieve", "nodo", "norte", "nube",
	"oasis", "onda", "opalo", "orden", "origen", "panel", "papel", "paso", "pico", "piedra",
	"pista", "plano", "plata", "playa", "pluma", "polvo", "portal", "prado", "pulso", "punto",
	"radio", "raiz", "rango", "rayo", "red", "reloj", "rima", "rio", "roble", "roca",
	"ruta", "salto", "sello", "senda", "señal", "sierra", "sigla", "silo", "solar", "sombra",
	"suelo", "taller", "tecla", "tiempo", "tierra", "torre", "trama", "trazo", "trigo", "valle",
	"vapor", "vela", "viento", "vista", "volcan", "vuelo", "zafiro"
];

function randomInt(max) {
	const arr = new Uint32Array(1);
	const limite = Math.floor(0x100000000 / max) * max;
	let x;
	do {
		crypto.getRandomValues(arr);
		x = arr[0];
	} while (x >= limite);
	return x % max;
}

export default class GeneradorContrasenasModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "generador-contrasenas";
		this._mod_nombre = this._("Generador de Contraseñas");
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
		this.elModo = this.querySelector('[modulo-elemento="modo"]');
		this.elOpcionesClave = this.querySelector('[modulo-elemento="opciones-clave"]');
		this.elOpcionesFrase = this.querySelector('[modulo-elemento="opciones-frase"]');
		this.elLongitud = this.querySelector('[modulo-elemento="longitud"]');
		this.elLongitudVal = this.querySelector('[modulo-elemento="longitud-val"]');
		this.elCantidad = this.querySelector('[modulo-elemento="cantidad"]');
		this.elMay = this.querySelector('[modulo-elemento="mayusculas"]');
		this.elMin = this.querySelector('[modulo-elemento="minusculas"]');
		this.elNum = this.querySelector('[modulo-elemento="numeros"]');
		this.elSim = this.querySelector('[modulo-elemento="simbolos"]');
		this.elSinAmb = this.querySelector('[modulo-elemento="sin-ambiguos"]');
		this.elPalabras = this.querySelector('[modulo-elemento="num-palabras"]');
		this.elSep = this.querySelector('[modulo-elemento="separador"]');
		this.elCapitalizar = this.querySelector('[modulo-elemento="capitalizar"]');
		this.elEntropia = this.querySelector('[modulo-elemento="entropia"]');
		this.elSalida = this.querySelector('[modulo-elemento="salida"]');
		this.elBtnGenerar = this.querySelector('[modulo-elemento="btn-generar"]');

		const actualizarModo = () => {
			const esFrase = this.elModo.value === "passphrase";
			this.elOpcionesClave.style.display = esFrase ? "none" : "flex";
			this.elOpcionesFrase.style.display = esFrase ? "flex" : "none";
			this.generar();
		};

		this.elModo.onchange = actualizarModo;
		this.elLongitud.oninput = () => {
			this.elLongitudVal.textContent = this.elLongitud.value;
			this.generar();
		};
		[this.elCantidad, this.elMay, this.elMin, this.elNum, this.elSim, this.elSinAmb, this.elPalabras, this.elSep, this.elCapitalizar].forEach((el) => {
			el.addEventListener("change", this.generar);
		});
		this.elBtnGenerar.onclick = this.generar;

		actualizarModo();
	}

	generar() {
		this.mensaje = "";
		const cantidad = Math.min(100, Math.max(1, parseInt(this.elCantidad.value, 10) || 1));
		const resultados = [];

		if (this.elModo.value === "passphrase") {
			const numPalabras = Math.min(12, Math.max(3, parseInt(this.elPalabras.value, 10) || 4));
			const sep = this.elSep.value;
			const cap = this.elCapitalizar.checked;
			for (let i = 0; i < cantidad; i++) {
				const parts = [];
				for (let j = 0; j < numPalabras; j++) {
					let w = PALABRAS[randomInt(PALABRAS.length)];
					if (cap) w = w.charAt(0).toUpperCase() + w.slice(1);
					parts.push(w);
				}
				resultados.push(parts.join(sep));
			}
			const bits = (numPalabras * Math.log2(PALABRAS.length)).toFixed(1);
			this.elEntropia.textContent = `${bits} bits (${this.evaluarFuerza(parseFloat(bits))})`;
		} else {
			let charset = "";
			if (this.elMay.checked) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
			if (this.elMin.checked) charset += "abcdefghijklmnopqrstuvwxyz";
			if (this.elNum.checked) charset += "0123456789";
			if (this.elSim.checked) charset += "!@#$%^&*()-_=+[]{}|;:,.<>?/~";
			if (this.elSinAmb.checked) {
				charset = charset.replace(/[0O1lI|`'"]/g, "");
			}
			if (!charset) {
				this.mensaje = this._("Selecciona al menos un conjunto de caracteres.");
				this.elSalida.texto = "";
				this.elEntropia.textContent = "0 bits";
				return;
			}
			const len = Math.min(128, Math.max(4, parseInt(this.elLongitud.value, 10) || 20));
			for (let i = 0; i < cantidad; i++) {
				let pwd = "";
				for (let j = 0; j < len; j++) {
					pwd += charset[randomInt(charset.length)];
				}
				resultados.push(pwd);
			}
			const bits = (len * Math.log2(charset.length)).toFixed(1);
			this.elEntropia.textContent = `${bits} bits (${this.evaluarFuerza(parseFloat(bits))})`;
		}

		this.elSalida.texto = resultados.join("\n");
	}

	evaluarFuerza(bits) {
		if (bits < 40) return this._("Débil");
		if (bits < 60) return this._("Moderada");
		if (bits < 80) return this._("Fuerte");
		return this._("Muy fuerte");
	}
}

customElements.define("generador-contrasenas", GeneradorContrasenasModulo);
