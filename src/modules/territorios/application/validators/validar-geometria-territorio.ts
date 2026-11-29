
import type {
  GeometriaTerritorio,
} from '../../domain/entities/territorio.entity.js';

type Ponto = [number, number];

function validarPonto(valor: unknown): valor is Ponto {
  if (!Array.isArray(valor) || valor.length !== 2) {
    return false;
  }

  const [longitude, latitude] = valor;

  return (
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90
  );
}

function validarAnel(valor: unknown): boolean {
  if (!Array.isArray(valor) || valor.length < 4) {
    return false;
  }

  if (!valor.every(validarPonto)) {
    return false;
  }

  const primeiro = valor[0] as Ponto;
  const ultimo = valor[valor.length - 1] as Ponto;

  return (
    primeiro[0] === ultimo[0] &&
    primeiro[1] === ultimo[1]
  );
}

function validarPoligono(valor: unknown): boolean {
  return (
    Array.isArray(valor) &&
    valor.length > 0 &&
    valor.every(validarAnel)
  );
}

export function validarGeometriaTerritorio(
  valor: unknown,
): GeometriaTerritorio {
  if (
    typeof valor !== 'object' ||
    valor === null ||
    !('type' in valor) ||
    !('coordinates' in valor)
  ) {
    throw new Error('Geometria GeoJSON inválida.');
  }

  const { type, coordinates } = valor;

  const valido =
    type === 'Polygon'
      ? validarPoligono(coordinates)
      : type === 'MultiPolygon' &&
        Array.isArray(coordinates) &&
        coordinates.length > 0 &&
        coordinates.every(validarPoligono);

  if (!valido) {
    throw new Error(
      'O território deve possuir um Polygon ou MultiPolygon válido.',
    );
  }

  return valor as GeometriaTerritorio;
}
