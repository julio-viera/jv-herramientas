
import { Componente } from "../../Componente.js"
import { parseJSONWithLocation } from "../../diagnostico_json/js/DiagnosticoJson.js"

export class VisorJson extends Componente {
	constructor(props) {
		const p_ini = {...props, usar_mensaje: true}
		super(p_ini)

		this.abrir = this.abrir.bind(this)
		this.cerrar = this.cerrar.bind(this)
		this.construirUI = this.construirUI.bind(this)
		this.seleccionarVista = this.seleccionarVista.bind(this)
		this.ajustarVista = this.ajustarVista.bind(this)
		this.buscar = this.buscar.bind(this)
		this.dibujar = this.dibujar.bind(this)
		this.calcularAltura = this.calcularAltura.bind(this);


		this.nodo_ancho	= 250;
		this.campo_alto	= 34;
		this.nodo_separacion_h			 = 90;
		this.nodo_separacion_v			 = 22;
		this.arbol_indentacion = 20;

		this.HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

		this.nodos = {};
		this.nodos_ids = 0;
		this.nodo_raiz_id = null;
		this.map_nodos = {};		// hijo id -> { padre id, indice }
		this.visibles_ids = [];

		this.busqueda_timeout = null;

		this.panel_escala = 1;
		this.panel_pos_x = 60;
		this.panel_pos_y = 60;
		this.moviendo_panel = false;
		this.panel_mouse_x=0;
		this.panel_mouse_y=0;
		this.panel_ini_pos_x=0;
		this.panel_ini_pos_y=0;

		this.busquedas_encontradas = [];	 // [{ nodeId, rowIdx }]
		this.busqueda_indice = -1;

		this._json = null;

		this._abierto = false;
		this._construido = false;
		this._onMouseMove = (e) => {
			if (!this.moviendo_panel) return;
			this.panel_pos_x = this.panel_ini_pos_x + (e.clientX - this.panel_mouse_x);
			this.panel_pos_y = this.panel_ini_pos_y + (e.clientY - this.panel_mouse_y);
			this.aplicarTransformacion();
		};
		this._onMouseUp = () => {
			this.moviendo_panel = false;
			if (this.panel_canvas) this.panel_canvas.classList.remove("grabbing");
		};
		this._listeners_ventana = false;
	}

	connectedCallback() {
		super.connectedCallback()

		this.construirUI(this.props)
		if (!this._listeners_ventana) {
			window.addEventListener("mousemove", this._onMouseMove);
			window.addEventListener("mouseup", this._onMouseUp);
			this._listeners_ventana = true;
		}
	}

	disconnectedCallback() {
		if (this._listeners_ventana) {
			window.removeEventListener("mousemove", this._onMouseMove);
			window.removeEventListener("mouseup", this._onMouseUp);
			this._listeners_ventana = false;
		}
		if (this.busqueda_timeout) {
			clearTimeout(this.busqueda_timeout);
			this.busqueda_timeout = null;
		}
		super.disconnectedCallback()
	}

