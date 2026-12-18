import { Componente } from "../../Componente.js"

export class AreaTexto extends Componente {
	constructor(props) {
		const p_ini = {...props, usar_mensaje: true}
		super(p_ini)

		this.abrir = this.abrir.bind(this)
		this.cerrar = this.cerrar.bind(this)
		this.construirUI = this.construirUI.bind(this)
		this.cambioTexto = this.cambioTexto.bind(this)
		this.copiarTexto = this.copiarTexto.bind(this)
		this.pegarTexto = this.pegarTexto.bind(this)
		this.limpiarTexto = this.limpiarTexto.bind(this)
		this.actualizarEstadisticas = this.actualizarEstadisticas.bind(this)
		this.actualizarResaltado = this.actualizarResaltado.bind(this)
		this.ponerTamanioFuente = this.ponerTamanioFuente.bind(this)
		this.cargarArchivo = this.cargarArchivo.bind(this)
		this.buscar = this.buscar.bind(this)

		this._abierto = false;
		this._construido = false;
		this._cargando_archivo = false;
		this._blob_url = null;
		this._resaltado_timer = null;
		this._busqueda_pos = 0;
	}

	connectedCallback() {
		super.connectedCallback()

		this.construirUI(this.props)
	}

	disconnectedCallback() {
		if (this._blob_url) {
			URL.revokeObjectURL(this._blob_url)
			this._blob_url = null
		}
		if (this._resaltado_timer) {
			clearTimeout(this._resaltado_timer)
			this._resaltado_timer = null
		}
		if (this._resize_observer) {
			this._resize_observer.disconnect()
			this._resize_observer = null
		}
		super.disconnectedCallback()
	}

