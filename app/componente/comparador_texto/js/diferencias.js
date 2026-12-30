// Busca coincidencias con Myers. Se limita la exploración de segmentos muy distintos.
function buscarCoincidencias(a, b, inicioA, finA, inicioB, finB) {
	const largoA = finA - inicioA;
	const largoB = finB - inicioB;
	if (!largoA || !largoB) return [];

	const limite = Math.min(largoA + largoB, 256);
	const frente = new Int32Array(limite * 2 + 3);
	const centro = limite + 1;
	const historial = [];

	for (let distancia = 0; distancia <= limite; distancia++) {
		historial.push(frente.slice());
		for (let diagonal = -distancia; diagonal <= distancia; diagonal += 2) {
			const k = centro + diagonal;
			const bajar = diagonal === -distancia ||
				(diagonal !== distancia && frente[k - 1] < frente[k + 1]);
			let x = bajar ? frente[k + 1] : frente[k - 1] + 1;
			let y = x - diagonal;
			while (x < largoA && y < largoB && a[inicioA + x] === b[inicioB + y]) {
				x++;
				y++;
			}
			frente[k] = x;
			if (x < largoA || y < largoB) continue;

			const pares = [];
			for (let d = distancia; d >= 0; d--) {
				const anterior = historial[d];
				const diag = x - y;
				const indice = centro + diag;
				const desdeAbajo = diag === -d || (diag !== d && anterior[indice - 1] < anterior[indice + 1]);
				const diagAnterior = desdeAbajo ? diag + 1 : diag - 1;
				const previoX = d ? anterior[centro + diagAnterior] : 0;
				const previoY = d ? previoX - diagAnterior : 0;
				while (x > previoX && y > previoY) pares.push([inicioA + --x, inicioB + --y]);
				x = previoX;
				y = previoY;
			}
			return pares.reverse();
		}
	}
	return null;
}

function posicionesUnicas(lineas, inicio, fin) {
	const posiciones = new Map();
	for (let i = inicio; i < fin; i++) {
		const linea = lineas[i];
		posiciones.set(linea, posiciones.has(linea) ? -1 : i);
	}
	return posiciones;
}

// Conserva el mayor conjunto de anclas únicas que aparece en el mismo orden.
function anclas(a, b, inicioA, finA, inicioB, finB) {
	const posicionesA = posicionesUnicas(a, inicioA, finA);
	const posicionesB = posicionesUnicas(b, inicioB, finB);
	const ultimos = [];
	for (const [linea, x] of posicionesA) {
		const y = posicionesB.get(linea);
		if (x < 0 || y === undefined || y < 0) continue;
		let bajo = 0;
		let alto = ultimos.length;
		while (bajo < alto) {
			const medio = (bajo + alto) >>> 1;
			if (ultimos[medio].y < y) bajo = medio + 1;
			else alto = medio;
		}
		ultimos[bajo] = { x, y, anterior: ultimos[bajo - 1] };
	}
	const pares = [];
	for (let ancla = ultimos.at(-1); ancla; ancla = ancla.anterior) pares.push([ancla.x, ancla.y]);
	return pares.reverse();
}

export function calcularBloques(a, b, normalizar) {
	const izquierda = a.map(normalizar);
	const derecha = b.map(normalizar);
	const bloques = [];

	function comparar(inicioA, finA, inicioB, finB, usarAnclas) {
		while (inicioA < finA && inicioB < finB && izquierda[inicioA] === derecha[inicioB]) {
			inicioA++;
			inicioB++;
		}
		while (inicioA < finA && inicioB < finB && izquierda[finA - 1] === derecha[finB - 1]) {
			finA--;
			finB--;
		}
		if (inicioA === finA && inicioB === finB) return;

		const pares = buscarCoincidencias(izquierda, derecha, inicioA, finA, inicioB, finB);
		if (pares) {
			for (const [i, j] of pares) {
				agregar(inicioA, i, inicioB, j);
				inicioA = i + 1;
				inicioB = j + 1;
			}
		} else if (usarAnclas) {
			for (const [i, j] of anclas(izquierda, derecha, inicioA, finA, inicioB, finB)) {
				comparar(inicioA, i, inicioB, j, false);
				inicioA = i + 1;
				inicioB = j + 1;
			}
			comparar(inicioA, finA, inicioB, finB, false);
			return;
		}
		agregar(inicioA, finA, inicioB, finB);
	}

	function agregar(inicioA, finA, inicioB, finB) {
		if (inicioA !== finA || inicioB !== finB) bloques.push({ inicio: [inicioA, inicioB], fin: [finA, finB] });
	}

	comparar(0, izquierda.length, 0, derecha.length, true);
	return bloques;
}

export function mapearLinea(linea, lado, bloques) {
	const otro = 1 - lado;
	let bajo = 0;
	let alto = bloques.length;
	while (bajo < alto) {
		const medio = (bajo + alto) >>> 1;
		if (bloques[medio].fin[lado] <= linea) bajo = medio + 1;
		else alto = medio;
	}
	const bloque = bloques[bajo];
	if (bloque && linea >= bloque.inicio[lado]) {
		const fraccion = (linea - bloque.inicio[lado]) / (bloque.fin[lado] - bloque.inicio[lado]);
		return bloque.inicio[otro] + fraccion * (bloque.fin[otro] - bloque.inicio[otro]);
	}
	const previo = bloques[bajo - 1];
	return previo ? linea + previo.fin[otro] - previo.fin[lado] : linea;
}

export function tramoDistinto(a, b) {
	const izquierda = Array.from(a);
	const derecha = Array.from(b);
	let inicio = 0;
	let finA = izquierda.length;
	let finB = derecha.length;
	while (inicio < finA && inicio < finB && izquierda[inicio] === derecha[inicio]) inicio++;
	while (finA > inicio && finB > inicio && izquierda[finA - 1] === derecha[finB - 1]) {
		finA--;
		finB--;
	}
	return [izquierda, derecha].map((letras, lado) => {
		const fin = lado ? finB : finA;
		return [letras.slice(0, inicio).join(""), letras.slice(inicio, fin).join("")];
	});
}

export function calcularPliegues(bloques, totales, contexto = 3) {
	const regiones = [];
	let anterior = [0, 0];
	for (const bloque of [...bloques, { inicio: totales, fin: totales }]) {
		const inicio = anterior.map((linea) => linea + contexto);
		const fin = bloque.inicio.map((linea) => linea - contexto);
		if (fin[0] - inicio[0] >= 2) regiones.push({ inicio, fin });
		anterior = bloque.fin;
	}
	return regiones;
}

function ultimoPliegue(pliegues, fila, clave) {
	let bajo = 0;
	let alto = pliegues.length;
	while (bajo < alto) {
		const medio = (bajo + alto) >>> 1;
		if (pliegues[medio][clave] <= fila) bajo = medio + 1;
		else alto = medio;
	}
	return pliegues[bajo - 1];
}

export function filaVisible(linea, pliegues) {
	const pliegue = ultimoPliegue(pliegues, linea, "inicio");
	if (!pliegue) return linea;
	if (linea < pliegue.fin) return pliegue.fila + (linea - pliegue.inicio) / (pliegue.fin - pliegue.inicio);
	return pliegue.fila + 1 + linea - pliegue.fin;
}

export function lineaOriginal(fila, pliegues) {
	const pliegue = ultimoPliegue(pliegues, fila, "fila");
	if (!pliegue) return fila;
	const distancia = fila - pliegue.fila;
	if (distancia < 1) return pliegue.inicio + distancia * (pliegue.fin - pliegue.inicio);
	return pliegue.fin + distancia - 1;
}