	construirUI(props){

		if(this._construido) return

		this._cont = this.crear("div", {class: 'contenedor-json-visor'});
		this._cont.innerHTML = this.obtenerHtml();

		this.append(this._cont);
		this._construido = true;

		this.cont_grafo = this._cont.querySelector('[json_visor="cont_grafo"]');
		this.cont_lineas	 = this._cont.querySelector('[json_visor="cont_lineas"]');
		this.panel_canvas	= this._cont.querySelector('[json_visor="panel_canvas"]');
		this.cont_arbol		= this._cont.querySelector('[json_visor="cont_arbol"]');
		this.cont_diagnostico = this._cont.querySelector('[json_visor="cont_diagnostico"]');
		this.cont_zoom_pie	= this._cont.querySelector('[json_visor="cont_zoom_pie"]');
		this.estado_parseo	= this._cont.querySelector('[json_visor="estado_parseo"]');
		this.estado_parseo_texto	= this._cont.querySelector('[json_visor="estado_parseo_texto"]');
		this.conteo_de_nodos = this._cont.querySelector('[json_visor="conteo_de_nodos"]');
		this.indicador_zoom = this._cont.querySelector('[json_visor="indicador_zoom"]');

		this.caja_busqueda	= this._cont.querySelector('[json_visor="caja_busqueda"]');
		this.ambito_busqueda	= this._cont.querySelector('[json_visor="ambito_busqueda"]');
		this.contador_busqueda	= this._cont.querySelector('[json_visor="contador_busqueda"]');


		this.btn_zoom_acercar	= this._cont.querySelector('[json_visor="btn_zoom_acercar"]');
		this.btn_zoom_alejar	= this._cont.querySelector('[json_visor="btn_zoom_alejar"]');
		this.btn_zoom_ajustar_a_vista	= this._cont.querySelector('[json_visor="btn_zoom_ajustar_a_vista"]');
		this.btn_zoom_restablecer	= this._cont.querySelector('[json_visor="btn_zoom_restablecer"]');
		this.btn_expandir_todo	= this._cont.querySelector('[json_visor="btn_expandir_todo"]');
		this.btn_colapsar_todo	= this._cont.querySelector('[json_visor="btn_colapsar_todo"]');
		this.btn_maximizar	= this._cont.querySelector('[json_visor="btn_maximizar"]');
		this.busqueda_siguiente	= this._cont.querySelector('[json_visor="busqueda_siguiente"]');
		this.busqueda_anterior	= this._cont.querySelector('[json_visor="busqueda_anterior"]');
		this.busqueda_limpiar	= this._cont.querySelector('[json_visor="busqueda_limpiar"]');
		this.btn_vista_grafo	= this._cont.querySelector('[json_visor="btn_vista_grafo"]');
		this.btn_vista_arbol	= this._cont.querySelector('[json_visor="btn_vista_arbol"]');

		this.vista_actual= "arbol"; // "grafo" | "arbol"


		this.panel_canvas.addEventListener("mousedown", (e) => {
			if (e.target.closest(".toggle") || e.target.closest(".btn-intercambiar")) return;
			this.moviendo_panel = true;
			this.panel_canvas.classList.add("grabbing");
			this.panel_mouse_x = e.clientX;
			this.panel_mouse_y = e.clientY;
			this.panel_ini_pos_x = this.panel_pos_x;
			this.panel_ini_pos_y = this.panel_pos_y;
		});

		this.panel_canvas.addEventListener("wheel", (e) => {
			e.preventDefault();
			const rect = this.panel_canvas.getBoundingClientRect();
			const mx = e.clientX - rect.left;
		 	const my = e.clientY - rect.top;
			const prevScale = this.panel_escala;
			const delta = -e.deltaY * 0.0015;
			this.panel_escala = Math.min(2.5, Math.max(0.15, this.panel_escala + delta * this.panel_escala));
			this.panel_pos_x = mx - ((mx - this.panel_pos_x) / prevScale) * this.panel_escala;
			this.panel_pos_y = my - ((my - this.panel_pos_y) / prevScale) * this.panel_escala;
			this.aplicarTransformacion();
		}, { passive:false });

		this.btn_zoom_acercar.addEventListener("click", () => { this.panel_escala = Math.min(2.5, this.panel_escala * 1.2); this.aplicarTransformacion(); });
		this.btn_zoom_alejar.addEventListener("click", () => { this.panel_escala = Math.max(0.15, this.panel_escala / 1.2); this.aplicarTransformacion(); });
		this.btn_zoom_ajustar_a_vista.addEventListener("click", this.ajustarVista);
		this.btn_zoom_restablecer.addEventListener("click", () => { this.panel_escala = 1; this.panel_pos_x = 60; this.panel_pos_y = 60; this.aplicarTransformacion(); });
		this.btn_expandir_todo.addEventListener("click", () => this.colapsarTodo(false));
		this.btn_colapsar_todo.addEventListener("click", () => this.colapsarTodo(true));

		this.caja_busqueda.addEventListener("input", () => {
			clearTimeout(this.busqueda_timeout);
			this.busqueda_timeout = setTimeout(this.buscar, 180);
		});
		this.caja_busqueda.addEventListener("keydown", (e) => {
			if (e.key === "Enter") { e.preventDefault(); this.buscarIrResultado(e.shiftKey ? -1 : 1); }
		});
		this.ambito_busqueda.addEventListener("change", this.buscar);
		this.busqueda_anterior.addEventListener("click", () => this.buscarIrResultado(-1));
		this.busqueda_siguiente.addEventListener("click", () => this.buscarIrResultado(1));
		this.busqueda_limpiar.addEventListener("click", () => { this.caja_busqueda.value = ""; this.buscar(); });

		this.btn_vista_grafo.addEventListener("click", () => this.seleccionarVista("grafo"));
		this.btn_vista_arbol.addEventListener("click", () => this.seleccionarVista("arbol"));

		this.btn_maximizar.onclick = (e) => {
			if (this.abierto) this.cerrar();
			else this.abrir();
		}
		this.addEventListener('BaseUIComponenteLightboxCerrar', (e) => {
			this._abierto = false
		})

		this.dibujar();
	}

