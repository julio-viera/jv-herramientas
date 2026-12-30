import { Modulo } from "../../Modulo.js";
import "../../../componente/comparador_texto/js/ComparadorTexto.js";

const mensajes = {
	es: {
		sinArchivo: "Sin archivo",
		pendientes: "Cambios sin guardar",
		descartar: "¿Quieres reemplazar los cambios sin guardar de este panel?",
		errorLectura: "No se pudo abrir el archivo como texto UTF-8.",
		lecturaCancelada: "El panel cambió durante la lectura. Abre el archivo de nuevo para reemplazarlo.",
		copia: "Descarga iniciada.",
		guardado: "Archivo guardado.",
		errorGuardar: "No se pudo guardar en el archivo original. Puedes descargar una copia.",
		errorGuardarComo: "No se pudo guardar en el destino elegido. Puedes descargar una copia.",
		sinGuardarComo: "Este navegador no permite elegir una ubicación de guardado. Puedes descargar una copia.",
		conflicto: "El archivo original cambió fuera del comparador. Ábrelo de nuevo o descarga una copia.",
		sinEscritura: "El navegador abrió el archivo sin acceso de escritura. Puedes descargar una copia.",
		soltarUno: "Suelta un solo archivo de texto por panel.",
		nombre: (lado) => `texto-${lado === 0 ? "a" : "b"}.txt`,
	},
	en: {
		sinArchivo: "No file",
		pendientes: "Unsaved changes",
		descartar: "Replace the unsaved changes in this pane?",
		errorLectura: "Could not open the file as UTF-8 text.",
		lecturaCancelada: "The pane changed while reading. Open the file again to replace it.",
		copia: "Download started.",
		guardado: "File saved.",
		errorGuardar: "Could not save to the original file. You can download a copy.",
		errorGuardarComo: "Could not save to the selected location. You can download a copy.",
		sinGuardarComo: "This browser cannot choose a save location. You can download a copy.",
		conflicto: "The original file changed outside the comparator. Open it again or download a copy.",
		sinEscritura: "The browser opened the file without write access. You can download a copy.",
		soltarUno: "Drop one text file per pane.",
		nombre: (lado) => `text-${lado === 0 ? "a" : "b"}.txt`,
	},
};

