import {
	calcularBloques, calcularPliegues, filaVisible, lineaOriginal, mapearLinea, tramoDistinto,
} from "./diferencias.js";

const textos = {
	es: {
		lados: ["Texto A (Original)", "Texto B (Modificado)"],
		filtros: ["Ignorar espacios", "Ignorar mayúsculas", "Sincronizar desplazamiento"],
		anterior: "Cambio anterior", siguiente: "Cambio siguiente", deshacer: "Deshacer transferencia",
		copiar: "Copiar", pegar: "Pegar", limpiar: "Limpiar", ampliar: "Pantalla completa",
		reducir: "Salir de pantalla completa", aumentar: "Aumentar tamaño del texto",
		disminuir: "Reducir tamaño del texto", portapapeles: "No se pudo acceder al portapapeles.",
		copiado: "Texto copiado.", cambios: "Cambios", ninguno: "Sin diferencias",
		plegar: "Plegar líneas iguales", editar: "Desplegar para editar",
		desplegar: (total) => `Mostrar ${total} líneas plegadas`,
		mapa: "Mapa de diferencias. Haz clic en un bloque o usa las flechas para navegar.",
		resumen: ["Agregadas", "Eliminadas", "Bloques modificados", "Iguales"],
		transferir: (desde, hasta, numero) => `Aplicar cambio ${numero} de ${desde} a ${hasta}`,
	},
	en: {
		lados: ["Text A (Original)", "Text B (Modified)"],
		filtros: ["Ignore whitespace", "Ignore case", "Synchronize scrolling"],
		anterior: "Previous change", siguiente: "Next change", deshacer: "Undo transfer",
		copiar: "Copy", pegar: "Paste", limpiar: "Clear", ampliar: "Full screen",
		reducir: "Exit full screen", aumentar: "Increase text size",
		disminuir: "Decrease text size", portapapeles: "Could not access the clipboard.",
		copiado: "Text copied.", cambios: "Changes", ninguno: "No differences",
		plegar: "Collapse unchanged lines", editar: "Expand to edit",
		desplegar: (total) => `Show ${total} collapsed lines`,
		mapa: "Difference map. Click a block or use the arrow keys to navigate.",
		resumen: ["Added", "Removed", "Modified blocks", "Unchanged"],
		transferir: (desde, hasta, numero) => `Apply change ${numero} from ${desde} to ${hasta}`,
	},
};

const tipos = ["agregado", "eliminado", "modificado", "igual"];
const signos = ["+", "−", "≈", "="];

function crear(etiqueta, clase, texto) {
	const nodo = document.createElement(etiqueta);
	if (clase) nodo.className = clase;
	if (texto !== undefined) nodo.textContent = texto;
	return nodo;
}

export class ComparadorTexto extends HTMLElement {
	constructor() {
		super();
		this.attachShadow({ mode: "open" });
		this.bloques = [];
		this.indice = -1;
		this.ladoActivo = 0;
		this.destinos = [null, null];
		this.tamano = 14;
		this.valores = ["", ""];
		this.expandidos = new Set();
		this.observador = new ResizeObserver(() => this.ajustar());
		this.observadorTema = new MutationObserver(() => this.actualizarPaleta());
	}

	connectedCallback() {
		if (!this.paneles) this.construir();
		this.observador.observe(this.grilla);
		this.observadorTema.observe(this.ownerDocument.documentElement, {
			attributes: true, attributeFilter: ["data-theme"],
		});
		this.actualizarPaleta();
		this.comparar();
	}

	disconnectedCallback() {
		this.observador.disconnect();
		this.observadorTema.disconnect();
		clearTimeout(this.pendiente);
		cancelAnimationFrame(this.fotograma);
		this.fotograma = null;
	}

	boton(texto, accion, etiqueta = texto) {
		const boton = crear("button", "", texto);
		boton.type = "button";
		boton.title = etiqueta;
		boton.setAttribute("aria-label", etiqueta);
		boton.addEventListener("click", accion);
		return boton;
	}