	construirUI(props){

		if(this._construido) return

		this.props = props ?? {}

		if(this.props.usar_btn_maximizar == true || this.getAttribute('btn_maximizar') == 'true') this.props.usar_btn_maximizar = true
		else this.props.usar_btn_maximizar = false

		if(this.props.usar_btn_copiar == true || this.getAttribute('btn_copiar') == 'true') this.props.usar_btn_copiar = true
		else this.props.usar_btn_copiar = false

		if(this.props.usar_btn_pegar == true || this.getAttribute('btn_pegar') == 'true') this.props.usar_btn_pegar = true
		else this.props.usar_btn_pegar = false

		if(this.props.usar_btn_limpiar == true || this.getAttribute('btn_limpiar') == 'true') this.props.usar_btn_limpiar = true
		else this.props.usar_btn_limpiar = false

		if(this.props.usar_btn_descargar == true || this.getAttribute('btn_descargar') == 'true') this.props.usar_btn_descargar = true
		else this.props.usar_btn_descargar = false

		this.archivo_descargar = 'texto'
		if(this.props.archivo_descargar && this.props.archivo_descargar.trim() != '') this.archivo_descargar = this.props.archivo_descargar.trim()
		else if(this.getAttribute('archivo_descargar')?.trim()) this.archivo_descargar = this.getAttribute('archivo_descargar').trim()

		if(this.props.usar_mensajes == true || this.getAttribute('usar_mensajes') == 'true') this.props.usar_mensajes = true
		else this.props.usar_mensajes = false

		if(this.props.mostrar_estadisticas == true || this.getAttribute('mostrar_estadisticas') == 'true') this.props.mostrar_estadisticas = true
		else this.props.mostrar_estadisticas = false

		if(this.props.usar_cambiar_tamanio_texto == true || this.getAttribute('usar_cambiar_tamanio_texto') == 'true') this.props.usar_cambiar_tamanio_texto = true
		else this.props.usar_cambiar_tamanio_texto = false

		this.area_titulo = ''
		if(this.props.area_titulo && this.props.area_titulo.trim() != '') this.area_titulo = this.props.area_titulo.trim()
		else if(this.getAttribute('area_titulo')?.trim()) this.area_titulo = this.getAttribute('area_titulo').trim()

		this.area_descripcion = ''
		if(this.props.area_descripcion && this.props.area_descripcion.trim() != '') this.area_descripcion = this.props.area_descripcion.trim()
		else if(this.getAttribute('area_descripcion')?.trim()) this.area_descripcion = this.getAttribute('area_descripcion').trim()

		if(this.props.usar_caja_busqueda == true || this.getAttribute('usar_caja_busqueda') == 'true') this.props.usar_caja_busqueda = true
		else this.props.usar_caja_busqueda = false


		this.btn_maximizar = this.crear("button", { type: "button", class: "areatexto-btn", title: this._('Maximizar'), "aria-label": this._('Maximizar')}, this.crearDeCadena(this._iconos('ui').maximizar))
		this.btn_copiar_texto = this.crear("button", { type: "button", class: "areatexto-btn", title: this._('Copiar'), "aria-label": this._('Copiar')}, this.crearDeCadena(this._iconos('ui').copiar))
		this.btn_pegar_texto = this.crear("button", { type: "button", class: "areatexto-btn", title: this._('Pegar'), "aria-label": this._('Pegar')}, this.crearDeCadena(this._iconos('ui').pegar))
		this.btn_limpiar_texto = this.crear("button", { type: "button", class: "areatexto-btn", title: this._('Limpiar'), "aria-label": this._('Limpiar')}, this.crearDeCadena(this._iconos('ui').limpiar))
		this.btn_descargar_texto = this.crear("a", { class: "areatexto-btn", title: this._('Descargar'), "aria-label": this._('Descargar')}, this.crearDeCadena(this._iconos('ui').descargar))
		this.range_tamanio_texto = this.crear("input", { class: "range-vertical", type: "range", min: 0.5, max: 2.0, step: 0.1, value: 1.0})
		this._texto = this.crear("textarea", { class: 'areatexto-texto' })
		this._mensaje_estado = this.crear("div", { class: "areatexto-mensaje" }, '')
		this._estadisticas = this.crear("div", { class: "areatexto-estadisticas" }, '')
		this._area_titulo = this.crear("div", { class: "areatexto-area-titulo" }, this.area_titulo)
		this._area_descripcion = this.crear("div", { class: "areatexto-area-descripcion" }, this.area_descripcion)
		this.range_tamanio_texto.value = 1.0
		this.input_busqueda = this.crear("input", { class: "areatexto-inp-busqueda", type: "text", placeholder: '🔍'})

		if(!this.props.usar_btn_maximizar) this.btn_maximizar.ocultar()
		if(!this.props.usar_btn_copiar) this.btn_copiar_texto.ocultar()
		if(!this.props.usar_btn_pegar) this.btn_pegar_texto.ocultar()
		if(!this.props.usar_btn_limpiar) this.btn_limpiar_texto.ocultar()
		if(!this.props.usar_btn_descargar) this.btn_descargar_texto.ocultar()
		if(!this.props.usar_mensajes) this._mensaje_estado.ocultar()
		if(!this.props.mostrar_estadisticas) this._estadisticas.ocultar()
		if(!this.area_titulo) this._area_titulo.ocultar()
		if(!this.area_descripcion) this._area_descripcion.ocultar()
		if(!this.props.usar_cambiar_tamanio_texto) this.range_tamanio_texto.ocultar()


		this._cont_busqueda = this.crear("div", {class: 'areatexto-caja-busqueda'}, [this.input_busqueda])
		if(!this.props.usar_caja_busqueda) this._cont_busqueda.ocultar()


		this._cont_cabecera = this.crear("div", {class: 'areatexto-cabecera'}, [this._area_titulo, this._area_descripcion, this._cont_busqueda])
		this._cont_botones = this.crear("div", {class: 'areatexto-cont-botones'}, [this.btn_maximizar, this.btn_copiar_texto, this.btn_pegar_texto, this.btn_limpiar_texto, this.btn_descargar_texto, this.range_tamanio_texto])
		this._cont_mensaje = this.crear("div", {class: 'areatexto-cont-mensaje'}, [this._mensaje_estado])
		this._cont_estadisticas = this.crear("div", {class: 'areatexto-cont-estadisticas'}, [this._estadisticas])
		this._area_fondo_color = this.crear("div", {class: 'areatexto-fondo-color'})
		this._cont_conteo_lineas = this.crear("div", {class: 'areatexto-cont-conteo-lineas'}, ' ')
		this._cont_area = this.crear("div", {class: 'areatexto-cont-area'}, [this._cont_conteo_lineas, this._area_fondo_color, this._texto])
		this._cont_texto = this.crear("div", {class: 'areatexto-cont-texto'}, [this._cont_botones, this._cont_area])

		this.append(this._cont_cabecera, this._cont_texto, this._estadisticas, this._cont_mensaje)
		this._construido = true

		this.btn_maximizar.onclick = (e) => {
			if (this.abierto) this.cerrar();
			else this.abrir();
		}
		this.addEventListener('BaseUIComponenteLightboxCerrar', (e) => {
			this._abierto = false
		})

		this.btn_copiar_texto.onclick = this.copiarTexto
		this.btn_pegar_texto.onclick = this.pegarTexto
		this.btn_limpiar_texto.onclick = this.limpiarTexto
		this._texto.addEventListener('input', this.cambioTexto)
		this._texto.addEventListener('change', this.cambioTexto)
		this._texto.addEventListener('scroll', (e) => {
			this._area_fondo_color.scrollTop = this._texto.scrollTop;
			this._cont_conteo_lineas.scrollTop = this._texto.scrollTop;
			let left = this._texto.scrollLeft
			if(left < 10) left = 0
			this._texto.scrollLeft = left;
			this._area_fondo_color.scrollLeft = left;
		})

		this._texto.addEventListener('dragover', (e) => {
			e.preventDefault();
		})

		this._texto.addEventListener('drop', (e) => {
			e.preventDefault();

			const archivos = e.dataTransfer.files;

      if (archivos.length > 0) {
      	this.cargarArchivo(archivos[0])
      }
		})

		this._resize_observer = new ResizeObserver((entries) => {
		  for (const entry of entries) {
					const espacio = entry.target.getBoundingClientRect()
					this._area_fondo_color.style.width = espacio.width + 'px'
					this._area_fondo_color.style.height = espacio.height + 'px'
		  }
		});
		this._resize_observer.observe(this._texto);

		this.range_tamanio_texto.addEventListener('input', (e) => {
			this.ponerTamanioFuente(this.range_tamanio_texto.value)
		});

		this.input_busqueda.addEventListener('keydown', (e) => {
			if (e.keyCode == 13 || e.which == 13) {
				const tx = this.input_busqueda.value.trim();
				if (tx == '') return;
				this.buscar(tx);
			}
		});

	}

