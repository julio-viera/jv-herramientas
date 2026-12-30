import { Modulo } from "../../Modulo.js";

function parseCampoCron(campo, min, max) {
	const vals = new Set();
	for (const parte of campo.split(",")) {
		const [rango, stepStr] = parte.split("/");
		const step = stepStr ? parseInt(stepStr, 10) : 1;
		if (isNaN(step) || step < 1) throw new Error("Paso inválido: " + parte);

		if (rango === "*") {
			for (let i = min; i <= max; i += step) vals.add(i);
		} else if (rango.includes("-")) {
			const [aStr, bStr] = rango.split("-");
			const a = parseInt(aStr, 10);
			const b = parseInt(bStr, 10);
			if (isNaN(a) || isNaN(b) || a < min || b > max || a > b) {
				throw new Error("Rango inválido: " + parte);
			}
			for (let i = a; i <= b; i += step) vals.add(i);
		} else {
			const v = parseInt(rango, 10);
			if (isNaN(v) || v < min || v > max) {
				throw new Error("Valor fuera de rango: " + parte);
			}
			if (stepStr) {
				for (let i = v; i <= max; i += step) vals.add(i);
			} else {
				vals.add(v);
			}
		}
	}
	return vals;
}

const DIAS_SEM = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function describirCron(p) {
	const [min, hor, dom, mon, dow] = p;
	const parts = [];
	if (min === "*" && hor === "*") parts.push("Cada minuto");
	else if (min.startsWith("*/") && hor === "*") parts.push(`Cada ${min.slice(2)} minutos`);
	else if (min !== "*" && hor === "*") parts.push(`Al minuto ${min} de cada hora`);
	else if (min !== "*" && hor !== "*") parts.push(`A las ${hor.padStart(2, "0")}:${min.padStart(2, "0")}`);
	else parts.push(`Minuto ${min}, hora ${hor}`);

	if (dom !== "*") parts.push(`día ${dom} del mes`);
	if (mon !== "*") parts.push(`en mes ${MESES[parseInt(mon, 10)] || mon}`);
	if (dow !== "*") {
		const d = parseInt(dow, 10);
		parts.push(`los ${!isNaN(d) && DIAS_SEM[d] ? DIAS_SEM[d] : "días de semana " + dow}`);
	}
	return parts.join(", ");
}

function proximasEjecuciones(expr, cantidad = 10) {
	const campos = expr.trim().split(/\s+/);
	if (campos.length !== 5) throw new Error("Una expresión cron estándar debe tener 5 campos.");

	const mins = parseCampoCron(campos[0], 0, 59);
	const hors = parseCampoCron(campos[1], 0, 23);
	const doms = parseCampoCron(campos[2], 1, 31);
	const mons = parseCampoCron(campos[3], 1, 12);
	const dowsRaw = parseCampoCron(campos[4], 0, 7);
	const dows = new Set(Array.from(dowsRaw, (d) => (d === 7 ? 0 : d)));

	const domWild = campos[2] === "*";
	const dowWild = campos[4] === "*";

	const out = [];
	const d = new Date();
	d.setSeconds(0, 0);
	d.setMinutes(d.getMinutes() + 1);

	let iter = 0;
	const maxIter = 525600; // 1 año en minutos
	while (out.length < cantidad && iter < maxIter) {
		iter++;
		const monthOk = mons.has(d.getMonth() + 1);
		if (!monthOk) {
			d.setMonth(d.getMonth() + 1, 1);
			d.setHours(0, 0, 0, 0);
			continue;
		}
		const domOk = doms.has(d.getDate());
		const dowOk = dows.has(d.getDay());
		const diaOk = domWild && dowWild ? true : domWild ? dowOk : dowWild ? domOk : domOk || dowOk;
		if (!diaOk) {
			d.setDate(d.getDate() + 1);
			d.setHours(0, 0, 0, 0);
			continue;
		}
		if (!hors.has(d.getHours())) {
			d.setHours(d.getHours() + 1, 0, 0, 0);
			continue;
		}
		if (mins.has(d.getMinutes())) {
			out.push(new Date(d.getTime()));
		}
		d.setMinutes(d.getMinutes() + 1);
	}
	return out;
}

export default class ParseadorCronModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "parseador-cron";
		this._mod_nombre = this._("Parseador de Cron");
		this.tomaUI = this.tomaUI.bind(this);
		this.evaluar = this.evaluar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elExpr = this.querySelector('[modulo-elemento="expresion"]');
		this.elPreset = this.querySelector('[modulo-elemento="preset"]');
		this.elDesc = this.querySelector('[modulo-elemento="descripcion"]');
		this.elProximas = this.querySelector('[modulo-elemento="proximas"]');

		this.elExpr.addEventListener("input", this.evaluar);
		this.elPreset.onchange = () => {
			if (this.elPreset.value) {
				this.elExpr.value = this.elPreset.value;
				this.evaluar();
			}
		};

		this.evaluar();
	}

	evaluar() {
		const expr = (this.elExpr.value || "").trim();
		if (!expr) {
			this.elDesc.textContent = "";
			this.elProximas.innerHTML = "";
			return;
		}
		try {
			const campos = expr.split(/\s+/);
			if (campos.length !== 5) throw new Error(this._("La expresión debe tener exactamente 5 campos."));
			const fechas = proximasEjecuciones(expr, 10);
			this.elDesc.innerHTML = `<b>${this.util.escaparHTML(describirCron(campos))}</b>`;
			this.elProximas.innerHTML = fechas.length
				? fechas
						.map(
							(f, i) =>
								`<div class="flex-h flex-h-cent-v" style="justify-content:space-between;padding:0.4em 0.7em;border-bottom:1px solid var(--br-sutil);font-family:var(--fuente-mono);">
									<span>#${i + 1}</span>
									<span>${this.util.escaparHTML(f.toLocaleString())}</span>
									<span style="color:var(--fc-suave);font-size:0.85em;">${this.util.escaparHTML(f.toISOString())}</span>
								</div>`
						)
						.join("")
				: `<div style="opacity:0.7;">${this.util.escaparHTML(this._("No se encontraron ejecuciones en los próximos 12 meses."))}</div>`;
		} catch (e) {
			this.elDesc.innerHTML = `<span style="color:#dc2626;font-weight:600;">${this.util.escaparHTML(e.message)}</span>`;
			this.elProximas.innerHTML = "";
		}
	}
}

customElements.define("parseador-cron", ParseadorCronModulo);
