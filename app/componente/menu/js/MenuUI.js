import { Componente } from "../../Componente.js"

export class MenuUIItem extends Componente {
	constructor(id, nombre, nivel, accion = null, grupo = null, mapeo_iconos = null) {
		super()

		this.construir = this.construir.bind(this)

		this.id = id
		this.nombre = nombre
		this.nivel = nivel
		this.accion = accion
		this.mapeo_iconos = mapeo_iconos
		this.grupo = []
		if(grupo && Array.isArray(grupo)){
			for(const json of grupo){
				const item = new MenuUIItem(
					json.id,
					json.nombre,
					this.nivel + 1,
					json.accion,
					json.grupo,
					this.mapeo_iconos
				)

				this.grupo.push(item)
			}
		}
	}

	connectedCallback() {
		this.construir()
	}
	disconnectedCallback() { }


	construir() {
		this.innerHTML = ""

		const link = this.crear("a", { menu_item_id: this.id, href: (this.accion ? this.accion : 'javascript:;') })

		const div_l = this.crear('div', {class: 'menu-item-cont-accion'})

		if(this.mapeo_iconos && this.mapeo_iconos[this.id]){
			div_l.innerHTML = this.mapeo_iconos[this.id]
		}

		div_l.appendChild(this.crear('span', {}, this.nombre))

		link.appendChild(div_l)

		const grupo = this.crear("div", { class: "menu-grupo", grupo_id: this.id, grupo_nivel: this.nivel },
			this.crear("div", { class: "menu-item" }, link))

		if (this.grupo.length) {
			this.submenu = this.crear("div", { class: "menu-items" }, this.grupo)
			grupo.appendChild(this.submenu)
			grupo.addEventListener("mouseenter", () => {
				this.submenu.classList.add("activo")
				this.ajustarSubmenu()
			})
			grupo.addEventListener("mouseleave", () => this.submenu.classList.remove("activo"))
		}

		this.appendChild(grupo)
	}

	ajustarSubmenu() {
		const items = this.submenu
		if (getComputedStyle(items).position !== "fixed") return

		const margen = 8
		const { clientWidth, clientHeight } = document.documentElement
		const limiteDerecho = clientWidth - margen
		const limiteInferior = clientHeight - margen
		const origen = items.previousElementSibling.getBoundingClientRect()
		const ancho = items.getBoundingClientRect().width
		const alto = items.scrollHeight + items.offsetHeight - items.clientHeight

		// El solapamiento de un píxel permite cruzar al submenú sin perder el hover.
		const lateral = this.nivel > 1
		const derecha = lateral ? origen.right - 1 : origen.left
		const izquierda = lateral ? origen.left - ancho + 1 : origen.right - ancho
		const preferido = derecha + ancho <= limiteDerecho ? derecha : izquierda
		const x = Math.max(margen, Math.min(preferido, limiteDerecho - ancho))

		let maximo = limiteInferior - margen
		let y
		if (lateral) {
			y = Math.max(margen, Math.min(origen.top, limiteInferior - Math.min(alto, maximo)))
		} else {
			const inferior = origen.bottom - 1
			const espacioAbajo = limiteInferior - inferior
			const espacioArriba = origen.top + 1 - margen
			const abrirArriba = alto > espacioAbajo && espacioArriba > espacioAbajo
			maximo = Math.max(0, abrirArriba ? espacioArriba : espacioAbajo)
			y = abrirArriba ? origen.top + 1 - Math.min(alto, maximo) : inferior
		}

		items.style.setProperty("--menu-x", `${x}px`)
		items.style.setProperty("--menu-y", `${y}px`)
		items.style.setProperty("--menu-alto", `${maximo}px`)
	}
}

customElements.define("ui-menu-item", MenuUIItem)


export class MenuUI extends Componente {
	constructor() {
		super()

		this.cargarJson = this.cargarJson.bind(this)
		this.vaciar = this.vaciar.bind(this)
		this.ajustarSubmenus = this.ajustarSubmenus.bind(this)
	}

	connectedCallback() {
		super.connectedCallback()
		this.transicion = false
		window.addEventListener("resize", this.ajustarSubmenus)
		this.addEventListener("scroll", this.ajustarSubmenus, true)
	}

	disconnectedCallback() {
		window.removeEventListener("resize", this.ajustarSubmenus)
		this.removeEventListener("scroll", this.ajustarSubmenus, true)
		super.disconnectedCallback()
	}

	ajustarSubmenus() {
		for (const items of this.querySelectorAll(".menu-items.activo")) {
			items.closest("ui-menu-item").ajustarSubmenu()
		}
	}

	cargarJson(json, mapeo_iconos = {}){

		if(!json || !json.grupo) return false

		this.vaciar()

		for(const inicial of json.grupo){

			this.appendChild(
				new MenuUIItem(
					inicial.id,
					inicial.nombre,
					1,
					inicial.accion,
					inicial.grupo,
					mapeo_iconos
				)
			)

		}

		return true
	}

	vaciar() {
		this.innerHTML = ""
	}

}

customElements.define("ui-menu", MenuUI)