	abrir(){
		this.abrirLightbox()
		this._abierto = true
	}
	cerrar(){
		this.cerrarLightbox()
		this._abierto = false
	}

	get cadena_json() {
		return this._json;
	}
	set cadena_json(t) {
		this._json = t;
		this.dibujar();
	}

	set configuracion(config = {}){
		this.nodo_ancho	= config.nodo_ancho ?? 250;
		this.campo_alto	= config.campo_alto ??34;
		this.nodo_separacion_h = config.nodo_separacion_h ?? 90;
		this.nodo_separacion_v = config.nodo_separacion_v ?? 22;
		this.arbol_indentacion = config.arbol_indentacion ?? 20;
	}

	get abierto() { return this._abierto }

	get mensajeEstado() {
		return this._mensaje_estado.innerText
	}

	set mensajeEstado(m) {
		if (this._mensaje_estado) this._mensaje_estado.innerText = m
	}

	formatearValor(v){
		if (v === null) return { text:"null", cls:"null" };
		if (typeof v === "boolean") return { text:String(v), cls:"bool" };
		if (typeof v === "number") return { text:String(v), cls:"num" };
		const es_color = this.HEX_RE.test(v);
		return { text: v, cls:"str", es_color };
	}

	construirNodo(value, etiqueta_padre){
		const id = "n" + (this.nodos_ids++);
		const node = { id, filas: [], height:0, x:0, y:0 };
		this.nodos[id] = node;

		if (Array.isArray(value)) {
			if (value.length === 0) {
				node.filas.push({ key: etiqueta_padre ?? "root", tipo:"primitivo", text:"[]", cls:"null" });
			} else {
				node.filas.push({
					key: etiqueta_padre ?? "root", tipo:"array", colapsado:false,
					label: `[${value.length} item${value.length>1?"s":""}]`,
					hijos: value.map(el => this.construirNodo(el, null))
				});
			}
			return id;
		}

		if (value && typeof value === "object") {
			const keys = Object.keys(value);
			if (keys.length === 0) {
				node.filas.push({ key: etiqueta_padre ?? "root", tipo:"primitivo", text:"{}", cls:"null" });
				return id;
			}
			keys.forEach(key => {
				const v = value[key];
				if (Array.isArray(v)) {
					if (v.length === 0) {
						node.filas.push({ key, tipo:"primitivo", text:"[]", cls:"null" });
					} else {
						node.filas.push({
							key, tipo:"array", colapsado:false,
							label:`[${v.length} item${v.length>1?"s":""}]`,
							hijos: v.map(el => this.construirNodo(el, null))
						});
					}
				} else if (v && typeof v === "object") {
					const nk = Object.keys(v);
					if (nk.length === 0) {
						node.filas.push({ key, tipo:"primitivo", text:"{}", cls:"null" });
					} else {
						node.filas.push({
							key, tipo:"object", colapsado:false,
							label:`{${nk.length} key${nk.length>1?"s":""}}`,
							hijos:[ this.construirNodo(v, null) ]
						});
					}
				} else {
					const f = this.formatearValor(v);
					node.filas.push({ key, tipo:"primitivo", text:f.text, cls:f.cls, es_color:f.es_color });
				}
			});
			return id;
		}

		const f = this.formatearValor(value);
		node.filas.push({ key: etiqueta_padre ?? "value", tipo:"primitivo", text:f.text, cls:f.cls, es_color:f.es_color });
		return id;
	}

	calcularAltura(node){
		node.height = node.filas.length * this.campo_alto;
	}

	obtenerHijosVisibles(node){
		let out = [];
		node.filas.forEach(row => {
			if (row.tipo !== "primitivo" && !row.colapsado) out = out.concat(row.hijos);
		});
		return out;
	}

	construirMapaNodos(){
		this.map_nodos = {};
		Object.values(this.nodos).forEach(node => {
			node.filas.forEach((row, idx) => {
				if (row.tipo !== "primitivo") {
					row.hijos.forEach(cid => { this.map_nodos[cid] = { parentId: node.id, rowIndex: idx }; });
				}
			});
		});
	}

	mostrarNodo(id){
		let cur = id;
		if (this.nodos[cur]) this.nodos[cur].nodo_colapsado = false;
		while (this.map_nodos[cur]) {
			const { parentId, rowIndex } = this.map_nodos[cur];
			this.nodos[parentId].filas[rowIndex].colapsado = false;
			this.nodos[parentId].nodo_colapsado = false;
			cur = parentId;
		}
	}