	construir() {
		this.t = textos[this.closest("[lang]")?.lang.split("-")[0]] ?? textos.es;
		const hoja = crear("link");
		hoja.rel = "stylesheet";
		hoja.href = new URL("../css/comparador_texto.css", import.meta.url).href;
		hoja.onload = () => {
			this.actualizarPaleta();
			this.ajustar();
		};

		const barra = crear("div", "barra");
		const opciones = crear("div", "opciones");
		this.filtros = this.t.filtros.map((texto, indice) => {
			const etiqueta = crear("label");
			const casilla = crear("input");
			casilla.type = "checkbox";
			casilla.checked = indice === 2;
			casilla.onchange = () => {
				if (indice < 2) this.comparar();
				else if (casilla.checked) this.sincronizar(this.ladoActivo);
			};
			etiqueta.append(casilla, texto);
			opciones.append(etiqueta);
			return casilla;
		});
		const etiquetaPliegues = crear("label");
		this.plegar = crear("input");
		this.plegar.type = "checkbox";
		this.plegar.onchange = () => {
			this.expandidos.clear();
			if (this.pendiente !== null) this.comparar();
			else this.mostrarPliegues();
		};
		etiquetaPliegues.append(this.plegar, this.t.plegar);
		opciones.append(etiquetaPliegues);
		barra.append(opciones);

		const navegacion = crear("div", "acciones navegacion");
		this.anterior = this.boton("↑", () => this.navegar(-1), this.t.anterior);
		this.siguiente = this.boton("↓", () => this.navegar(1), this.t.siguiente);
		this.indicador = crear("span", "indicador");
		this.indicador.setAttribute("aria-live", "polite");
		this.deshacer = this.boton("↶", () => this.deshacerTransferencia(), this.t.deshacer);
		const pantalla = this.boton("⛶", () => {
			if (document.fullscreenElement === this) document.exitFullscreen();
			else this.requestFullscreen();
		}, this.t.ampliar);
		pantalla.hidden = !document.fullscreenEnabled;
		this.addEventListener("fullscreenchange", () => {
			const etiqueta = document.fullscreenElement === this ? this.t.reducir : this.t.ampliar;
			pantalla.title = etiqueta;
			pantalla.setAttribute("aria-label", etiqueta);
		});
		navegacion.append(this.anterior, this.siguiente, this.indicador, this.deshacer,
			this.boton("A−", () => this.cambiarTamano(-1), this.t.disminuir),
			this.boton("A+", () => this.cambiarTamano(1), this.t.aumentar), pantalla);
		barra.append(navegacion);

		this.grilla = crear("div", "grilla");
		this.canal = crear("div", "canal");
		this.lienzo = crear("canvas");
		this.lienzo.setAttribute("aria-hidden", "true");
		this.canal.append(this.lienzo);
		this.mapa = crear("canvas", "mapa");
		this.mapa.tabIndex = 0;
		this.mapa.title = this.t.mapa;
		this.mapa.setAttribute("aria-label", this.t.mapa);
		this.mapa.addEventListener("click", (evento) => this.saltarDesdeMapa(evento));
		this.mapa.addEventListener("keydown", (evento) => {
			if (evento.key === "ArrowUp" || evento.key === "ArrowDown") {
				evento.preventDefault();
				this.navegar(evento.key === "ArrowUp" ? -1 : 1);
			}
		});
		this.paneles = this.t.lados.map((titulo, lado) => this.crearPanel(titulo, lado));
		this.grilla.append(this.paneles[0].cabecera, this.paneles[1].cabecera,
			this.paneles[0].cuerpo, this.canal, this.paneles[1].cuerpo, this.mapa);

		const pie = crear("div", "pie");
		const resumen = crear("div", "resumen");
		this.resumen = tipos.map((tipo, indice) => {
			const valor = crear("span", "total");
			const signo = crear("span", "signo", signos[indice]);
			signo.setAttribute("aria-hidden", "true");
			const grupo = crear("span", `categoria ${tipo}`);
			grupo.append(signo, valor, this.t.resumen[indice]);
			resumen.append(grupo);
			return valor;
		});
		this.estado = crear("div");
		this.estado.setAttribute("role", "status");
		pie.append(resumen, this.estado);
		this.shadowRoot.append(hoja, barra, this.grilla, pie);
	}

