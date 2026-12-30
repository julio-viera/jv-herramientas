import { Modulo } from "../../Modulo.js";
import "../../../componente/diagnostico_json/js/DiagnosticoJson.js";

function escaparCsv(val, delim) {
	const s = val === null || val === undefined ? "" : typeof val === "object" ? JSON.stringify(val) : String(val);
	if (s.includes('"') || s.includes("\n") || s.includes("\r") || s.includes(delim)) {
		return `"${s.replace(/"/g, '""')}"`;
	}
	return s;
}

function jsonADsv(data, delim = ",") {
	const arr = Array.isArray(data) ? data : [data];
	if (!arr.length) return "";
	const headers = [];
	const headerSet = new Set();
	for (const row of arr) {
		if (row && typeof row === "object" && !Array.isArray(row)) {
			for (const k of Object.keys(row)) {
				if (!headerSet.has(k)) {
					headerSet.add(k);
					headers.push(k);
				}
			}
		}
	}
	if (!headers.length) return arr.map((v) => escaparCsv(v, delim)).join("\n");
	const lines = [headers.map((h) => escaparCsv(h, delim)).join(delim)];
	for (const row of arr) {
		const r = row && typeof row === "object" ? row : {};
		lines.push(headers.map((h) => escaparCsv(r[h], delim)).join(delim));
	}
	return lines.join("\n");
}

function parsearDsv(text, delim = ",") {
	const rows = [];
	let row = [];
	let field = "";
	let inQuotes = false;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inQuotes) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else {
					inQuotes = false;
				}
			} else {
				field += ch;
			}
		} else {
			if (ch === '"') inQuotes = true;
			else if (ch === delim) {
				row.push(field);
				field = "";
			} else if (ch === "\n") {
				row.push(field);
				rows.push(row);
				row = [];
				field = "";
			} else if (ch !== "\r") {
				field += ch;
			}
		}
	}
	if (field !== "" || row.length > 0) {
		row.push(field);
		rows.push(row);
	}
	const validas = rows.filter((r) => !(r.length === 1 && r[0] === ""));
	if (!validas.length) return [];
	const headers = validas[0];
	return validas.slice(1).map((r) => {
		const obj = {};
		headers.forEach((h, idx) => {
			obj[h] = r[idx] !== undefined ? r[idx] : "";
		});
		return obj;
	});
}

function jsonAYaml(val, indent = 0) {
	const pad = "  ".repeat(indent);
	if (val === null || val === undefined) return "null";
	if (typeof val === "boolean" || typeof val === "number") return String(val);
	if (typeof val === "string") {
		if (/[:#\n\r"{}[\],&*!|>'"%@`]/.test(val) || val === "" || /^\s|\s$/.test(val) || /^(true|false|null|~)$/i.test(val) || !isNaN(Number(val))) {
			return JSON.stringify(val);
		}
		return val;
	}
	if (Array.isArray(val)) {
		if (!val.length) return "[]";
		return val
			.map((item) => {
				if (item && typeof item === "object") {
					const inner = jsonAYaml(item, indent + 1);
					return `${pad}- ${inner.trimStart()}`;
				}
				return `${pad}- ${jsonAYaml(item, indent + 1)}`;
			})
			.join("\n");
	}
	const keys = Object.keys(val);
	if (!keys.length) return "{}";
	return keys
		.map((k) => {
			const v = val[k];
			if (v && typeof v === "object" && ((Array.isArray(v) && v.length) || (!Array.isArray(v) && Object.keys(v).length))) {
				return `${pad}${k}:\n${jsonAYaml(v, indent + 1)}`;
			}
			return `${pad}${k}: ${jsonAYaml(v, indent + 1)}`;
		})
		.join("\n");
}

function parseYamlEscalar(raw) {
	const s = raw.trim();
	if (s === "" || s === "null" || s === "~") return null;
	if (s === "true") return true;
	if (s === "false") return false;
	if (s === "[]") return [];
	if (s === "{}") return {};
	if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
		if (s.startsWith('"')) {
			try {
				return JSON.parse(s);
			} catch {}
		}
		return s.slice(1, -1);
	}
	if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
	return s;
}

