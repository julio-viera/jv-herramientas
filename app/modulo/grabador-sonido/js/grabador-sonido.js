import { Modulo } from "../../Modulo.js";

function formatearTiempo(seg) {
	const s = Math.max(0, Math.floor(seg));
	const m = Math.floor(s / 60);
	const r = s % 60;
	return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function formatBytes(b) {
	if (b < 1024) return b + " B";
	if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
	return (b / (1024 * 1024)).toFixed(2) + " MB";
}

function elegirMimeAudio() {
	if (typeof MediaRecorder === "undefined") return "";
	const candidatos = [
		"audio/webm;codecs=opus",
		"audio/webm",
		"audio/ogg;codecs=opus",
		"audio/mp4"
	];
	for (const m of candidatos) {
		if (MediaRecorder.isTypeSupported(m)) return m;
	}
	return "";
}

export default class GrabadorSonidoModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "grabador-sonido";
		this._mod_nombre = this._("Grabador y Reproductor de Sonido");

		this.tomaUI = this.tomaUI.bind(this);
		this.iniciarGrabacion = this.iniciarGrabacion.bind(this);
		this.pausarReanudar = this.pausarReanudar.bind(this);
		this.detenerGrabacion = this.detenerGrabacion.bind(this);
		this.dibujarOnda = this.dibujarOnda.bind(this);
		this.renderLista = this.renderLista.bind(this);

		this._mediaRecorder = null;
		this._stream = null;
		this._audioCtx = null;
		this._analyser = null;
		this._raf = null;
		this._chunks = [];
		this._timer = null;
		this._segGrabados = 0;
		this._clips = [];
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	descargar() {
		this.limpiarRecursosGrabacion();
	}

	disconnectedCallback() {
		this.limpiarRecursosGrabacion();
		super.disconnectedCallback();
	}

	limpiarRecursosGrabacion() {
		if (this._timer) {
			clearInterval(this._timer);
			this._timer = null;
		}
		if (this._raf) {
			cancelAnimationFrame(this._raf);
			this._raf = null;
		}
		if (this._stream) {
			this._stream.getTracks().forEach((t) => t.stop());
			this._stream = null;
		}
		if (this._audioCtx) {
			this._audioCtx.close().catch(() => {});
			this._audioCtx = null;
		}
		this._analyser = null;
	}

	tomaUI() {
		this.elBtnGrabar = this.querySelector('[modulo-elemento="btn-grabar"]');
		this.elBtnPausa = this.querySelector('[modulo-elemento="btn-pausa"]');
		this.elBtnDetener = this.querySelector('[modulo-elemento="btn-detener"]');
		this.elTiempo = this.querySelector('[modulo-elemento="tiempo"]');
		this.elEstado = this.querySelector('[modulo-elemento="estado"]');
		this.elCanvas = this.querySelector('[modulo-elemento="onda"]');
		this.elAudio = this.querySelector('[modulo-elemento="reproductor"]');
		this.elArchivo = this.querySelector('[modulo-elemento="archivo"]');
		this.elVelocidad = this.querySelector('[modulo-elemento="velocidad"]');
		this.elVelocidadVal = this.querySelector('[modulo-elemento="velocidad-val"]');
		this.elBtnDescActual = this.querySelector('[modulo-elemento="btn-descargar-actual"]');
		this.elLista = this.querySelector('[modulo-elemento="lista-clips"]');

		this.elBtnGrabar.onclick = this.iniciarGrabacion;
		this.elBtnPausa.onclick = this.pausarReanudar;
		this.elBtnDetener.onclick = this.detenerGrabacion;

		this.elArchivo.onchange = () => {
			const f = this.elArchivo.files && this.elArchivo.files[0];
			if (!f) return;
			const url = URL.createObjectURL(f);
			this.cargarEnReproductor(url, f.name);
			this.elEstado.textContent = `${this._("Archivo cargado")}: ${f.name} (${formatBytes(f.size)})`;
		};

		this.elVelocidad.oninput = () => {
			const v = parseFloat(this.elVelocidad.value);
			this.elAudio.playbackRate = v;
			this.elVelocidadVal.textContent = v.toFixed(2) + "x";
		};

		this.dibujarLineaBase();
		this.renderLista();
	}

	cargarEnReproductor(url, nombre = "grabacion") {
		this.elAudio.src = url;
		this.elAudio.playbackRate = parseFloat(this.elVelocidad.value) || 1;
		this.elBtnDescActual.href = url;
		this.elBtnDescActual.download = nombre;
		this.elBtnDescActual.style.display = "inline-flex";
	}

	dibujarLineaBase() {
		if (!this.elCanvas) return;
		const ctx = this.elCanvas.getContext("2d");
		const { width, height } = this.elCanvas;
		ctx.clearRect(0, 0, width, height);
		ctx.strokeStyle = "#64748b";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(0, height / 2);
		ctx.lineTo(width, height / 2);
		ctx.stroke();
	}

	dibujarOnda() {
		if (!this._analyser || !this.elCanvas) return;
		this._raf = requestAnimationFrame(this.dibujarOnda);
		const ctx = this.elCanvas.getContext("2d");
		const { width, height } = this.elCanvas;
		const data = new Uint8Array(this._analyser.frequencyBinCount);
		this._analyser.getByteTimeDomainData(data);

		ctx.clearRect(0, 0, width, height);
		ctx.lineWidth = 2;
		ctx.strokeStyle = getComputedStyle(this).getPropertyValue("--acento").trim() || "#2563eb";
		ctx.beginPath();
		const slice = width / data.length;
		let x = 0;
		for (let i = 0; i < data.length; i++) {
			const v = data[i] / 128.0;
			const y = (v * height) / 2;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
			x += slice;
		}
		ctx.lineTo(width, height / 2);
		ctx.stroke();
	}

	async iniciarGrabacion() {
		this.mensaje = "";
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
			this.mensaje = this._("Tu navegador no soporta grabación de audio.");
			return;
		}
		try {
			this._stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch (e) {
			this.mensaje = this._("No se pudo acceder al micrófono.");
			return;
		}

		const mime = elegirMimeAudio();
		this._chunks = [];
		this._segGrabados = 0;
		this.elTiempo.textContent = "00:00";

		try {
			this._mediaRecorder = mime
				? new MediaRecorder(this._stream, { mimeType: mime })
				: new MediaRecorder(this._stream);
		} catch (e) {
			this._mediaRecorder = new MediaRecorder(this._stream);
		}

		this._mediaRecorder.ondataavailable = (ev) => {
			if (ev.data && ev.data.size > 0) this._chunks.push(ev.data);
		};

		this._mediaRecorder.onstop = () => {
			const tipoFinal = this._mediaRecorder.mimeType || mime || "audio/webm";
			const blob = new Blob(this._chunks, { type: tipoFinal });
			const url = URL.createObjectURL(blob);
			const ext = tipoFinal.includes("ogg") ? "ogg" : tipoFinal.includes("mp4") ? "m4a" : "webm";
			const nombre = `grabacion-${this._clips.length + 1}.${ext}`;
			const duracion = this._segGrabados;

			this._clips.unshift({
				id: this.util.uuid(),
				nombre,
				url,
				size: blob.size,
				duracion
			});
			this.cargarEnReproductor(url, nombre);
			this.renderLista();
			this.limpiarRecursosGrabacion();
			this.dibujarLineaBase();
			this.elEstado.textContent = this._("Grabación lista para reproducir o descargar.");
			this.elBtnGrabar.disabled = false;
			this.elBtnPausa.disabled = true;
			this.elBtnDetener.disabled = true;
			this.elBtnPausa.textContent = this._("Pausar");
		};

		// Visualizador de onda
		try {
			const AudioCtx = window.AudioContext || window.webkitAudioContext;
			this._audioCtx = new AudioCtx();
			const source = this._audioCtx.createMediaStreamSource(this._stream);
			this._analyser = this._audioCtx.createAnalyser();
			this._analyser.fftSize = 1024;
			source.connect(this._analyser);
			this.dibujarOnda();
		} catch {}

		this._mediaRecorder.start(250);
		this.elEstado.textContent = this._("Grabando...");
		this.elBtnGrabar.disabled = true;
		this.elBtnPausa.disabled = false;
		this.elBtnDetener.disabled = false;

		this._timer = setInterval(() => {
			if (this._mediaRecorder && this._mediaRecorder.state === "recording") {
				this._segGrabados++;
				this.elTiempo.textContent = formatearTiempo(this._segGrabados);
			}
		}, 1000);
	}

	pausarReanudar() {
		if (!this._mediaRecorder) return;
		if (this._mediaRecorder.state === "recording") {
			this._mediaRecorder.pause();
			this.elBtnPausa.textContent = this._("Reanudar");
			this.elEstado.textContent = this._("En pausa");
		} else if (this._mediaRecorder.state === "paused") {
			this._mediaRecorder.resume();
			this.elBtnPausa.textContent = this._("Pausar");
			this.elEstado.textContent = this._("Grabando...");
		}
	}

	detenerGrabacion() {
		if (this._mediaRecorder && this._mediaRecorder.state !== "inactive") {
			this._mediaRecorder.stop();
		}
	}

	renderLista() {
		if (!this.elLista) return;
		if (!this._clips.length) {
			this.elLista.innerHTML = `<div style="opacity:0.7;">${this.util.escaparHTML(this._("Sin grabaciones en esta sesión."))}</div>`;
			return;
		}
		this.elLista.innerHTML = this._clips
			.map(
				(c) => `
			<div class="flex-h flex-h-cent-v" style="justify-content:space-between;padding:0.65em;border:1px solid var(--br-sutil);border-radius:var(--radio-sm);background:var(--bg-panel-2);">
				<div>
					<div style="font-weight:600;">${this.util.escaparHTML(c.nombre)}</div>
					<div style="font-size:0.85em;color:var(--fc-suave);font-family:var(--fuente-mono);">${formatearTiempo(c.duracion)} · ${formatBytes(c.size)}</div>
				</div>
				<div class="flex-h flex-h-cent-v">
					<button type="button" class="btn" data-play="${this.util.escaparHTML(c.id)}">${this.util.escaparHTML(this._("Reproducir"))}</button>
					<a class="btn" href="${this.util.escaparHTML(c.url)}" download="${this.util.escaparHTML(c.nombre)}">${this.util.escaparHTML(this._("Descargar"))}</a>
					<button type="button" class="btn" data-del="${this.util.escaparHTML(c.id)}">${this.util.escaparHTML(this._("Eliminar"))}</button>
				</div>
			</div>`
			)
			.join("");

		this.elLista.querySelectorAll("[data-play]").forEach((btn) => {
			btn.onclick = () => {
				const clip = this._clips.find((x) => x.id === btn.dataset.play);
				if (!clip) return;
				this.cargarEnReproductor(clip.url, clip.nombre);
				this.elAudio.play().catch(() => {});
			};
		});
		this.elLista.querySelectorAll("[data-del]").forEach((btn) => {
			btn.onclick = () => {
				const id = btn.dataset.del;
				const clip = this._clips.find((x) => x.id === id);
				if (clip) URL.revokeObjectURL(clip.url);
				this._clips = this._clips.filter((x) => x.id !== id);
				this.renderLista();
			};
		});
	}
}

customElements.define("grabador-sonido", GrabadorSonidoModulo);