	crearPanel(titulo, lado) {
		const cabecera = crear("div", "cabecera");
		const tituloPanel = crear("label", "titulo", titulo);
		tituloPanel.htmlFor = `editor-${lado}`;
		const cuerpo = crear("div", `cuerpo cuerpo-${lado}`);
		const margen = crear("div", "margen");
		const numeros = crear("pre");
		margen.setAttribute("aria-hidden", "true");
		margen.append(numeros);
		const zona = crear("div", "zona");
		const resaltado = crear("div", "resaltado");
		resaltado.setAttribute("aria-hidden", "true");
		const capa = crear("div");
		resaltado.append(capa);
		const editor = crear("textarea");
		editor.id = tituloPanel.htmlFor;
		editor.wrap = "off";
		editor.spellcheck = false;
		editor.addEventListener("input", () => this.edicion(lado, "edicion"));
		editor.addEventListener("focus", () => { this.ladoActivo = lado; });
		editor.addEventListener("scroll", () => this.desplazar(lado));
		const controlesPliegues = crear("div", "pliegues");
		zona.append(resaltado, editor, controlesPliegues);
		cuerpo.append(margen, zona);

		const acciones = crear("div", "acciones");
		const editar = this.boton(this.t.editar, () => {
			this.plegar.checked = false;
			this.plegar.onchange();
			editor.focus({ preventScroll: true });
		});
		acciones.append(
			editar,
			this.boton(this.t.copiar, async () => {
				try {
					await navigator.clipboard.writeText(this.getTexto(lado));
					this.estado.textContent = this.t.copiado;
				} catch {
					this.estado.textContent = this.t.portapapeles;
				}
			}),
			this.boton(this.t.pegar, async () => {
				try {
					const texto = await navigator.clipboard.readText();
					if (!texto) return;
					if (editor.readOnly) editar.click();
					editor.setRangeText(texto, editor.selectionStart, editor.selectionEnd, "end");
					editor.focus();
					this.edicion(lado, "pegar");
				} catch {
					this.estado.textContent = this.t.portapapeles;
				}
			}),
			this.boton(this.t.limpiar, () => {
				this.setTexto(lado, "", "limpiar");
				editor.focus();
			})
		);
		cabecera.append(tituloPanel, acciones);
		return { cabecera, cuerpo, numeros, resaltado, capa, editor, editar, controlesPliegues, pliegues: [] };
	}

	// API pública: el texto siempre incluye las líneas plegadas.
	getTexto(lado) {
		return this.valores[lado];
	}

	get textos() {
		return [...this.valores];
	}

	ladoDelEvento(evento) {
		const ruta = evento.composedPath();
		return this.paneles.findIndex(({ cuerpo, cabecera }) => ruta.includes(cuerpo) || ruta.includes(cabecera));
	}

	marcarPanelArrastre(lado) {
		if (lado === 0 || lado === 1) this.dataset.destinoArrastre = String(lado);
		else delete this.dataset.destinoArrastre;
	}

	setTextos(a, b) {
		const cambios = [a, b].map((texto, lado) => this.actualizarTexto(lado, texto));
		this.ultimaTransferencia = null;
		this.indice = -1;
		this.expandidos.clear();
		if (this.paneles) this.comparar();
		cambios.forEach((cambio, lado) => { if (cambio) this.notificar(lado, "asignacion"); });
	}

	setTexto(lado, texto, origen = "asignacion") {
		if (!this.actualizarTexto(lado, texto)) return;
		this.ultimaTransferencia = null;
		this.indice = -1;
		this.expandidos.clear();
		if (this.paneles) this.comparar();
		this.notificar(lado, origen);
	}