	abrir(){
		this.abrirLightbox()
		this._abierto = true
	}
	cerrar(){
		this.cerrarLightbox()
		this._abierto = false
	}

	get texto() {
		return this._texto.value
	}
	set texto(t) {
		this._texto.value = t
		this._texto.dispatchEvent(new Event('change'))
	}

	get abierto() { return this._abierto }

	get mensajeEstado() {
		return this._mensaje_estado.innerText
	}

	set mensajeEstado(m) {
		if (this._mensaje_estado) this._mensaje_estado.innerText = m
	}

	cambioTexto(){

		this.mensajeEstado = ''

		if (this._blob_url) {
			URL.revokeObjectURL(this._blob_url)
			this._blob_url = null
		}
		const data = this._texto.value
		const blob = new Blob([data], { type: 'text/plain' })
		this._blob_url = URL.createObjectURL(blob)
		this.btn_descargar_texto.setAttribute('href', this._blob_url)
		this.btn_descargar_texto.setAttribute('download', this.archivo_descargar + '.txt')

		const ev = new Event('AreaTextoCambio');
		ev.areatexto = this;
		this.dispatchEvent(ev);

		this.actualizarEstadisticas()
		if (this._resaltado_timer) clearTimeout(this._resaltado_timer)
		if (data.length > 20000) {
			this._resaltado_timer = setTimeout(this.actualizarResaltado, 80)
		} else {
			this.actualizarResaltado()
		}
	}

