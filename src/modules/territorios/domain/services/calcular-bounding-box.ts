
import type {
  GeometriaTerritorio,
} from '../entities/territorio.entity.js';

export interface BoundingBox {
  longitudeMinima: number;
  latitudeMinima: number;
  longitudeMaxima: number;
  latitudeMaxima: number;
}

export function calcularBoundingBox(
  geometria: GeometriaTerritorio,
): BoundingBox {
  let longitudeMinima = Infinity;
  let latitudeMinima = Infinity;
  let longitudeMaxima = -Infinity;
  let latitudeMaxima = -Infinity;

  const poligonos =
    geometria.type === 'Polygon'
      ? [geometria.coordinates as number[][][]]
      : geometria.coordinates as number[][][][];

  for (const poligono of poligonos) {
    for (const anel of poligono) {
      for (const coordenada of anel) {
        const [longitude, latitude] = coordenada;

        if (
          longitude === undefined ||
          latitude === undefined ||
          !Number.isFinite(longitude) ||
          !Number.isFinite(latitude)
        ) {
          throw new Error(
            'Geometria contém coordenadas inválidas.',
          );
        }

        longitudeMinima = Math.min(
          longitudeMinima,
          longitude,
        );

        latitudeMinima = Math.min(
          latitudeMinima,
          latitude,
        );

        longitudeMaxima = Math.max(
          longitudeMaxima,
          longitude,
        );

        latitudeMaxima = Math.max(
          latitudeMaxima,
          latitude,
        );
      }
    }
  }

  if (!Number.isFinite(longitudeMinima)) {
    throw new Error(
      'Não foi possível calcular o bounding box.',
    );
  }

  return {
    longitudeMinima,
    latitudeMinima,
    longitudeMaxima,
    latitudeMaxima,
  };
}

export function pontoDentroBoundingBox(
  longitude: number,
  latitude: number,
  box: BoundingBox,
): boolean {
  return (
    longitude >= box.longitudeMinima &&
    longitude <= box.longitudeMaxima &&
    latitude >= box.latitudeMinima &&
    latitude <= box.latitudeMaxima
  );
}