	actualizarTexto(lado, texto) {
		if (lado !== 0 && lado !== 1) throw new RangeError("El panel debe ser 0 o 1");
		const valor = String(texto).replace(/\r\n?/g, "\n");
		if (this.valores[lado] === valor) return false;
		this.valores[lado] = valor;
		return true;
	}

	notificar(lado, origen) {
		this.dispatchEvent(new CustomEvent("ComparadorTextoCambio", {
			bubbles: true,
			composed: true,
			detail: { lado, texto: this.getTexto(lado), origen },
		}));
	}

	edicion(lado, origen) {
		const { editor } = this.paneles[lado];
		if (editor.readOnly || !this.actualizarTexto(lado, editor.value)) return;
		this.ultimaTransferencia = null;
		this.expandidos.clear();
		this.indice = -1;
		this.deshacer.disabled = true;
		this.paneles.forEach((panel) => { panel.capa.hidden = true; });
		this.canal.hidden = true;
		clearTimeout(this.pendiente);
		this.pendiente = setTimeout(() => this.comparar(), 100);
		this.notificar(lado, origen);
	}

	comparar() {
		clearTimeout(this.pendiente);
		this.pendiente = null;
		const [espacios, mayusculas] = this.filtros.map((casilla) => casilla.checked);
		const normalizar = (linea) => {
			const texto = espacios ? linea.trim().replace(/\s+/g, " ") : linea;
			return mayusculas ? texto.toLowerCase() : texto;
		};
		this.lineas = this.valores.map((valor) => valor ? valor.split("\n") : []);
		this.bloques = calcularBloques(...this.lineas, normalizar);
		this.indice = Math.min(this.indice, this.bloques.length - 1);
		this.mostrarPliegues();
		if (this.filtros[2].checked) this.sincronizar(this.ladoActivo);
	}

	mostrarPliegues() {
		const totales = this.lineas.map((lineas) => lineas.length);
		const regiones = this.plegar.checked ? calcularPliegues(this.bloques, totales) : [];
		const activas = regiones.filter(({ inicio }) => !this.expandidos.has(inicio.join(":")));
		this.paneles.forEach((panel, lado) => {
			const { editor, numeros, editar, controlesPliegues } = panel;
			const lineas = this.lineas[lado];
			const superior = lineaOriginal(editor.scrollTop / (this.altoLinea || 21), panel.pliegues);
			const horizontal = editor.scrollLeft;
			panel.pliegues = [];
			const contenido = [];
			const etiquetas = [];
			const botones = document.createDocumentFragment();
			let cursor = 0;
			const agregarLineas = (fin) => {
				for (; cursor < fin; cursor++) {
					contenido.push(lineas[cursor]);
					etiquetas.push(cursor + 1);
				}
			};
			for (const region of activas) {
				const inicio = region.inicio[lado];
				const fin = region.fin[lado];
				agregarLineas(inicio);
				const fila = contenido.length;
				panel.pliegues.push({ inicio, fin, fila });
				contenido.push("");
				etiquetas.push("…");
				cursor = fin;
				const boton = this.boton(this.t.desplegar(fin - inicio), () => {
					this.expandidos.add(region.inicio.join(":"));
					this.mostrarPliegues();
					editor.focus({ preventScroll: true });
				});
				boton.className = "pliegue";
				boton.style.setProperty("--fila", fila);
				botones.append(boton);
			}
			agregarLineas(lineas.length);
			numeros.textContent = etiquetas.join("\n") || "1";
			controlesPliegues.replaceChildren(botones);
			panel.botonesPliegues = [...controlesPliegues.children];
			editor.readOnly = Boolean(panel.pliegues.length);
			editar.hidden = !editor.readOnly;
			const valor = contenido.join("\n");
			if (valor !== editor.value) editor.value = valor;
			this.mover(lado, filaVisible(superior, panel.pliegues) * (this.altoLinea || 21));
			editor.scrollLeft = horizontal;
		});
		this.renderizar();
	}

