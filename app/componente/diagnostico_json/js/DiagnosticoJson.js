import { Componente } from "../../Componente.js"
import { Util } from "../../../Util.js"

/**
 * Parser JSON manual con seguimiento exacto de línea y columna,
 * detección de claves duplicadas y mensajes de diagnóstico detallados.
 */
export function parseJSONWithLocation(text) {
	let i = 0, line = 1, col = 1;
	const len = text.length;
	const warnings = [];

	function peek() { return text[i]; }
	function advance() {
		const ch = text[i++];
		if (ch === '\n') { line++; col = 1; } else { col++; }
		return ch;
	}
	function fail(msg, code, atLine, atCol, atIndex) {
		const e = new Error(msg);
		e.jsonError = true;
		e.code = code || 'E-GEN';
		e.line = atLine != null ? atLine : line;
		e.col = atCol != null ? atCol : col;
		e.index = atIndex != null ? atIndex : i;
		throw e;
	}
	function skipWs() {
		while (i < len && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')) advance();
	}
	function isDigit(c) { return c >= '0' && c <= '9'; }
	function isKeywordBoundary(after) {
		return !(after && /[a-zA-Z0-9_$]/.test(after));
	}

	function parseValue() {
		skipWs();
		if (i >= len) fail('Se esperaba un valor, pero el texto terminó ahí.', 'E-EOF');
		const ch = peek();
		if (ch === '{') return parseObject();
		if (ch === '[') return parseArray();
		if (ch === '"') return parseString();
		if (ch === '-' || isDigit(ch)) return parseNumber();
		if (text.startsWith('true', i) && isKeywordBoundary(text[i + 4])) { for (let k = 0; k < 4; k++) advance(); return true; }
		if (text.startsWith('false', i) && isKeywordBoundary(text[i + 5])) { for (let k = 0; k < 5; k++) advance(); return false; }
		if (text.startsWith('null', i) && isKeywordBoundary(text[i + 4])) { for (let k = 0; k < 4; k++) advance(); return null; }
		if (ch === "'") fail('Las cadenas deben ir entre comillas dobles ("), no comillas simples (\').', 'E-QUOTE');
		if (ch === '.') fail('Un número no puede empezar con un punto decimal (usa 0.5 en vez de .5).', 'E-NUM');
		if (ch === ',') fail("Coma inesperada: no hay ningún valor antes de esta ','.", 'E-COMMA');
		if (ch === '}' || ch === ']') fail(`'${ch}' inesperado: no hay ningún valor que cerrar aquí.`, 'E-TOKEN');
		fail(`Token inesperado '${ch}'. Se esperaba un valor: objeto, arreglo, cadena, número, true, false o null.`, 'E-TOKEN');
	}

	function parseObject() {
		const startLine = line, startCol = col;
		advance(); // {
		const obj = {};
		const seenKeys = new Set();
		skipWs();
		if (peek() === '}') { advance(); return obj; }
		while (true) {
			skipWs();
			if (i >= len) fail(`Objeto sin cerrar: falta '}' correspondiente al que abre en línea ${startLine}, columna ${startCol}.`, 'E-UNCLOSED-OBJ', startLine, startCol);
			if (peek() === '}') fail("Coma sobrante antes de '}'. Quita la última coma.", 'E-TRAILING-COMMA');
			if (peek() !== '"') {
				fail(`Se esperaba una clave entre comillas dobles, se encontró '${peek()}'.`, 'E-KEY');
			}
			const key = parseString();
			if (seenKeys.has(key)) {
				warnings.push(`La clave "${key}" está repetida dentro de un mismo objeto (línea ${line}). El último valor sobrescribe a los anteriores.`);
			}
			seenKeys.add(key);
			skipWs();
			if (peek() !== ':') fail(`Se esperaba ':' después de la clave "${key}", se encontró '${peek() === undefined ? 'fin de texto' : peek()}'.`, 'E-COLON');
			advance(); // :
			const value = parseValue();
			obj[key] = value;
			skipWs();
			if (peek() === ',') {
				advance();
				skipWs();
				if (peek() === '}') fail("Coma sobrante antes de '}'. Quita la última coma.", 'E-TRAILING-COMMA');
				continue;
			}
			if (peek() === '}') { advance(); break; }
			fail(`Se esperaba ',' o '}' después del valor, se encontró '${peek() === undefined ? 'fin de texto' : peek()}'.`, 'E-COMMA-OR-BRACE');
		}
		return obj;
	}

	function parseArray() {
		const startLine = line, startCol = col;
		advance(); // [
		const arr = [];
		skipWs();
		if (peek() === ']') { advance(); return arr; }
		while (true) {
			skipWs();
			if (i >= len) fail(`Arreglo sin cerrar: falta ']' correspondiente al que abre en línea ${startLine}, columna ${startCol}.`, 'E-UNCLOSED-ARR', startLine, startCol);
			if (peek() === ']') fail("Coma sobrante antes de ']'. Quita la última coma.", 'E-TRAILING-COMMA');
			const value = parseValue();
			arr.push(value);
			skipWs();
			if (peek() === ',') {
				advance();
				skipWs();
				if (peek() === ']') fail("Coma sobrante antes de ']'. Quita la última coma.", 'E-TRAILING-COMMA');
				continue;
			}
			if (peek() === ']') { advance(); break; }
			fail(`Se esperaba ',' o ']' después del valor, se encontró '${peek() === undefined ? 'fin de texto' : peek()}'.`, 'E-COMMA-OR-BRACKET');
		}
		return arr;
	}

	function parseString() {
		const startLine = line, startCol = col;
		advance(); // "
		let result = '';
		while (true) {
			if (i >= len) fail(`Cadena sin cerrar: falta la comilla de cierre de la cadena que empieza en línea ${startLine}, columna ${startCol}.`, 'E-UNCLOSED-STR', startLine, startCol);
			const ch = text[i];
			if (ch === '"') { advance(); break; }
			if (ch === '\n') fail('Las cadenas no pueden contener saltos de línea sin escapar (usa \\n).', 'E-STR-NEWLINE');
			if (ch.charCodeAt(0) < 0x20) fail('Carácter de control no escapado dentro de una cadena.', 'E-STR-CTRL');
			if (ch === '\\') {
				const escLine = line, escCol = col;
				advance();
				if (i >= len) fail('Secuencia de escape incompleta al final del texto.', 'E-ESCAPE', escLine, escCol);
				const esc = text[i];
				const map = { '"': '"', '\\': '\\', '/': '/', 'b': '\b', 'f': '\f', 'n': '\n', 'r': '\r', 't': '\t' };
				if (esc in map) { result += map[esc]; advance(); }
				else if (esc === 'u') {
					advance();
					let hex = '';
					for (let k = 0; k < 4; k++) {
						if (i >= len || !/[0-9a-fA-F]/.test(text[i])) fail('Secuencia \\u incompleta o inválida (se esperaban 4 dígitos hexadecimales).', 'E-UNICODE', escLine, escCol);
						hex += text[i];
						advance();
					}
					result += String.fromCharCode(parseInt(hex, 16));
				} else {
					fail(`Secuencia de escape inválida '\\${esc}'. Válidas: \\" \\\\ \\/ \\b \\f \\n \\r \\t \\uXXXX.`, 'E-ESCAPE', escLine, escCol);
				}
			} else {
				result += ch;
				advance();
			}
		}
		return result;
	}

	function parseNumber() {
		const start = i;
		const startLine = line, startCol = col;
		if (peek() === '-') advance();
		if (peek() === '0') {
			advance();
		} else if (peek() >= '1' && peek() <= '9') {
			while (i < len && isDigit(peek())) advance();
		} else {
			fail('Número inválido: se esperaba un dígito después del signo.', 'E-NUM', startLine, startCol, start);
		}
		if (peek() === '.') {
			advance();
			if (!isDigit(peek() || '')) fail('Número inválido: se esperaba un dígito después del punto decimal.', 'E-NUM');
			while (i < len && isDigit(peek())) advance();
		}
		if (peek() === 'e' || peek() === 'E') {
			advance();
			if (peek() === '+' || peek() === '-') advance();
			if (!isDigit(peek() || '')) fail('Número inválido: se esperaba un dígito en el exponente.', 'E-NUM');
			while (i < len && isDigit(peek())) advance();
		}
		return Number(text.slice(start, i));
	}

	skipWs();
	if (i >= len) fail('El texto está vacío: no hay ningún valor JSON para analizar.', 'E-EMPTY', 1, 1, 0);
	const value = parseValue();
	skipWs();
	if (i < len) {
		fail(`Contenido inesperado después del valor JSON válido: '${text[i]}'. Un documento JSON solo puede tener un valor raíz.`, 'E-TRAILING-CONTENT');
	}
	return { value, warnings };
}

export function depthOf(v) {
	if (Array.isArray(v)) {
		let max = 0;
		for (let k = 0; k < v.length; k++) max = Math.max(max, depthOf(v[k]));
		return 1 + max;
	}
	if (v && typeof v === 'object') {
		let max = 0;
		for (const val of Object.values(v)) max = Math.max(max, depthOf(val));
		return 1 + max;
	}
	return 0;
}

export function countNodes(v) {
	if (Array.isArray(v)) {
		let total = 1;
		for (let k = 0; k < v.length; k++) total += countNodes(v[k]);
		return total;
	}
	if (v && typeof v === 'object') {
		let total = 1;
		for (const val of Object.values(v)) total += countNodes(val);
		return total;
	}
	return 1;
}

function suggestionFor(code, _) {
	switch (code) {
		case 'E-TRAILING-COMMA': return _('Elimina la coma final antes del cierre.');
		case 'E-COMMA-OR-BRACE': return _('Entre dos propiedades de un objeto va una coma <code>,</code>.');
		case 'E-COMMA-OR-BRACKET': return _('Entre dos elementos de un arreglo va una coma <code>,</code>.');
		case 'E-COLON': return _('Cada clave necesita <code>:</code> antes de su valor, ej: <code>"clave": valor</code>.');
		case 'E-KEY': return _('Las claves de un objeto siempre van entre comillas dobles.');
		case 'E-QUOTE': return _('Reemplaza las comillas simples por comillas dobles.');
		case 'E-UNCLOSED-STR': return _('Agrega la comilla doble de cierre a la cadena.');
		case 'E-UNCLOSED-OBJ': return _("Agrega la llave de cierre '}' que falta.");
		case 'E-UNCLOSED-ARR': return _("Agrega el corchete de cierre ']' que falta.");
		case 'E-NUM': return _('Revisa el formato del número (signo, dígitos, punto decimal, exponente).');
		case 'E-ESCAPE': return _('Usa una secuencia de escape válida dentro de la cadena.');
		case 'E-TRAILING-CONTENT': return _('Un archivo JSON solo puede contener un único valor raíz; borra lo que sobra.');
		case 'E-EMPTY': return _('Escribe o pega contenido JSON en el editor.');
		default: return null;
	}
}

export class DiagnosticoJson extends Componente {
	constructor(props) {
		super(props)
		this._construido = false
		this._cadena = ''
	}

	connectedCallback() {
		super.connectedCallback()
		if (!this._construido) {
			this._wrap = this.crear('div', { class: 'diag-wrap' })
			this.appendChild(this._wrap)
			this._construido = true
			this.renderIdle()
		}
	}

	set cadena_json(texto) {
		this.evaluar(texto)
	}

	get cadena_json() {
		return this._cadena
	}

	renderIdle() {
		if (!this._wrap) return
		this._wrap.innerHTML = `
			<span class="status-pill idle"><span class="dot"></span>${Util.escaparHTML(this._('En espera'))}</span>
			<div class="empty-hint">${Util.escaparHTML(this._('Escribe o pega un JSON para validar su sintaxis, estructura y ubicación exacta de errores.'))}</div>
		`
	}

	evaluar(texto) {
		this._cadena = texto ?? ''
		if (!this._wrap) return { valido: false, value: null, warnings: [], error: null }

		if (!this._cadena.trim()) {
			this.renderIdle()
			const res = { valido: false, vacio: true, value: null, warnings: [], error: null }
			this._emitir(res)
			return res
		}

		try {
			const { value, warnings } = parseJSONWithLocation(this._cadena)
			this.renderSuccess(value, warnings)
			const res = { valido: true, vacio: false, value, warnings, error: null }
			this._emitir(res)
			return res
		} catch (err) {
			if (err && err.jsonError) {
				this.renderError(err, this._cadena)
			} else {
				this._wrap.innerHTML = `
					<span class="status-pill bad"><span class="dot"></span>${Util.escaparHTML(this._('JSON no válido'))}</span>
					<div class="diag"><div class="headline">${Util.escaparHTML(err?.message ?? String(err))}</div></div>
				`
			}
			const res = { valido: false, vacio: false, value: null, warnings: [], error: err }
			this._emitir(res)
			return res
		}
	}

	_emitir(detalle) {
		const ev = new CustomEvent('DiagnosticoJsonResultado', { detail: detalle })
		this.dispatchEvent(ev)
	}

	renderError(err, sourceText) {
		const lines = sourceText.split('\n')
		const targetIdx = Math.max(0, err.line - 1)
		const from = Math.max(0, targetIdx - 1)
		const to = Math.min(lines.length - 1, targetIdx + 1)
		const esc = Util.escaparHTML

		let snippetRows = ''
		for (let n = from; n <= to; n++) {
			const isTarget = n === targetIdx
			const lineText = lines[n] !== undefined ? lines[n] : ''
			snippetRows += `<div class="row${isTarget ? ' target' : ''}"><span class="ln">${n + 1}</span><span class="code">${esc(lineText) || ' '}</span></div>`
			if (isTarget) {
				const caretPos = Math.max(0, err.col - 1)
				const caretLine = ' '.repeat(caretPos) + '^ ' + this._('aquí')
				snippetRows += `<div class="row caretrow"><span class="ln"></span><span class="code">${esc(caretLine)}</span></div>`
			}
		}

		const tip = suggestionFor(err.code, (t) => this._(t))
		this._wrap.innerHTML = `
			<span class="status-pill bad"><span class="dot"></span>${esc(this._('JSON no válido'))}</span>
			<div class="diag">
				<div class="headline">${esc(this._('Error'))} <span class="code">[${esc(err.code)}]</span>: ${esc(err.message)}</div>
				<div class="loc"><span class="arrow">--&gt;</span> ${esc(this._('línea'))} ${err.line}, ${esc(this._('columna'))} ${err.col}</div>
				<div class="snippet">${snippetRows}</div>
				${tip ? `<div class="suggestion"><b>${esc(this._('Sugerencia'))}:</b> ${tip}</div>` : ''}
			</div>
		`
	}

	renderSuccess(value, warnings) {
		const esc = Util.escaparHTML
		const nodeCount = countNodes(value)
		const depth = depthOf(value)
		const rootType = Array.isArray(value)
			? this._('arreglo')
			: (value === null ? 'null' : typeof value === 'object' ? this._('objeto') : typeof value)

		let warnHtml = ''
		if (warnings.length) {
			warnHtml = `<div class="warn-box"><b>${warnings.length} ${esc(this._(warnings.length > 1 ? 'advertencias' : 'advertencia'))}:</b><br>${warnings.map(w => esc(w)).join('<br>')}</div>`
		}

		this._wrap.innerHTML = `
			<span class="status-pill ok"><span class="dot"></span>${esc(this._('JSON válido'))}</span>
			${warnHtml}
			<div class="ok-box">
				<div class="headline">${esc(this._('El documento es JSON válido'))}</div>
				<div class="stats">
					<div class="stat"><div class="n">${esc(rootType)}</div><div class="l">${esc(this._('Tipo raíz'))}</div></div>
					<div class="stat"><div class="n">${nodeCount}</div><div class="l">${esc(this._('Nodos totales'))}</div></div>
					<div class="stat"><div class="n">${depth}</div><div class="l">${esc(this._('Profundidad máx.'))}</div></div>
				</div>
			</div>
		`
	}
}

customElements.define('ui-diagnostico-json', DiagnosticoJson)