export default class ComparadorTextoModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "comparador-texto";
		this._mod_nombre = this._("Comparador de Texto (Diff)");
		this.tomaUI = this.tomaUI.bind(this);
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.addEventListener("ModuloCargado", this.tomaUI, { once: true });
		this.cargarIndexDefecto();
	}

	tomaUI() {
		this.comparador = this.querySelector("ui-comparador-texto");
		this.t = mensajes[this.comparador.lang] ?? mensajes.es;
		this.usarSelectorNativo = typeof window.showOpenFilePicker === "function";
		this.usarSelectorGuardado = typeof window.showSaveFilePicker === "function";
		this.comparador.setTextos(
			"linea 1\nlinea 2\nlinea 3\nlinea 4",
			"linea 1\nlinea DOS\nlinea 3\nlinea 4\nlinea 5"
		);
		this.archivos = [...this.querySelectorAll("[data-panel-archivo]")].map((grupo, lado) => {
			const entrada = grupo.querySelector("input");
			const abrir = grupo.querySelector("[data-abrir]");
			const guardar = grupo.querySelector("[data-guardar]");
			const guardarComo = grupo.querySelector("[data-guardar-como]");
			const descargar = grupo.querySelector("[data-descargar]");
			const nombre = grupo.querySelector("[data-nombre]");
			const estado = grupo.querySelector("[data-estado]");
			abrir.onclick = () => {
				if (!this.usarSelectorNativo) {
					entrada.click();
					return;
				}
				return this.abrirArchivo(lado, async () => {
					let acceso;
					try {
						[acceso] = await window.showOpenFilePicker();
					} catch (error) {
						if (error.name !== "SecurityError") throw error;
						this.usarSelectorNativo = false;
						entrada.click();
						return null;
					}
					return { archivo: await acceso.getFile(), acceso };
				});
			};
			entrada.onchange = () => {
				const archivo = entrada.files[0];
				entrada.value = "";
				if (archivo) this.abrirArchivo(lado, () => ({ archivo }));
			};
			guardar.onclick = () => this.guardarArchivo(lado);
			guardarComo.onclick = () => this.guardarArchivo(lado, true);
			descargar.onclick = () => this.descargarArchivo(lado);
			return { abrir, guardar, guardarComo, nombre, estado, base: this.comparador.getTexto(lado), revision: 0 };
		});
		this.comparador.addEventListener("ComparadorTextoCambio", ({ detail: { lado } }) => {
			this.archivos[lado].revision++;
			this.actualizarArchivo(lado);
		});
		this.archivos.forEach((_, lado) => this.actualizarArchivo(lado));
		this.prepararArrastre();
	}

	prepararArrastre() {
		const buscarPanel = (evento) => {
			const grupo = evento.target.closest("[data-panel-archivo]");
			return grupo ? Number(grupo.dataset.panelArchivo === "B") : this.comparador.ladoDelEvento(evento);
		};
		this.addEventListener("dragover", (evento) => {
			if (!evento.dataTransfer?.types.includes("Files")) return;
			evento.preventDefault();
			const lado = buscarPanel(evento);
			const disponible = lado >= 0 && !this.archivos[lado].ocupado;
			evento.dataTransfer.dropEffect = disponible ? "copy" : "none";
			this.comparador.marcarPanelArrastre(disponible ? lado : -1);
		});
		this.addEventListener("dragleave", (evento) => {
			if (!this.contains(evento.relatedTarget)) this.comparador.marcarPanelArrastre(-1);
		});
		this.addEventListener("drop", (evento) => {
			this.comparador.marcarPanelArrastre(-1);
			const { dataTransfer } = evento;
			if (!dataTransfer?.types.includes("Files")) return;
			evento.preventDefault();
			const lado = buscarPanel(evento);
			if (lado < 0 || this.archivos[lado].ocupado) return;
			if (dataTransfer.files.length !== 1) {
				this.actualizarArchivo(lado, this.t.soltarUno);
				return;
			}
			const archivo = dataTransfer.files[0];
			const item = [...dataTransfer.items].find(({ kind }) => kind === "file");
			this.abrirArchivo(lado, async () => {
				let acceso;
				try {
					acceso = await item?.getAsFileSystemHandle?.();
				} catch {
					// El archivo sigue disponible para lectura si no se concede el acceso nativo.
				}
				return { archivo, acceso };
			});
		});
	}

	actualizarArchivo(lado, aviso = "") {
		const { abrir, guardar, guardarComo, nombre, estado, archivo, base, acceso, ocupado } = this.archivos[lado];
		const pendiente = this.comparador.getTexto(lado) !== base;
		abrir.disabled = Boolean(ocupado);
		guardar.disabled = !acceso || !pendiente || Boolean(ocupado);
		guardar.title = archivo && !acceso ? this.t.sinEscritura : "";
		guardarComo.disabled = Boolean(ocupado);
		guardarComo.title = this.usarSelectorGuardado ? "" : this.t.sinGuardarComo;
		nombre.textContent = archivo || this.t.sinArchivo;
		estado.textContent = [aviso, pendiente ? this.t.pendientes : ""].filter(Boolean).join(" ");
	}

	hayCambios() {
		return this.archivos?.some(({ base }, lado) => base !== this.comparador.getTexto(lado)) ?? false;
	}

	async abrirArchivo(lado, seleccionar) {
		const panel = this.archivos[lado];
		if (panel.ocupado) return;
		const revision = panel.revision;
		panel.ocupado = true;
		this.actualizarArchivo(lado);
		let aviso;
		try {
			const seleccion = await seleccionar();
			if (!seleccion) return;
			const { archivo, acceso } = seleccion;
			if (acceso?.kind === "directory") {
				aviso = this.t.soltarUno;
				return;
			}
			if (!this.isConnected || revision !== panel.revision) {
				aviso = this.t.lecturaCancelada;
				return;
			}
			if (this.comparador.getTexto(lado) !== panel.base && !window.confirm(this.t.descartar)) return;
			const bytes = new Uint8Array(await archivo.arrayBuffer());
			const contenido = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
			if (!this.isConnected || revision !== panel.revision) {
				aviso = this.t.lecturaCancelada;
				return;
			}
			panel.archivo = archivo.name;
			panel.acceso = typeof acceso?.createWritable === "function" ? acceso : null;
			panel.bytesDisco = panel.acceso ? bytes : null;
			panel.salto = contenido.match(/\r\n|\n|\r/)?.[0] ?? "\n";
			panel.bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
			panel.base = contenido.replace(/\r\n?/g, "\n");
			this.comparador.setTexto(lado, panel.base, "archivo");
			if (!panel.acceso) aviso = this.t.sinEscritura;
		} catch (error) {
			if (error.name !== "AbortError") aviso = this.t.errorLectura;
		} finally {
			panel.ocupado = false;
			this.actualizarArchivo(lado, aviso);
		}
	}

	contenidoArchivo(panel, texto) {
		return (panel.bom ? "\ufeff" : "") + texto.replace(/\n/g, panel.salto ?? "\n");
	}

	async guardarArchivo(lado, elegirDestino = false) {
		const panel = this.archivos[lado];
		const texto = this.comparador.getTexto(lado);
		if (panel.ocupado || (!elegirDestino && (!panel.acceso || texto === panel.base))) return;
		if (elegirDestino && !this.usarSelectorGuardado) {
			this.actualizarArchivo(lado, this.t.sinGuardarComo);
			return;
		}
		panel.ocupado = true;
		this.actualizarArchivo(lado);
		let escritura;
		let aviso;
		try {
			const acceso = elegirDestino ? await window.showSaveFilePicker({
				suggestedName: panel.archivo || this.t.nombre(lado),
			}) : panel.acceso;
			escritura = await acceso.createWritable({ mode: "exclusive" });
			if (!elegirDestino) {
				const actual = new Uint8Array(await (await acceso.getFile()).arrayBuffer());
				if (actual.length !== panel.bytesDisco.length || actual.some((byte, i) => byte !== panel.bytesDisco[i])) {
					aviso = this.t.conflicto;
					return;
				}
			}
			const bytes = new TextEncoder().encode(this.contenidoArchivo(panel, texto));
			await escritura.write(bytes);
			await escritura.close();
			escritura = null;
			panel.acceso = acceso;
			if (elegirDestino) panel.archivo = acceso.name;
			panel.bytesDisco = bytes;
			panel.base = texto;
			aviso = this.t.guardado;
		} catch (error) {
			if (error.name !== "AbortError") {
				aviso = elegirDestino ? this.t.errorGuardarComo : this.t.errorGuardar;
			}
		} finally {
			if (escritura) {
				try {
					await escritura.abort();
				} catch {
					// El flujo puede haberse cerrado al fallar la escritura.
				}
			}
			panel.ocupado = false;
			this.actualizarArchivo(lado, aviso);
		}
	}

	descargarArchivo(lado) {
		const panel = this.archivos[lado];
		const texto = this.comparador.getTexto(lado);
		const archivo = new Blob([this.contenidoArchivo(panel, texto)], { type: "text/plain;charset=utf-8" });
		const enlace = document.createElement("a");
		enlace.href = URL.createObjectURL(archivo);
		enlace.download = panel.archivo || this.t.nombre(lado);
		this.append(enlace);
		enlace.click();
		enlace.remove();
		setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
		if (!panel.acceso) panel.base = texto;
		this.actualizarArchivo(lado, this.t.copia);
	}
}

customElements.define("comparador-texto", ComparadorTextoModulo);