	renderizar() {
		const capas = this.paneles.map(({ capa }) => {
			capa.replaceChildren();
			capa.hidden = false;
			return document.createDocumentFragment();
		});

		const controles = document.createDocumentFragment();
		const totales = [0, 0, 0, this.lineas[0].length];
		this.bloques.forEach((bloque, indice) => {
			const largos = bloque.fin.map((fin, lado) => fin - bloque.inicio[lado]);
			bloque.tipo = largos.every(Boolean) ? "modificado" : largos[0] ? "eliminado" : "agregado";
			if (bloque.tipo === "modificado") totales[2]++;
			else if (bloque.tipo === "eliminado") totales[1] += largos[0];
			else totales[0] += largos[1];
			totales[3] -= largos[0];
			bloque.vista = bloque.inicio.map((linea, lado) => filaVisible(linea, this.paneles[lado].pliegues));
			bloque.marcas = capas.map((capa, lado) => {
				const marca = crear("div", `bloque ${bloque.tipo}${largos[lado] ? "" : " vacio"}`);
				marca.style.setProperty("--inicio", bloque.vista[lado]);
				marca.style.setProperty("--largo", largos[lado]);
				capa.append(marca);
				return marca;
			});
			for (let fila = 0; fila < Math.min(...largos); fila++) {
				const [a, b] = this.lineas.map((lineas, lado) => lineas[bloque.inicio[lado] + fila]);
				tramoDistinto(a, b).forEach(([prefijo, cambio], lado) => {
					if (!cambio) return;
					const tramo = crear("div", "tramo");
					tramo.style.setProperty("--fila", fila);
					tramo.append(prefijo, crear("mark", "", cambio));
					bloque.marcas[lado].append(tramo);
				});
			}
			bloque.botones = this.paneles.map((_, lado) => {
				const boton = this.boton(lado === 0 ? "→" : "←",
					() => this.transferir(bloque, lado),
					this.t.transferir(this.t.lados[lado], this.t.lados[1 - lado], indice + 1));
				boton.className = `transferir lado-${lado} ${bloque.tipo}`;
				boton.hidden = true;
				controles.append(boton);
				return boton;
			});
		});
		this.paneles.forEach(({ capa }, lado) => capa.append(capas[lado]));
		this.canal.replaceChildren(this.lienzo, controles);
		this.canal.hidden = false;
		this.botonesVisibles = new Set();
		this.mapaBase = null;
		this.resumen.forEach((elemento, indice) => { elemento.textContent = totales[indice]; });
		this.actualizarNavegacion();
		this.posicionar();
	}

	transferir(bloque, origen) {
		const destino = 1 - origen;
		const editor = this.paneles[destino].editor;
		const inicio = bloque.inicio[destino];
		const fin = bloque.fin[destino];
		const nuevas = this.lineas[origen].slice(bloque.inicio[origen], bloque.fin[origen]);
		const existentes = this.lineas[destino];
		const anterior = this.getTexto(destino);
		const contenido = [...existentes.slice(0, inicio), ...nuevas, ...existentes.slice(fin)].join("\n");
		if (!this.actualizarTexto(destino, contenido)) return;
		this.ultimaTransferencia = { destino, texto: anterior, scroll: editor.scrollTop };
		editor.focus({ preventScroll: true });
		this.indice = -1;
		this.comparar();
		if (!editor.readOnly) {
			const posicion = existentes.slice(0, inicio).reduce((total, linea) => total + linea.length + 1, 0);
			editor.setSelectionRange(posicion, posicion);
		}
		this.notificar(destino, "transferencia");
	}

	deshacerTransferencia() {
		if (!this.ultimaTransferencia) return;
		const { destino, texto, scroll } = this.ultimaTransferencia;
		const { editor } = this.paneles[destino];
		this.actualizarTexto(destino, texto);
		editor.focus({ preventScroll: true });
		this.ultimaTransferencia = null;
		this.comparar();
		this.mover(destino, scroll);
		if (this.filtros[2].checked) this.sincronizar(destino);
		this.posicionar();
		this.notificar(destino, "deshacer");
	}