function yamlAJson(text) {
	const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim() !== "" && !l.trim().startsWith("#"));
	if (!lines.length) return null;

	const getIndent = (l) => l.match(/^ */)[0].length;
	let i = 0;

	function parseBlock(minIndent) {
		const isArray = lines[i].trim().startsWith("- ");
		const container = isArray ? [] : {};

		while (i < lines.length) {
			const ind = getIndent(lines[i]);
			if (ind < minIndent) break;
			const trimmed = lines[i].trim();

			if (isArray) {
				if (!trimmed.startsWith("- ")) break;
				const rest = trimmed.slice(2);
				i++;
				if (rest === "" && i < lines.length && getIndent(lines[i]) > ind) {
					container.push(parseBlock(getIndent(lines[i])));
				} else if (/^[^:]+:\s*(.*)$/.test(rest) && !rest.startsWith('"') && !rest.startsWith("'")) {
					const m = rest.match(/^([^:]+):\s*(.*)$/);
					const obj = {};
					obj[m[1].trim()] = m[2] === "" && i < lines.length && getIndent(lines[i]) > ind ? parseBlock(getIndent(lines[i])) : parseYamlEscalar(m[2]);
					while (i < lines.length && getIndent(lines[i]) > ind) {
						const sub = lines[i].trim();
						const sm = sub.match(/^([^:]+):\s*(.*)$/);
						if (!sm) break;
						i++;
						obj[sm[1].trim()] = sm[2] === "" && i < lines.length && getIndent(lines[i]) > ind + 1 ? parseBlock(getIndent(lines[i])) : parseYamlEscalar(sm[2]);
					}
					container.push(obj);
				} else {
					container.push(parseYamlEscalar(rest));
				}
			} else {
				const m = trimmed.match(/^([^:]+):\s*(.*)$/);
				if (!m) break;
				const key = m[1].trim();
				const valStr = m[2];
				i++;
				if (valStr === "" && i < lines.length && getIndent(lines[i]) > ind) {
					container[key] = parseBlock(getIndent(lines[i]));
				} else {
					container[key] = parseYamlEscalar(valStr);
				}
			}
		}
		return container;
	}

	return parseBlock(getIndent(lines[0]));
}

export default class JsonCsvYamlModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "json-csv-yaml";
		this._mod_nombre = this._("Conversor JSON / CSV / YAML");
		this.tomaUI = this.tomaUI.bind(this);
		this.convertir = this.convertir.bind(this);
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
		this.elSalida = this.querySelector('[modulo-elemento="salida"]');
		this.elModo = this.querySelector('[modulo-elemento="modo"]');
		this.elDelim = this.querySelector('[modulo-elemento="delimitador"]');
		this.elDiag = this.querySelector('[modulo-elemento="diagnostico"]');
		this.elBtn = this.querySelector('[modulo-elemento="btn-convertir"]');

		this.elEntrada.addEventListener("AreaTextoCambio", this.convertir);
		this.elModo.onchange = this.convertir;
		this.elDelim.onchange = this.convertir;
		this.elBtn.onclick = this.convertir;

		this.elEntrada.texto = JSON.stringify(
			[
				{ id: 1, nombre: "Ana", rol: "admin", activo: true },
				{ id: 2, nombre: "Luis", rol: "editor", activo: false },
				{ id: 3, nombre: "Sofía", rol: "lector", activo: true }
			],
			null,
			2
		);
		this.convertir();
	}

	convertir() {
		this.mensaje = "";
		const txt = this.elEntrada.texto || "";
		const modo = this.elModo.value;
		const delim = this.elDelim.value === "\\t" ? "\t" : this.elDelim.value;

		const esOrigenJson = modo.startsWith("json-");
		this.elDiag.style.display = esOrigenJson ? "block" : "none";

		if (!txt.trim()) {
			if (esOrigenJson) this.elDiag.evaluar("");
			this.elSalida.texto = "";
			return;
		}

		try {
			if (esOrigenJson) {
				const diag = this.elDiag.evaluar(txt);
				if (!diag.valido) {
					this.elSalida.texto = "";
					this.mensaje = this._("El JSON no es válido.");
					return;
				}
				const data = diag.value;
				if (modo === "json-csv") this.elSalida.texto = jsonADsv(data, delim);
				else if (modo === "json-tsv") this.elSalida.texto = jsonADsv(data, "\t");
				else if (modo === "json-yaml") this.elSalida.texto = jsonAYaml(data);
			} else if (modo === "csv-json") {
				this.elSalida.texto = JSON.stringify(parsearDsv(txt, delim), null, 2);
			} else if (modo === "tsv-json") {
				this.elSalida.texto = JSON.stringify(parsearDsv(txt, "\t"), null, 2);
			} else if (modo === "yaml-json") {
				this.elSalida.texto = JSON.stringify(yamlAJson(txt), null, 2);
			}
		} catch (e) {
			this.mensaje = e.message;
			this.elSalida.texto = "";
		}
	}
}

customElements.define("json-csv-yaml", JsonCsvYamlModulo);