	recalcularVisibilidad(id){
		const node = this.nodos[id];
		const hijos = this.obtenerHijosVisibles(node);
		if (hijos.length === 0) {
			node.hijos_altura = node.height + this.nodo_separacion_v;
		} else {
			let sum = 0;
			hijos.forEach(cid => { sum += this.recalcularVisibilidad(cid); });
			node.hijos_altura = Math.max(node.height + this.nodo_separacion_v, sum);
		}
		return node.hijos_altura;
	}

	posicionarNodo(id, profundidad, top){
		this.visibles_ids.push(id);
		const node = this.nodos[id];
		node.x = profundidad * (this.nodo_ancho + this.nodo_separacion_h);
		const hijos = this.obtenerHijosVisibles(node);
		if (hijos.length === 0) {
			node.y = top + (node.hijos_altura - node.height - this.nodo_separacion_v) / 2;
		} else {
			const hijosTotal = hijos.reduce((s, cid) => s + this.nodos[cid].hijos_altura, 0);
			let childTop = top + Math.max(0, node.hijos_altura - hijosTotal) / 2;
			hijos.forEach(cid => {
				this.posicionarNodo(cid, profundidad + 1, childTop);
				childTop += this.nodos[cid].hijos_altura;
			});
			const first = this.nodos[hijos[0]];
			const last = this.nodos[hijos[hijos.length - 1]];
			const center = (first.y + first.height / 2 + last.y + last.height / 2) / 2;
			node.y = center - node.height / 2;
		}
	}

	reordenarTodo(){
		Object.values(this.nodos).forEach(this.calcularAltura);
		this.reordenar();
	}

	reordenar(){
		this.visibles_ids = [];
		this.recalcularVisibilidad(this.nodo_raiz_id);
		this.posicionarNodo(this.nodo_raiz_id, 0, 0);
	}