	actualizarNavegacion() {
		const total = this.bloques.length;
		this.indicador.textContent = total ? `${this.t.cambios} ${this.indice + 1 || "–"} / ${total}` : this.t.ninguno;
		this.anterior.disabled = this.siguiente.disabled = !total;
		this.deshacer.disabled = !this.ultimaTransferencia;
		this.bloques.forEach(({ marcas, botones }, indice) => {
			[...marcas, ...botones].forEach((nodo) => nodo.classList.toggle("activo", indice === this.indice));
		});
	}

	navegar(paso) {
		if (this.pendiente !== null) this.comparar();
		const total = this.bloques.length;
		if (!total) return;
		const indice = this.indice < 0 ? (paso > 0 ? 0 : total - 1) : (this.indice + paso + total) % total;
		this.saltar(indice);
	}

	saltar(indice) {
		this.indice = indice;
		this.paneles.forEach(({ editor }, lado) => {
			this.mover(lado, this.bloques[indice].vista[lado] * this.altoLinea - editor.clientHeight / 3);
		});
		this.actualizarNavegacion();
		this.posicionar();
	}

	cambiarTamano(paso) {
		const lineas = this.paneles.map(({ editor }) => editor.scrollTop / this.altoLinea);
		this.tamano = Math.max(11, Math.min(26, this.tamano + paso));
		this.ajustar();
		this.paneles.forEach((_, lado) => this.mover(lado, lineas[lado] * this.altoLinea));
		this.posicionar();
	}

	ajustar() {
		this.altoLinea = Math.round(this.tamano * 1.5);
		this.grilla.style.setProperty("--linea", `${this.altoLinea}px`);
		this.grilla.style.setProperty("--fuente", `${this.tamano}px`);
		const alto = this.canal.clientHeight;
		this.grilla.style.setProperty("--espacio-final", `${Math.max(8, Math.floor(alto / 2))}px`);
		const escala = window.devicePixelRatio || 1;
		this.lienzo.width = Math.round(this.canal.clientWidth * escala);
		this.lienzo.height = Math.round(alto * escala);
		this.mapa.width = Math.round(this.mapa.clientWidth * escala);
		this.mapa.height = Math.round(this.mapa.clientHeight * escala);
		this.mapaBase = null;
		this.posicionar();
	}

	mover(lado, posicion) {
		const { editor } = this.paneles[lado];
		const anterior = editor.scrollTop;
		editor.scrollTop = posicion;
		if (anterior !== editor.scrollTop) this.destinos[lado] = editor.scrollTop;
	}

	desplazar(lado) {
		const { editor } = this.paneles[lado];
		if (this.destinos[lado] === editor.scrollTop) {
			this.destinos[lado] = null;
		} else {
			this.destinos[lado] = null;
			this.ladoActivo = lado;
			if (this.filtros[2].checked && this.pendiente === null) this.sincronizar(lado);
		}
		this.fotograma ??= requestAnimationFrame(() => this.posicionar());
	}

	sincronizar(lado) {
		if (!this.altoLinea) return;
		const editor = this.paneles[lado].editor;
		const otro = this.paneles[1 - lado].editor;
		if (!editor.scrollTop) {
			this.mover(1 - lado, 0);
			return;
		}
		const centro = (editor.scrollTop + editor.clientHeight / 2 - 8) / this.altoLinea;
		const original = lineaOriginal(centro, this.paneles[lado].pliegues);
		const linea = mapearLinea(original, lado, this.bloques);
		const fila = filaVisible(linea, this.paneles[1 - lado].pliegues);
		this.mover(1 - lado, fila * this.altoLinea + 8 - otro.clientHeight / 2);
	}

