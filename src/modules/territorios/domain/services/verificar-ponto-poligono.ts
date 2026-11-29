
import type {
  GeometriaTerritorio,
} from '../entities/territorio.entity.js';

export type PosicaoPonto =
  | 'DENTRO'
  | 'FORA'
  | 'FRONTEIRA';

type Ponto = readonly [number, number];
type Anel = number[][];
type Poligono = number[][][];

// Verifica se um ponto está sobre um segmento de reta.
function pontoNoSegmento(
  ponto: Ponto,
  inicio: number[],
  fim: number[],
): boolean {
  const [x, y] = ponto;

  const ax = inicio[0]!;
  const ay = inicio[1]!;
  const bx = fim[0]!;
  const by = fim[1]!;

  const produtoVetorial =
    (x - ax) * (by - ay) -
    (y - ay) * (bx - ax);

  const tolerancia = 1e-10;

  if (Math.abs(produtoVetorial) > tolerancia) {
    return false;
  }

  return (
    x >= Math.min(ax, bx) - tolerancia &&
    x <= Math.max(ax, bx) + tolerancia &&
    y >= Math.min(ay, by) - tolerancia &&
    y <= Math.max(ay, by) + tolerancia
  );
}

// Ray casting: conta os cruzamentos de um raio
// horizontal lançado a partir do ponto.
function verificarPontoNoAnel(
  ponto: Ponto,
  anel: Anel,
): PosicaoPonto {
  const [x, y] = ponto;

  let dentro = false;

  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const atual = anel[i]!;
    const anterior = anel[j]!;

    const xi = atual[0]!;
    const yi = atual[1]!;
    const xj = anterior[0]!;
    const yj = anterior[1]!;

    if (pontoNoSegmento(ponto, anterior, atual)) {
      return 'FRONTEIRA';
    }

    const cruzaHorizontal =
      (yi > y) !== (yj > y);

    if (cruzaHorizontal) {
      const intersecaoX =
        xi + ((y - yi) * (xj - xi)) / (yj - yi);

      if (x < intersecaoX) {
        dentro = !dentro;
      }
    }
  }

  return dentro ? 'DENTRO' : 'FORA';
}

// Um Polygon possui um anel externo e pode
// possuir anéis internos, conhecidos como buracos.
function verificarPontoNoPoligono(
  ponto: Ponto,
  poligono: Poligono,
): PosicaoPonto {
  const anelExterno = poligono[0];

  if (!anelExterno) {
    return 'FORA';
  }

  const resultadoExterno = verificarPontoNoAnel(
    ponto,
    anelExterno,
  );

  if (resultadoExterno !== 'DENTRO') {
    return resultadoExterno;
  }

  // Pontos dentro de buracos não pertencem
  // à área interna do polígono.
  for (const anelInterno of poligono.slice(1)) {
    const resultadoInterno = verificarPontoNoAnel(
      ponto,
      anelInterno,
    );

    if (resultadoInterno === 'FRONTEIRA') {
      return 'FRONTEIRA';
    }

    if (resultadoInterno === 'DENTRO') {
      return 'FORA';
    }
  }

  return 'DENTRO';
}

export function verificarPontoPoligono(
  longitude: number,
  latitude: number,
  geometria: GeometriaTerritorio,
): PosicaoPonto {
  if (
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new Error(
      'Coordenadas geográficas inválidas.',
    );
  }

  const ponto: Ponto = [longitude, latitude];

  if (geometria.type === 'Polygon') {
    return verificarPontoNoPoligono(
      ponto,
      geometria.coordinates as number[][][],
    );
  }

  // MultiPolygon: verifica cada polígono separadamente.
  let encontrouFronteira = false;

  for (
    const poligono of geometria.coordinates as number[][][][]
  ) {
    const resultado = verificarPontoNoPoligono(
      ponto,
      poligono,
    );

    if (resultado === 'DENTRO') {
      return 'DENTRO';
    }

    if (resultado === 'FRONTEIRA') {
      encontrouFronteira = true;
    }
  }

  return encontrouFronteira ? 'FRONTEIRA' : 'FORA';
}