	esc(s){
		return String(s).replace(/[&<>"']/g, c => ({
			"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
		}[c]));
	}

	obtenerHtmlCampo(row){
		const kClass = "clave" + (row.busqueda_clave_encontrada ? " encontrado" : "") + (row.busqueda_clave_encontrada && row.es_resultado_busqueda ? " encontrado-actual" : "");
		const vExtra = (row.busqueda_valor_encontrado ? " encontrado" : "") + (row.busqueda_valor_encontrado && row.es_resultado_busqueda ? " encontrado-actual" : "");
		let valueHtml;
		if (row.tipo !== "primitivo") {
			valueHtml = `<span class="valor exp${vExtra}">${this.esc(row.label)}</span>`;
		} else if (row.es_color) {
			valueHtml = `<span class="s-color" style="background:${this.esc(row.text)}"></span><span class="valor str${vExtra}">${this.esc(row.text)}</span>`;
		} else {
			valueHtml = `<span class="valor ${row.cls}${vExtra}" title="${this.esc(row.text)}">${row.cls === 'str' ? '"'+this.esc(row.text)+'"' : this.esc(row.text)}</span>`;
		}
		return { kClass, valueHtml };
	}

	dibujarFila(row, idx){
		const chevron = row.tipo !== "primitivo"
			? `<span class="btn-intercambiar" data-row="${idx}">${row.colapsado ? "+" : "−"}</span>`
			: "";
		const { kClass, valueHtml } = this.obtenerHtmlCampo(row);
		const rowClass = "nodo-fila" + (row.es_resultado_busqueda ? " nodo-fila-encontrada" : "");
		return `<div class="${rowClass}">
				<span class="${kClass}">${this.esc(row.key)}</span><span class="sep_clave_valor">:</span>
				${valueHtml}${chevron}
			</div>`;
	}

	dibujarNodoFilaArbol(nodeId, profundidad){
		const node = this.nodos[nodeId];
		return node.filas.map((row, idx) => this.dibujarFilaArbol(row, nodeId, idx, profundidad)).join("");
	}

	dibujarFilaArbol(row, nodeId, idx, profundidad){
		const pad = profundidad * this.arbol_indentacion;
		const { kClass, valueHtml } = this.obtenerHtmlCampo(row);
		const rowClass = "nodo-fila fila-arbol" + (row.es_resultado_busqueda ? " nodo-fila-encontrada" : "");

		if (row.tipo === "primitivo") {
			return `<div class="${rowClass}" style="padding-left:${pad + 4}px">
					<span class="separador-arbol"></span>
					<span class="${kClass}">${this.esc(row.key)}</span><span class="sep_clave_valor">:</span>
					${valueHtml}
				</div>`;
		}

		const colapsado = !!row.colapsado;
		let html = `<div class="${rowClass}" style="padding-left:${pad + 4}px">
				<span class="intercambiador-arbol" data-node="${nodeId}" data-row="${idx}">${colapsado ? "▶" : "▼"}</span>
				<span class="${kClass}">${this.esc(row.key)}</span><span class="sep_clave_valor">:</span>
				${valueHtml}
			</div>`;

		if (!colapsado) {
			if (row.tipo === "object") {
				html += this.dibujarNodoFilaArbol(row.hijos[0], profundidad + 1);
			} else {
				row.hijos.forEach((cid, i) => { html += this.dibujarElementosDelArbol(cid, i, profundidad + 1); });
			}
		}
		return html;
	}

	dibujarElementosDelArbol(nodeId, index, profundidad){
		const node = this.nodos[nodeId];
		const pad = profundidad * this.arbol_indentacion;

		if (node.filas.length === 1 && node.filas[0].tipo === "primitivo") {
			const row = node.filas[0];
			const vExtra = (row.busqueda_valor_encontrado ? " encontrado" : "") + (row.busqueda_valor_encontrado && row.es_resultado_busqueda ? " encontrado-actual" : "");
			const rowClass = "nodo-fila fila-arbol" + (row.es_resultado_busqueda ? " nodo-fila-encontrada" : "");
			const valueHtml = row.es_color
				? `<span class="s-color" style="background:${this.esc(row.text)}"></span><span class="valor str${vExtra}">${this.esc(row.text)}</span>`
				: `<span class="valor ${row.cls}${vExtra}">${row.cls === 'str' ? '"'+this.esc(row.text)+'"' : this.esc(row.text)}</span>`;
			return `<div class="${rowClass}" style="padding-left:${pad + 4}px">
					<span class="separador-arbol"></span>
					<span class="clave idx">${index}</span><span class="sep_clave_valor">:</span>
					${valueHtml}
				</div>`;
		}

		const colapsado = !!node.nodo_colapsado;
		const label = node.filas.length === 1 ? node.filas[0].label : `{${node.filas.length} keys}`;
		let html = `<div class="nodo-fila fila-arbol" style="padding-left:${pad + 4}px">
				<span class="intercambiador-arbol" data-elnode="${nodeId}">${colapsado ? "▶" : "▼"}</span>
				<span class="clave idx">${index}</span><span class="sep_clave_valor">:</span>
				<span class="valor exp">${this.esc(label)}</span>
			</div>`;

		if (!colapsado) html += this.dibujarNodoFilaArbol(nodeId, profundidad + 1);
		return html;
	}

	vincularIntercambiadoresArbol(){
		this.cont_arbol.querySelectorAll(".intercambiador-arbol[data-row]").forEach(el => {
			el.addEventListener("click", () => {
				const nodeId = el.dataset.node;
				const rowIdx = parseInt(el.dataset.row, 10);
				this.nodos[nodeId].filas[rowIdx].colapsado = !this.nodos[nodeId].filas[rowIdx].colapsado;
				this.reordenar();
				this.dibujarArbol();
			});
		});
		this.cont_arbol.querySelectorAll(".intercambiador-arbol[data-elnode]").forEach(el => {
			el.addEventListener("click", () => {
				const nodeId = el.dataset.elnode;
				this.nodos[nodeId].nodo_colapsado = !this.nodos[nodeId].nodo_colapsado;
				this.dibujarArbol();
			});
		});
	}

	dibujarArbol(){
		this.cont_arbol.innerHTML = this.dibujarNodoFilaArbol(this.nodo_raiz_id, 0);
		this.vincularIntercambiadoresArbol();
	}

	moverScrollArbolBusqueda(){
		const el = this.cont_arbol.querySelector(".nodo-fila-encontrada");
		if (el) el.scrollIntoView({ block: "center", behavior: "smooth" });
	}

	dibujarTodo(){
		let html = "";
		this.visibles_ids.forEach(id => {
			const node = this.nodos[id];
			const hasMatch = node.filas.some(r => r.busqueda_clave_encontrada || r.busqueda_valor_encontrado);
			html += `<div class="cont-nodo${hasMatch ? ' nodo-encontrado' : ''}" data-id="${node.id}" style="width:${this.nodo_ancho}px; transform: translate(${node.x}px, ${node.y}px);">`;
			node.filas.forEach((row, idx) => { html += this.dibujarFila(row, idx); });
			html += `</div>`;
		});
		this.cont_grafo.innerHTML = html;

		let maxX = 0, maxY = 0;
		let svg = "";
		this.visibles_ids.forEach(id => {
			const node = this.nodos[id];
			node.filas.forEach((row, idx) => {
				if (row.tipo === "primitivo" || row.colapsado) return;
				const startX = node.x + this.nodo_ancho;
				const startY = node.y + idx * this.campo_alto + this.campo_alto / 2;
				row.hijos.forEach(cid => {
					const c = this.nodos[cid];
					const endX = c.x;
					const endY = c.y + c.height / 2;
					const midX = (startX + endX) / 2;
					svg += `<path class="linea" d="M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}"/>`;
					const lx = (startX + endX) / 2, ly = (startY + endY) / 2;
					const label = row.key;
					const w = label.length * 6.4 + 10;
					svg += `<rect class="linea-etiqueta-bg" x="${lx - w/2}" y="${ly - 9}" width="${w}" height="16" rx="3"></rect>`;
					svg += `<text class="linea-etiqueta" x="${lx}" y="${ly + 3}" text-anchor="middle">${this.esc(label)}</text>`;
					maxX = Math.max(maxX, c.x + this.nodo_ancho);
					maxY = Math.max(maxY, c.y + c.height);
				});
			});
			maxX = Math.max(maxX, node.x + this.nodo_ancho);
			maxY = Math.max(maxY, node.y + node.height);
		});
		this.cont_lineas.setAttribute("width", maxX + 200);
		this.cont_lineas.setAttribute("height", maxY + 200);
		this.cont_lineas.innerHTML = svg;

		this.conteo_de_nodos.textContent = Object.keys(this.nodos).length + this._(" nodos");
		this.vincularIntercambiadores();
	}

	vincularIntercambiadores(){
		this.cont_grafo.querySelectorAll(".btn-intercambiar").forEach(el => {
			el.addEventListener("click", (e) => {
				e.stopPropagation();
				const card = el.closest(".cont-nodo");
				const id = card.dataset.id;
				const rowIdx = parseInt(el.dataset.row, 10);
				this.nodos[id].filas[rowIdx].colapsado = !this.nodos[id].filas[rowIdx].colapsado;
				this.reordenar();
				this.dibujarTodo();
				this.aplicarTransformacion();
			});
		});
	}

	colapsarTodo(val){
		Object.values(this.nodos).forEach(n => {
			n.nodo_colapsado = val;
			n.filas.forEach(r => { if (r.tipo !== "primitivo") r.colapsado = val; });
		});
		this.reordenar();
		if (this.vista_actual=== "grafo") { this.dibujarTodo(); this.aplicarTransformacion(); }
		else { this.dibujarArbol(); }
	}

	aplicarTransformacion(){
		this.cont_grafo.style.transform = `translate(${this.panel_pos_x}px, ${this.panel_pos_y}px) scale(${this.panel_escala})`;
		this.cont_lineas.style.transform = this.cont_grafo.style.transform;
		this.indicador_zoom.textContent = Math.round(this.panel_escala * 100) + "%";
	}

	ajustarVista(){
		const cards = this.visibles_ids.map(id => this.nodos[id]);
		if (cards.length === 0) return;
		let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
		cards.forEach(n => {
			minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
			maxX = Math.max(maxX, n.x + this.nodo_ancho); maxY = Math.max(maxY, n.y + n.height);
		});
		const w = maxX - minX, h = maxY - minY;
		const pw = this.panel_canvas.clientWidth - 80, ph = this.panel_canvas.clientHeight - 80;
		this.panel_escala = Math.min(pw / w, ph / h, 1.1);
		this.panel_escala = Math.max(this.panel_escala, 0.15);
		this.panel_pos_x = (this.panel_canvas.clientWidth - w * this.panel_escala) / 2 - minX * this.panel_escala;
		this.panel_pos_y = (this.panel_canvas.clientHeight - h * this.panel_escala) / 2 - minY * this.panel_escala;
		this.aplicarTransformacion();
	}


	seleccionarVista(view){
		this.vista_actual= view;
		this.btn_vista_grafo.classList.toggle("activo", view === "grafo");
		this.btn_vista_arbol.classList.toggle("activo", view === "arbol");
		if (this.cont_diagnostico) this.cont_diagnostico.style.display = "none";
		this.panel_canvas.style.display = view === "grafo" ? "" : "none";
		this.cont_arbol.style.display	 = view === "arbol"	? "block" : "none";
		this.cont_zoom_pie.style.display = view === "grafo" ? "flex" : "none";
		if (view === "grafo") {
			this.dibujarTodo();
			this.ajustarVista();
		}
		else {
			this.dibujarArbol();
		}
	}

	validarJson(){
		const texto = this._json ?? "";
		if (!texto.trim()) {
			this.estado_parseo.classList.remove("no_valido");
			this.estado_parseo_texto.textContent = this._("En espera");
			if (this.cont_diagnostico) {
				this.cont_diagnostico.evaluar("");
				this.cont_diagnostico.style.display = "block";
			}
			this.panel_canvas.style.display = "none";
			this.cont_arbol.style.display = "none";
			this.cont_zoom_pie.style.display = "none";
			return { valido: false, vacio: true, value: null };
		}

		try {
			const { value, warnings } = parseJSONWithLocation(texto);
			this.estado_parseo.classList.remove("no_valido");
			this.estado_parseo_texto.textContent = this._("JSON válido") + (warnings.length ? ` (${warnings.length})` : "");
			if (this.cont_diagnostico) this.cont_diagnostico.style.display = "none";
			return { valido: true, vacio: false, value, warnings };
		} catch (err) {
			this.estado_parseo.classList.add("no_valido");
			const loc = err && err.line ? ` (${this._("línea")} ${err.line}, ${this._("columna")} ${err.col})` : "";
			this.estado_parseo_texto.textContent = this._("JSON no válido") + loc;
			if (this.cont_diagnostico) {
				this.cont_diagnostico.evaluar(texto);
				this.cont_diagnostico.style.display = "block";
			}
			this.panel_canvas.style.display = "none";
			this.cont_arbol.style.display = "none";
			this.cont_zoom_pie.style.display = "none";
			return { valido: false, vacio: false, value: null, error: err };
		}
	}

	dibujar(){
		const res = this.validarJson();
		if (!res.valido) {
			this.conteo_de_nodos.textContent = "0" + this._(" nodos");
			return;
		}
		const json_parseado = res.value;
		this.nodos = {};
		this.nodos_ids = 0;
		this.nodo_raiz_id = this.construirNodo(json_parseado, null);
		this.construirMapaNodos();
		this.reordenarTodo();
		this.seleccionarVista(this.vista_actual);
		this.caja_busqueda.value = "";
		this.buscar();
	}

	limpiarBusqueda(){
		Object.values(this.nodos).forEach(n => n.filas.forEach(r => {
			r.busqueda_clave_encontrada = false; r.busqueda_valor_encontrado = false; r.es_resultado_busqueda = false;
		}));
	}

	buscar(){
		const q = this.caja_busqueda.value.trim().toLowerCase();
		this.limpiarBusqueda();
		this.busquedas_encontradas = [];

		if (q) {
			const scope = this.ambito_busqueda.value;
			Object.values(this.nodos).forEach(node => {
				node.filas.forEach((row, idx) => {
					let km = false, vm = false;
					if (scope !== "values" && row.key && row.key.toLowerCase().includes(q)) km = true;
					if (scope !== "keys" && row.tipo === "primitivo" && String(row.text).toLowerCase().includes(q)) vm = true;
					if (km || vm) {
						row.busqueda_clave_encontrada = km; row.busqueda_valor_encontrado = vm;
						this.busquedas_encontradas.push({ nodeId: node.id, rowIdx: idx });
					}
				});
			});
			this.busquedas_encontradas.forEach(m => this.mostrarNodo(m.nodeId));
		}

		this.busqueda_indice = this.busquedas_encontradas.length ? 0 : -1;
		if (this.busqueda_indice >= 0) {
			const m = this.busquedas_encontradas[0];
			this.nodos[m.nodeId].filas[m.rowIdx].es_resultado_busqueda = true;
		}

		this.reordenar();
		this.actualizarVistaActual();
		this.actualizarContadorBusqueda();
		if (this.busqueda_indice >= 0) {
			if (this.vista_actual=== "grafo") this.centrarEnNodo(this.nodos[this.busquedas_encontradas[0].nodeId]);
			else this.moverScrollArbolBusqueda();
		}
	}

	actualizarVistaActual(){
		if (this.vista_actual=== "grafo") this.dibujarTodo();
		else this.dibujarArbol();
	}

	actualizarContadorBusqueda(){
		this.contador_busqueda.textContent = this.busquedas_encontradas.length ? `${this.busqueda_indice + 1}/${this.busquedas_encontradas.length}` : "0/0";
	}

	buscarIrResultado(delta){
		if (!this.busquedas_encontradas.length) return;
		const old = this.busquedas_encontradas[this.busqueda_indice];
		if (old) this.nodos[old.nodeId].filas[old.rowIdx].es_resultado_busqueda = false;
		this.busqueda_indice = (this.busqueda_indice + delta + this.busquedas_encontradas.length) % this.busquedas_encontradas.length;
		const cur = this.busquedas_encontradas[this.busqueda_indice];
		this.nodos[cur.nodeId].filas[cur.rowIdx].es_resultado_busqueda = true;

		this.mostrarNodo(cur.nodeId);
		this.reordenar();
		this.actualizarVistaActual();
		this.actualizarContadorBusqueda();
		if (this.vista_actual=== "grafo") this.centrarEnNodo(this.nodos[cur.nodeId]);
		else this.moverScrollArbolBusqueda();
	}

	centrarEnNodo(node){
		this.panel_escala = Math.max(this.panel_escala, 0.6);
		this.panel_pos_x = this.panel_canvas.clientWidth / 2 - (node.x + this.nodo_ancho / 2) * this.panel_escala;
		this.panel_pos_y = this.panel_canvas.clientHeight / 2 - (node.y + node.height / 2) * this.panel_escala;
		this.aplicarTransformacion();
	}

	obtenerHtml(){
		return `
			<div class="cabecera-json-visor">
				<div>
					<div class="estado_parseo" json_visor="estado_parseo">
						<span class="led"></span>
						<span json_visor="estado_parseo_texto"></span>
					</div>
					<div json_visor="conteo_de_nodos"></div>
				</div>
				<div class="cont_vistas">
					<button class="btn_vistas activo"  json_visor="btn_vista_arbol" data-view="arbol">🌳</button>
					<button class="btn_vistas" json_visor="btn_vista_grafo" data-view="grafo">🕸</button>
				</div>
				<div class="cont-busqueda">
					<input type="text" json_visor="caja_busqueda" class="caja_busqueda" placeholder="🔍" autocomplete="off">
					<span class="contador_busqueda" json_visor="contador_busqueda">0/0</span>
					<button class="icono" json_visor="busqueda_anterior">↑</button>
					<button class="icono"json_visor="busqueda_siguiente">↓</button>
					<button class="icono" json_visor="busqueda_limpiar">✕</button>
					<select json_visor="ambito_busqueda" class="ambito_busqueda">
						<option value="all">${this.esc(this._('Todos'))}</option>
						<option value="keys">${this.esc(this._('Campos'))}</option>
						<option value="values">${this.esc(this._('Valores'))}</option>
					</select>
				</div>
				<div class="cont-acciones">
					<button type="button" json_visor="btn_expandir_todo" title="${this.esc(this._('Expandir todo'))}">⤢</button>
					<button type="button" json_visor="btn_colapsar_todo" title="${this.esc(this._('Colapsar todo'))}">⤡</button>
					<button type="button" json_visor="btn_maximizar" title="${this.esc(this._('Maximizar'))}">🗖</button>
				</div>
		</div>

		<div class="cuerpo-json-visor">
			<ui-diagnostico-json json_visor="cont_diagnostico" style="display: none; width: 100%; overflow: auto;"></ui-diagnostico-json>
			<div class="panel_canvas grabbing" json_visor="panel_canvas" style="">
				<svg class="cont_lineas" json_visor="cont_lineas" width="1130" height="820" style="transform: translate(-84px, 28.2065px) scale(0.932258);"></svg>
				<div json_visor="cont_grafo" class="cont_grafo" style="transform: translate(-84px, 28.2065px) scale(0.932258);"></div>
			</div>
			<div class="cont_arbol" json_visor="cont_arbol"></div>
		</div>

		<div class="cont_zoom_pie" json_visor="cont_zoom_pie" style="display: flex;">
			<button class="icono" json_visor="btn_zoom_alejar">−</button>
			<span class="indicador_zoom" json_visor="indicador_zoom">93%</span>
			<button class="icono" json_visor="btn_zoom_acercar" >+</button>
			<div class="zoom_separador"></div>
			<button class="icono" json_visor="btn_zoom_ajustar_a_vista">⤢</button>
			<button class="icono" json_visor="btn_zoom_restablecer">⟲</button>
		</div>

	`;
	}
}

customElements.define("ui-visor-json", VisorJson)