	actualizarPaleta() {
		const estilo = getComputedStyle(this.mapa);
		this.paleta = Object.fromEntries(tipos.slice(0, 3).map((tipo) =>
			[tipo, estilo.getPropertyValue(`--color-${tipo}`).trim()]));
		this.tintaMapa = estilo.color;
		this.mapaBase = null;
		this.posicionar();
	}

	bordeVisible(lado, fila, superior) {
		let inicio = 0;
		let fin = this.bloques.length;
		while (inicio < fin) {
			const medio = Math.floor((inicio + fin) / 2);
			const bloque = this.bloques[medio];
			const desde = bloque.vista[lado];
			const antes = superior ? desde + bloque.fin[lado] - bloque.inicio[lado] < fila : desde < fila;
			if (antes) inicio = medio + 1;
			else fin = medio;
		}
		return inicio;
	}

	posicionar() {
		cancelAnimationFrame(this.fotograma);
		this.fotograma = null;
		const ancho = this.canal.clientWidth;
		const alto = this.canal.clientHeight;
		if (!ancho || !alto || !this.altoLinea) return;
		const ctx = this.lienzo.getContext("2d");
		ctx.setTransform(this.lienzo.width / ancho, 0, 0, this.lienzo.height / alto, 0, 0);
		ctx.clearRect(0, 0, ancho, alto);

		const scroll = this.paneles.map(({ editor, numeros, capa, resaltado, controlesPliegues, pliegues, botonesPliegues }) => {
			numeros.style.transform = `translateY(${-editor.scrollTop}px)`;
			capa.style.transform = `translateY(${-editor.scrollTop}px)`;
			controlesPliegues.style.setProperty("--scroll", `${editor.scrollTop}px`);
			botonesPliegues.forEach((boton, indice) => {
				const y = 8 + pliegues[indice].fila * this.altoLinea - editor.scrollTop;
				boton.tabIndex = y + this.altoLinea > 0 && y < editor.clientHeight ? 0 : -1;
			});
			capa.style.setProperty("--desplazamiento-x", `${-editor.scrollLeft}px`);
			resaltado.style.width = `${editor.clientWidth}px`;
			resaltado.style.height = `${editor.clientHeight}px`;
			return editor.scrollTop;
		});

		const primero = Math.min(...scroll.map((y, lado) => this.bordeVisible(lado, (y - 8) / this.altoLinea, true)));
		const ultimo = Math.max(...scroll.map((y, lado) => this.bordeVisible(lado, (y + alto - 8) / this.altoLinea, false)));
		const visibles = new Set();
		for (let indice = primero; indice < ultimo; indice++) {
			const bloque = this.bloques[indice];
			const inicio = scroll.map((y, lado) => 8 + bloque.vista[lado] * this.altoLinea - y);
			const fin = inicio.map((y, lado) => y + (bloque.fin[lado] - bloque.inicio[lado]) * this.altoLinea);
			bloque.botones.forEach((boton, lado) => {
				if (fin[lado] < 0 || inicio[lado] >= alto) return;
				visibles.add(boton);
				if (boton.hidden) boton.hidden = false;
				boton.style.top = `${Math.max(0, Math.min(alto - 22, inicio[lado]))}px`;
			});
			if (Math.max(...fin) < 0 || Math.min(...inicio) > alto) continue;
			const seleccionado = indice === this.indice;
			const color = this.paleta[bloque.tipo];
			ctx.beginPath();
			ctx.moveTo(0, inicio[0]);
			ctx.bezierCurveTo(ancho / 2, inicio[0], ancho / 2, inicio[1], ancho, inicio[1]);
			ctx.lineTo(ancho, Math.max(inicio[1] + 2, fin[1]));
			ctx.bezierCurveTo(ancho / 2, fin[1], ancho / 2, fin[0], 0, Math.max(inicio[0] + 2, fin[0]));
			ctx.closePath();
			ctx.fillStyle = color;
			ctx.globalAlpha = seleccionado ? .34 : .20;
			ctx.fill();
			ctx.strokeStyle = color;
			ctx.globalAlpha = seleccionado ? .85 : .46;
			ctx.stroke();
			ctx.globalAlpha = 1;
		}
		for (const boton of this.botonesVisibles) {
			if (!visibles.has(boton)) boton.hidden = true;
		}
		this.botonesVisibles = visibles;
		this.dibujarMapa();
	}

