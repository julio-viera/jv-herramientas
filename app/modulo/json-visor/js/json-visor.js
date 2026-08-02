import { Modulo } from "../../Modulo.js"
import { VisorJson } from "../../../componente/visor_json/js/VisorJson.js"


export default class VisorJsonModulo extends Modulo {
	constructor() {
		super({ usar_transicion: true, usar_mensaje: true })

		this._mod_id = 'json-visor'
		this._mod_nombre = this._("Visor Parseo")

		this.cargar = this.cargar.bind(this)
		this.tomaUI = this.tomaUI.bind(this)
		this.procesar = this.procesar.bind(this)
		this.descargar = this.descargar.bind(this)

		this._cargado = false
	}

	connectedCallback() {
		super.connectedCallback()
	}

	disconnectedCallback() { }

	cargar(app_config, opciones) {
		if (this._cargado) return

		super.cargar(app_config, opciones)

		this.cargarIndexDefecto()

		this.addEventListener('ModuloCargado', this.tomaUI)
	}

	tomaUI(){

		this.entrada_json = this.querySelector('[modulo-elemento="json-entrada"]')
		this.entrada_json_btn_procesar = this.querySelector('[modulo-elemento="json-entrada-btn-procesar"]')
		this.visor_json = this.querySelector('[modulo-elemento="visor-json"]')

		this.entrada_json.addEventListener("keydown", (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
				this.procesar();
			}
		});

		this.entrada_json_btn_procesar.addEventListener("click", this.procesar);

		this.entrada_json.addEventListener("input", () => {
			console.log('input valida??')
			//clearTimeout(this.debounceT);
			//this.debounceT = setTimeout(this.validateOnly, 250);
		});

		this.entrada_json.texto = JSON.stringify(JSON_EJEMPLO, null, 2);
		this.procesar();

	}

	procesar(){

		this.visor_json.cadena_json = this.entrada_json.texto;

	}

	descargar() { }

}

customElements.define("ui-visor-json-modulo", VisorJsonModulo);


const JSON_EJEMPLO = {
  "nodos": [
    {
      "id": 1,
      "nombre": "Raíz Simple",
      "tipo": "basico",
      "activo": true,
      "valor": 42
    },
    {
      "id": 2,
      "nombre": "Nodo con pocos datos",
      "descripcion": null
    },
    {
      "id": 3,
      "nombre": "Nodo con muchos datos",
      "metadata": {
        "creado": "2024-01-15T10:30:00Z",
        "autor": "sistema",
        "version": 3.2,
        "tags": ["importante", "produccion", "v2"],
        "config": {
          "timeout": 5000,
          "reintentos": 3,
          "habilitado": true,
          "opciones": {
            "modo": "avanzado",
            "limite": 1000,
            "filtros": ["activo", "verificado"]
          }
        }
      },
      "estadisticas": {
        "visitas": 15420,
        "conversiones": 342,
        "tasa": 0.0221
      },
      "hijos": [
        {
          "id": 31,
          "nombre": "Hijo nivel 1",
          "valor": "texto",
          "hijos": [
            {
              "id": 311,
              "nombre": "Nieto",
              "activo": false,
              "hijos": [
                {
                  "id": 3111,
                  "nombre": "Bisnieto profundo",
                  "datos": [1, 2, 3, null, true, "final"]
                }
              ]
            }
          ]
        }
      ]
    },
    {
      "id": 4,
      "nombre": "Nodo con 10 hijos",
      "tipo": "ramificado",
      "hijos": [
        { "id": 41, "nombre": "Hijo A", "valor": 10 },
        { "id": 42, "nombre": "Hijo B", "valor": "texto B", "activo": true },
        { "id": 43, "nombre": "Hijo C", "lista": [1, 2, 3] },
        { "id": 44, "nombre": "Hijo D", "objeto": { "x": 1, "y": 2 } },
        { "id": 45, "nombre": "Hijo E", "nulo": null },
        { "id": 46, "nombre": "Hijo F", "booleano": false },
        { "id": 47, "nombre": "Hijo G", "numero": 3.14159 },
        { "id": 48, "nombre": "Hijo H", "arrayMixto": ["a", 1, true, null] },
        { "id": 49, "nombre": "Hijo I", "descripcion": "solo texto" },
        {
          "id": 410,
          "nombre": "Hijo J (con nietos)",
          "hijos": [
            { "id": 4101, "nombre": "Nieto 1" },
            { "id": 4102, "nombre": "Nieto 2", "valor": 99 }
          ]
        }
      ]
    },
    {
      "id": 5,
      "nombre": "Solo ID",
      "id_extra": "ABC-123"
    },
    {
      "id": 6,
      "nombre": "Nodo numérico",
      "valores": [10, 20, 30, 40, 50],
      "promedio": 30,
      "hijos": []
    },
    {
      "id": 7,
      "nombre": "Nodo booleano",
      "flags": {
        "visible": true,
        "editable": false,
        "eliminado": false
      }
    },
    {
      "id": 8,
      "nombre": "Nodo con array de objetos",
      "items": [
        { "sku": "A001", "precio": 19.99, "stock": 5 },
        { "sku": "B002", "precio": 45.50, "stock": 0 },
        { "sku": "C003", "precio": 12.00, "stock": 120 }
      ]
    },
    {
      "id": 9,
      "nombre": "Nodo anidado variable",
      "nivel1": {
        "nivel2": {
          "nivel3": {
            "nivel4": {
              "dato": "muy profundo",
              "numero": 999
            }
          }
        }
      }
    },
    {
      "id": 10,
      "nombre": "Nodo vacío casi",
      "extra": {}
    },
    {
      "id": 11,
      "nombre": "Último nodo raíz",
      "descripcion": "Contiene un hijo con muchos datos",
      "hijos": [
        {
          "id": 111,
          "nombre": "Hijo rico",
          "propiedades": {
            "a": 1,
            "b": "dos",
            "c": true,
            "d": null,
            "e": [1, "dos", false],
            "f": {
              "anidado": {
                "mas": "profundo",
                "lista": ["x", "y", "z"]
              }
            }
          }
        }
      ]
    },
    {
      "id": 12,
      "nombre": "Nodo de profundidad máxima (10 niveles)",
      "descripcion": "Este nodo alcanza exactamente 10 niveles de anidación",
      "nivel_1": {
        "nombre": "Nivel 1",
        "valor": 1,
        "nivel_2": {
          "nombre": "Nivel 2",
          "valor": "dos",
          "activo": true,
          "nivel_3": {
            "nombre": "Nivel 3",
            "lista": [10, 20, 30],
            "nivel_4": {
              "nombre": "Nivel 4",
              "objeto": { "a": 1, "b": 2 },
              "nivel_5": {
                "nombre": "Nivel 5",
                "booleano": false,
                "nivel_6": {
                  "nombre": "Nivel 6",
                  "nulo": null,
                  "nivel_7": {
                    "nombre": "Nivel 7",
                    "numero": 3.14,
                    "nivel_8": {
                      "nombre": "Nivel 8",
                      "arrayMixto": ["texto", 99, true, null],
                      "nivel_9": {
                        "nombre": "Nivel 9",
                        "descripcion": "casi el final",
                        "nivel_10": {
                          "nombre": "Nivel 10 - Final",
                          "mensaje": "Has llegado al nivel máximo de profundidad (10)",
                          "datos": {
                            "id": 1210,
                            "completado": true,
                            "timestamp": "2026-07-26T13:51:00Z"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  ]
};
