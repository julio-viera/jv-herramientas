/*
*    @author     Julio Viera 2023
*/
export class AlmacenajeLocal {

	static _instancia = null

	constructor(props = {}) {

		if (AlmacenajeLocal._instancia) return AlmacenajeLocal._instancia

		this.guardar = this.guardar.bind(this)
		this.obtener = this.obtener.bind(this)
		this.borrar = this.borrar.bind(this)

		this.props = props
		this.log = props.log ?? false

		try {
			this.storage = window.localStorage
		} catch {
			this.storage = null
		}

		if (this.log) console.info('AlmacenajeLocal disponible:', Boolean(this.storage))

		AlmacenajeLocal._instancia = this
	}

	guardar(clave, valor) {
		if (!this.storage) return false
		try {
			this.storage.setItem(clave, JSON.stringify(valor))
			return true
		} catch (error) {
			if (this.log) console.error(error)
			return false
		}
	}

	obtener(clave, defecto = null) {
		try {
			const valor = this.storage?.getItem(clave)
			return valor ? JSON.parse(valor) : defecto
		} catch (error) {
			if (this.log) console.error(error)
			return defecto
		}
	}

	borrar(clave) {
		if (!this.storage) return false
		try {
			this.storage.removeItem(clave)
			return true
		} catch (error) {
			if (this.log) console.error(error)
			return false
		}
	}
}
