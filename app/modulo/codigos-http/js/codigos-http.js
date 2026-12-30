import { Modulo } from "../../Modulo.js";

const CODIGOS_HTTP = [
	[100, "Continue", "El servidor recibió los encabezados; el cliente puede enviar el cuerpo."],
	[101, "Switching Protocols", "Cambio de protocolo aceptado (ej. WebSocket)."],
	[103, "Early Hints", "Permite precargar recursos mientras el servidor prepara la respuesta."],
	[200, "OK", "Solicitud exitosa."],
	[201, "Created", "Recurso creado correctamente."],
	[202, "Accepted", "Solicitud aceptada para procesamiento asíncrono."],
	[204, "No Content", "Éxito sin cuerpo de respuesta."],
	[206, "Partial Content", "Respuesta parcial por cabecera Range."],
	[301, "Moved Permanently", "Redirección permanente al nuevo URI."],
	[302, "Found", "Redirección temporal."],
	[303, "See Other", "Redirige a otro recurso usando GET."],
	[304, "Not Modified", "El recurso en caché sigue vigente."],
	[307, "Temporary Redirect", "Redirección temporal preservando el método HTTP."],
	[308, "Permanent Redirect", "Redirección permanente preservando el método HTTP."],
	[400, "Bad Request", "Solicitud mal formada o sintaxis inválida."],
	[401, "Unauthorized", "Se requiere autenticación."],
	[402, "Payment Required", "Reservado para uso futuro / pagos."],
	[403, "Forbidden", "El servidor entendió la solicitud pero rechaza autorizarla."],
	[404, "Not Found", "El recurso solicitado no existe."],
	[405, "Method Not Allowed", "Método HTTP no permitido en este recurso."],
	[406, "Not Acceptable", "No hay contenido compatible con Accept."],
	[408, "Request Timeout", "El cliente tardó demasiado en enviar la solicitud."],
	[409, "Conflict", "Conflicto con el estado actual del recurso."],
	[410, "Gone", "El recurso ya no está disponible de forma permanente."],
	[413, "Payload Too Large", "El cuerpo excede el límite permitido."],
	[415, "Unsupported Media Type", "Tipo MIME no soportado."],
	[418, "I'm a teapot", "Código humorístico definido en RFC 2324."],
	[422, "Unprocessable Content", "Sintaxis válida pero error semántico de validación."],
	[429, "Too Many Requests", "Límite de tasa (rate limit) excedido."],
	[500, "Internal Server Error", "Error genérico del servidor."],
	[501, "Not Implemented", "El servidor no soporta la funcionalidad requerida."],
	[502, "Bad Gateway", "Respuesta inválida recibida de un servidor upstream."],
	[503, "Service Unavailable", "Servidor temporalmente fuera de servicio o sobrecargado."],
	[504, "Gateway Timeout", "Tiempo de espera agotado esperando respuesta upstream."]
];

function colorCategoria(code) {
	const c = Math.floor(code / 100);
	if (c === 1) return "#64748b";
	if (c === 2) return "#16a34a";
	if (c === 3) return "#2563eb";
	if (c === 4) return "#d97706";
	return "#dc2626";
}

export default class CodigosHttpModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true });
		this._mod_id = "codigos-http";
		this._mod_nombre = this._("Códigos de Estado HTTP");
		this.tomaUI = this.tomaUI.bind(this);
		this.filtrar = this.filtrar.bind(this);
		this._cargado = false;
	}

	cargar(app_config, opciones) {
		if (this._cargado) return;
		super.cargar(app_config, opciones);
		this.cargarIndexDefecto();
		this.addEventListener("ModuloCargado", this.tomaUI);
	}

	tomaUI() {
		this.elBuscar = this.querySelector('[modulo-elemento="buscar"]');
		this.elCat = this.querySelector('[modulo-elemento="categoria"]');
		this.elLista = this.querySelector('[modulo-elemento="lista"]');
		this.elCuenta = this.querySelector('[modulo-elemento="cuenta"]');

		this.elBuscar.addEventListener("input", this.filtrar);
		this.elCat.onchange = this.filtrar;

		this.filtrar();
	}

	filtrar() {
		const q = (this.elBuscar.value || "").trim().toLowerCase();
		const cat = this.elCat.value;

		const filtrados = CODIGOS_HTTP.filter(([code, title, desc]) => {
			if (cat && String(Math.floor(code / 100)) !== cat) return false;
			if (!q) return true;
			return String(code).includes(q) || title.toLowerCase().includes(q) || desc.toLowerCase().includes(q);
		});

		this.elCuenta.textContent = `${filtrados.length} ${this._("resultados")}`;
		this.elLista.innerHTML = filtrados
			.map(
				([code, title, desc]) => `
			<div class="flex-h flex-h-cent-v" style="padding:0.75em;border-bottom:1px solid var(--br-sutil);align-items:flex-start;">
				<span style="min-width:3.5em;text-align:center;font-family:var(--fuente-mono);font-weight:700;padding:0.25em 0.5em;border-radius:var(--radio-sm);background:${colorCategoria(code)};color:#fff;">${code}</span>
				<div style="flex:1;">
					<div style="font-weight:600;">${this.util.escaparHTML(title)}</div>
					<div style="font-size:0.9em;color:var(--fc-suave);">${this.util.escaparHTML(desc)}</div>
				</div>
			</div>`
			)
			.join("");
	}
}

customElements.define("codigos-http", CodigosHttpModulo);