	marcasMapa(lado, alto) {
		const escala = alto / Math.max(1, this.lineas[lado].length);
		return this.bloques.map(({ inicio, fin, tipo }) => {
			const desde = Math.min(alto - 3, inicio[lado] * escala);
			return { desde, hasta: Math.min(alto, Math.max(desde + 3, fin[lado] * escala)), tipo };
		});
	}

	dibujarMapa() {
		const { clientWidth: ancho, clientHeight: alto } = this.mapa;
		if (!ancho || !alto || !this.mapa.width || !this.mapa.height) return;
		const carril = ancho / 2;
		if (!this.mapaBase) {
			// Los bloques solo cambian con el diff, el tamaño del mapa o el tema.
			const fondo = crear("canvas");
			fondo.width = this.mapa.width;
			fondo.height = this.mapa.height;
			const pintura = fondo.getContext("2d");
			pintura.scale(fondo.width / ancho, fondo.height / alto);
			const marcas = this.paneles.map((_, lado) => this.marcasMapa(lado, alto));
			marcas.forEach((lista, lado) => {
				for (const { desde, hasta, tipo } of lista) {
					pintura.fillStyle = this.paleta[tipo];
					pintura.fillRect(carril * lado + 2, desde, carril - 4, hasta - desde);
				}
			});
			this.mapaBase = { fondo, marcas };
		}

		const ctx = this.mapa.getContext("2d");
		ctx.resetTransform();
		ctx.clearRect(0, 0, this.mapa.width, this.mapa.height);
		ctx.drawImage(this.mapaBase.fondo, 0, 0);
		ctx.setTransform(this.mapa.width / ancho, 0, 0, this.mapa.height / alto, 0, 0);
		const tinta = this.tintaMapa;
		this.paneles.forEach(({ editor, pliegues }, lado) => {
			const x = carril * lado;
			const seleccion = this.mapaBase.marcas[lado][this.indice];
			if (seleccion) {
				const { desde, hasta } = seleccion;
				ctx.strokeStyle = tinta;
				ctx.strokeRect(x + 1.5, desde + .5, carril - 3, Math.max(2, hasta - desde - 1));
			}
			const escala = alto / Math.max(1, this.lineas[lado].length);
			const limite = (px) => Math.min(alto, Math.max(0, lineaOriginal((px - 8) / this.altoLinea, pliegues) * escala));
			const superior = Math.min(alto - 4, limite(editor.scrollTop));
			const inferior = limite(editor.scrollTop + editor.clientHeight);
			ctx.strokeStyle = tinta;
			ctx.globalAlpha = .65;
			ctx.strokeRect(x + .5, superior + .5, carril - 1, Math.max(3, inferior - superior - 1));
			ctx.globalAlpha = 1;
		});
	}

	saltarDesdeMapa(evento) {
		if (this.pendiente !== null) this.comparar();
		const rect = this.mapa.getBoundingClientRect();
		const lado = evento.clientX - rect.left < rect.width / 2 ? 0 : 1;
		const y = evento.clientY - rect.top;
		let mejor = -1;
		let distancia = Infinity;
		this.marcasMapa(lado, rect.height).forEach(({ desde, hasta }, indice) => {
			const centro = (desde + hasta) / 2;
			const diferencia = Math.max(0, desde - y, y - hasta) + Math.abs(centro - y) / 10000;
			if (diferencia < distancia) {
				mejor = indice;
				distancia = diferencia;
			}
		});
		if (mejor >= 0) this.saltar(mejor);
	}
}

customElements.define("ui-comparador-texto", ComparadorTexto);
