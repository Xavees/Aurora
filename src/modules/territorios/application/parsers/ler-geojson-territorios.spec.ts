
import { describe, expect, it } from 'vitest';

import { lerGeoJsonTerritorios } from './ler-geojson-territorios.js';

const geometriaValida = {
  type: 'Polygon',
  coordinates: [[
    [-46.7, -23.5],
    [-46.6, -23.5],
    [-46.6, -23.6],
    [-46.7, -23.5],
  ]],
};

function criarFeature(
  id: string,
  name: string,
  geometry: unknown = geometriaValida,
) {
  return {
    type: 'Feature',
    properties: { id, name },
    geometry,
  };
}

describe('lerGeoJsonTerritorios', () => {
  it('converte uma FeatureCollection válida', () => {
    const resultado = lerGeoJsonTerritorios({
      type: 'FeatureCollection',
      features: [
        criarFeature('3550308', 'São Paulo'),
      ],
    });

    expect(resultado).toHaveLength(1);

    expect(resultado[0]).toEqual({
      codigoOficial: '3550308',
      nome: 'São Paulo',
      tipo: 'MUNICIPIO',
      geometria: geometriaValida,
      fonte: 'GeoJSON original do aurora_connect',
    });
  });

  it('preserva geometrias MultiPolygon', () => {
    const geometria = {
      type: 'MultiPolygon',
      coordinates: [
        geometriaValida.coordinates,
        geometriaValida.coordinates,
      ],
    };

    const resultado = lerGeoJsonTerritorios({
      type: 'FeatureCollection',
      features: [
        criarFeature('3500105', 'Adamantina', geometria),
      ],
    });

    expect(resultado[0]?.geometria).toEqual(geometria);
  });

  it('rejeita uma FeatureCollection inválida', () => {
    expect(() =>
      lerGeoJsonTerritorios({
        type: 'FeatureCollection',
        features: null,
      }),
    ).toThrow('FeatureCollection inválida.');
  });

  it('rejeita códigos territoriais duplicados', () => {
    expect(() =>
      lerGeoJsonTerritorios({
        type: 'FeatureCollection',
        features: [
          criarFeature('3550308', 'São Paulo'),
          criarFeature('3550308', 'São Paulo'),
        ],
      }),
    ).toThrow('Código territorial duplicado: 3550308.');
  });

  it('rejeita territórios sem identificação', () => {
    expect(() =>
      lerGeoJsonTerritorios({
        type: 'FeatureCollection',
        features: [
          criarFeature('', 'São Paulo'),
        ],
      }),
    ).toThrow();
  });

  it('rejeita geometrias inválidas', () => {
    expect(() =>
      lerGeoJsonTerritorios({
        type: 'FeatureCollection',
        features: [
          criarFeature('3550308', 'São Paulo', {
            type: 'Point',
            coordinates: [-46.6, -23.5],
          }),
        ],
      }),
    ).toThrow();
  });
});
