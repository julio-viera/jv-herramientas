import { Modulo } from "../../Modulo.js"


export default class CamaraModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'camara'
		this._mod_nombre = this._("Camara")

		this.cargar = this.cargar.bind(this)
		this.descargar = this.descargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)

		this.iniciarMedia = this.iniciarMedia.bind(this)
		this.seleccionarMedia = this.seleccionarMedia.bind(this)
		this.capturarImagen = this.capturarImagen.bind(this)
		this.detenerMedia = this.detenerMedia.bind(this)
		this.grabacionIniciar = this.grabacionIniciar.bind(this)
		this.grabacionDetener = this.grabacionDetener.bind(this)

		this._cargado = false
		this._grabacion_chunks = []
		this._grabacion_url = null
	}

	connectedCallback() {
		super.connectedCallback()
	}

	disconnectedCallback() {
		this.detenerMedia()
		if (this._grabacion_url) {
			URL.revokeObjectURL(this._grabacion_url)
			this._grabacion_url = null
		}
		super.disconnectedCallback()
	}

	cargar(app_config, opciones) {
		if (this._cargado){
			this.iniciarMedia()
			return
		}

		super.cargar(app_config, opciones)

		this.cargarIndexDefecto()

		this.addEventListener('ModuloCargado', this.tomaUI)
	}
	descargar() {
		this.detenerMedia()
  }

	tomaUI(){

		this.btn_iniciar_camara = this.querySelector('[modulo-elemento="btn-iniciar-camara"]')
		this.btn_detener_camara = this.querySelector('[modulo-elemento="btn-detener-camara"]')
		this.btn_captura_camara = this.querySelector('[modulo-elemento="btn-captura-camara"]')
		this.video_camara = this.querySelector('[modulo-elemento="video-camara"]')
		this.imagen_camara = this.querySelector('[modulo-elemento="imagen-camara"]')
		this.btn_descargar_imagen_camara = this.querySelector('[modulo-elemento="btn-descargar-imagen-camara"]')
		this.listado_camaras = this.querySelector('[modulo-elemento="listado-camaras"]')
		this.listado_microfonos = this.querySelector('[modulo-elemento="listado-microfonos"]')

		this.grabacion_video = this.querySelector('[modulo-elemento="grabacion-video"]')
		this.btn_descargar_grabacion_video = this.querySelector('[modulo-elemento="btn-descargar-grabacion-video"]')
		this.btn_iniciar_grabacion = this.querySelector('[modulo-elemento="btn-grabar-video-iniciar"]')
		this.btn_detener_grabacion = this.querySelector('[modulo-elemento="btn-grabar-video-detener"]')

		this.btn_iniciar_camara.onclick = this.iniciarMedia
		this.btn_captura_camara.onclick = this.capturarImagen
		this.btn_detener_camara.onclick = this.detenerMedia

		this.btn_iniciar_grabacion.onclick = this.grabacionIniciar
		this.btn_detener_grabacion.onclick = this.grabacionDetener

		this.listado_camaras.addEventListener('change', this.seleccionarMedia)
		this.listado_microfonos.addEventListener('change', this.seleccionarMedia)

		this.util.ocultar(this.btn_detener_grabacion)
		this.util.ocultar(this.btn_detener_camara)
		this.util.mostrar(this.btn_iniciar_camara)

		this.iniciarMedia()
	}


	iniciarMedia(){

		if(!navigator.mediaDevices){
			this.mensaje = this._('No se puede acceder a la Camara.') + ' ' + this._('Compruebe los permisos.')
			return
		}

		navigator.mediaDevices.getUserMedia({
				audio: true,
				video: true
			})
      .then((stream) => {
       	this.stream = stream
        this.video_camara.srcObject = this.stream

        this.mensaje = this._('Camara transmitiendo.')

    		this.util.mostrar(this.btn_detener_camara)
       	this.util.ocultar(this.btn_iniciar_camara)


        navigator.mediaDevices.enumerateDevices()
          .then((devices) => {

        		this.listado_camaras.innerHTML = ''
          	this.listado_microfonos.innerHTML = ''

            devices.forEach((device) => {

              const op = document.createElement('option')
              op.text = device.label
              op.value = device.deviceId

              if(device.kind == 'audioinput'){
              	this.listado_microfonos.add(op)
              }
              else if(device.kind == 'videoinput'){
              	this.listado_camaras.add(op)
              }
              else if(device.kind == 'audiooutput'){
              }
            })
          })
          .catch((er) => {
          	console.error(er)
          	this.mensaje = this._('No se puede obtener Camaras.')
          })

      })
      .catch((er) => {
      	console.error(er)
       	this.mensaje = this._('No se puede acceder a la Camara.')
      })

	}

	seleccionarMedia(){

		this.detenerMedia()

		navigator.mediaDevices.getUserMedia({
				audio: {
					deviceId: { exact: this.listado_microfonos.value }
				},
				video: {
					width: {ideal: 900},
					height: {ideal: 500},
					frameRate: {ideal: 30},
					deviceId: { exact: this.listado_camaras.value }
				}
			})
      .then((stream) => {
       	this.stream = stream
        this.video_camara.srcObject = this.stream

        const opcionCamara = this.listado_camaras.options[this.listado_camaras.selectedIndex]
        this.mensaje = this._('Camara transmitiendo.') + (opcionCamara ? ' ' + opcionCamara.text : '')

    		this.util.mostrar(this.btn_detener_camara)
       	this.util.ocultar(this.btn_iniciar_camara)

      })
      .catch((er) => {
      		console.error(er)
       	this.mensaje = this._('No se puede acceder a la Camara.')
      })

	}

	capturarImagen(){

		this.imagen_camara.width = this.video_camara.videoWidth;
    this.imagen_camara.height = this.video_camara.videoHeight;

    const context = this.imagen_camara.getContext('2d');

    context.drawImage(this.video_camara, 0, 0, this.imagen_camara.width, this.imagen_camara.height);

		const dataURL = this.imagen_camara.toDataURL('image/png');

		this.imagen_camara.src = dataURL

    this.btn_descargar_imagen_camara.href = dataURL;
    this.btn_descargar_imagen_camara.download = 'imagen.png';

	}


	detenerMedia(){
		if(!this.stream) return

		this.util.ocultar(this.btn_detener_camara)
		this.util.mostrar(this.btn_iniciar_camara)

		this.grabacionDetener()

		this.stream.getTracks().forEach((track) => {
			if (track.readyState == 'live') {
				track.stop();
			}
		})
		if (this.video_camara) this.video_camara.srcObject = null
		this.stream = null
	}

	grabacionIniciar(){

		if(!this.stream) return

		this._grabacion_chunks = []
		this.grabacion_media = new MediaRecorder(this.stream)

		this.grabacion_media.ondataavailable = (e) => {
			if (e.data && e.data.size > 0) this._grabacion_chunks.push(e.data)
		}

		this.grabacion_media.onstop = () => {
			const dataBlob = new Blob(this._grabacion_chunks, { type: "video/webm" })
			this._grabacion_chunks = []
			if (this._grabacion_url) URL.revokeObjectURL(this._grabacion_url)
			this._grabacion_url = URL.createObjectURL(dataBlob)
			this.grabacion_video.src = this._grabacion_url
			this.btn_descargar_grabacion_video.href = this._grabacion_url
			this.btn_descargar_grabacion_video.download = this._('Grabación') + ".webm"

			const mb = (dataBlob.size / (1024 * 1024)).toFixed(2)
			this.mensaje = this._('Grabación terminada.') + ' ' + mb + ' MB. ' + dataBlob.type
		}

		this.grabacion_media.onerror = (e) => {
			console.error('Error grabación', e)
			this.mensaje = this._('Error en la Grabación.')
		}

		this.grabacion_media.start()
		this.mensaje = this._('Grabación iniciada.')

		this.util.mostrar(this.btn_detener_grabacion)
		this.util.ocultar(this.btn_iniciar_grabacion)
	}

	grabacionDetener(){
		if(!this.grabacion_media || this.grabacion_media.state === 'inactive') return

		this.grabacion_media.stop()
		this.util.ocultar(this.btn_detener_grabacion)
		this.util.mostrar(this.btn_iniciar_grabacion)
	}

}

customElements.define("ui-camara-modulo", CamaraModulo)