	actualizarEstadisticas(){
		if(!this.props.mostrar_estadisticas) return

		const sin_espacios = this._texto.value.trim()
		if(sin_espacios == '') {
			this._estadisticas.textContent = ''
			return
		}

		const palabras = sin_espacios.split(/\s+/).length
		const lineas = this._texto.value.split(/\n/).length
		const caracteres = this._texto.value.length
		const encoder = new TextEncoder();
		const byteArray = encoder.encode(this._texto.value);
		const bytes = byteArray.length;
		const bk = bytes / 1024;
		const bm = bytes / 1024 / 1024;

		let est = this._('Cantidad de carácteres') + " " + caracteres + " | "
		est += this._('Cantidad de palabras') + " " + palabras + " | "
		est += this._('Cantidad de lineas') + " " + lineas + " | "
		est += this._('Peso') + " " + bk.toFixed(2) + "KB " + (bm > 1.0 ? bm.toFixed(4) + "MB" : '')

		this._estadisticas.textContent = est
	}

	actualizarResaltado(){
		const lines = this._texto.value.split('\n');
		let max_largo = 0;

		for (let i = 0; i < lines.length; i++) {
			if (lines[i].length > max_largo) max_largo = lines[i].length
		}

		this._area_fondo_color.innerHTML = '';
		this._cont_conteo_lineas.innerHTML = '';

		const fragFondo = document.createDocumentFragment()
		const fragLineas = document.createDocumentFragment()

		for (let idx = 0; idx < lines.length; idx++) {
			const contador = idx + 1
			const clase = (contador % 2 === 0) ? 'par' : 'impar'
			const texto = lines[idx].padEnd(max_largo, "\u00a0")

			const nodo = document.createElement('span')
			nodo.className = "areatexto-fondo-color-linea areatexto-fondo-color-linea-" + clase
			nodo.textContent = texto || '\u00a0'
			fragFondo.appendChild(nodo)
			fragFondo.appendChild(document.createElement('br'))

			const clinea = document.createElement('span')
			clinea.className = "areatexto-fondo-color-numero-linea areatexto-fondo-color-numero-linea-" + clase
			clinea.textContent = String(contador)
			fragLineas.appendChild(clinea)
			fragLineas.appendChild(document.createElement('br'))
		}

		this._area_fondo_color.appendChild(fragFondo)
		this._cont_conteo_lineas.appendChild(fragLineas)
	}

	ponerTamanioFuente(tamanio){
		this._cont_area.style.fontSize = tamanio + 'em'
	}

	buscar(texto){
		const contenido = this._texto.value
		if (!contenido || !texto) return
		const lowerContenido = contenido.toLowerCase()
		const lowerTexto = texto.toLowerCase()
		let pos = lowerContenido.indexOf(lowerTexto, this._busqueda_pos)
		if (pos === -1) pos = lowerContenido.indexOf(lowerTexto, 0)
		if (pos === -1) {
			this.mensajeEstado = this._('No hay resultados.')
			return
		}
		this._busqueda_pos = pos + texto.length
		this._texto.focus()
		this._texto.setSelectionRange(pos, pos + texto.length)
	}

	cargarArchivo(arch){

		if(!arch || this._cargando_archivo) return

		const reg = new RegExp("^(image|video|audio)");
		if(reg.test(arch.type)){
			this.mensajeEstado = this._('Tipo de archivo no soportado.')
			return
		}

		if(arch.size >= 67108864){  // 64MB
			this.mensajeEstado = this._('El archivo es muy grande.')
			return
		}

		const reader = new FileReader();

		this.mensajeEstado = this._('Cargando');
		this._cargando_archivo = true;
		reader.onload = () => {
			this._cargando_archivo = false;
		 	this._texto.value = reader.result;
			this._texto.dispatchEvent(new Event('change'))
		};
		reader.onerror = () => {
			this._cargando_archivo = false;
			this.mensajeEstado = this._('No se pudo leer el archivo.');
			return
		};
		reader.readAsText(arch);
	}

	pegarTexto(){
		this.pegarDelPortapapeles(this._texto, {
			notificar: (m) => { this.mensajeEstado = m }
		})
	}

	copiarTexto(){
		if(!this._texto.value) return
		this.copiarAlPortapapeles(this._texto.value, {
			notificar: (m) => { this.mensajeEstado = m }
		})
	}

	limpiarTexto(){
		this._texto.value = ''
		this._busqueda_pos = 0
		this.cambioTexto()
		const ev = new Event('AreaTextoLimpio');
		ev.area_texto = this;
		this.dispatchEvent(ev);
	}
}

customElements.define("ui-area-texto", AreaTexto)
