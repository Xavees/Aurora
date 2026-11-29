
import { describe, expect, it } from 'vitest';

import {
  calcularBoundingBox,
  pontoDentroBoundingBox,
} from './calcular-bounding-box.js';

import type {
  GeometriaTerritorio,
} from '../entities/territorio.entity.js';

describe('calcularBoundingBox', () => {
  const poligono: GeometriaTerritorio = {
    type: 'Polygon',
    coordinates: [
      [
        [-47, -24],
        [-46, -24],
        [-46, -23],
        [-47, -23],
        [-47, -24],
      ],
    ],
  };

  const multipoligono: GeometriaTerritorio = {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [-50, -22],
          [-49, -22],
          [-49, -21],
          [-50, -21],
          [-50, -22],
        ],
      ],
      [
        [
          [-45, -25],
          [-44, -25],
          [-44, -24],
          [-45, -24],
          [-45, -25],
        ],
      ],
    ],
  };

  it('calcula os limites de um Polygon', () => {
    expect(calcularBoundingBox(poligono)).toEqual({
      longitudeMinima: -47,
      latitudeMinima: -24,
      longitudeMaxima: -46,
      latitudeMaxima: -23,
    });
  });

  it('considera todas as partes de um MultiPolygon', () => {
    expect(calcularBoundingBox(multipoligono)).toEqual({
      longitudeMinima: -50,
      latitudeMinima: -25,
      longitudeMaxima: -44,
      latitudeMaxima: -21,
    });
  });

  it('considera todos os anéis do polígono', () => {
    const geometria: GeometriaTerritorio = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
          [0, 0],
        ],
        [
          [3, 3],
          [7, 3],
          [7, 7],
          [3, 7],
          [3, 3],
        ],
      ],
    };

    expect(calcularBoundingBox(geometria)).toEqual({
      longitudeMinima: 0,
      latitudeMinima: 0,
      longitudeMaxima: 10,
      latitudeMaxima: 10,
    });
  });

  it('rejeita geometrias sem coordenadas', () => {
    const geometria: GeometriaTerritorio = {
      type: 'Polygon',
      coordinates: [],
    };

    expect(() => calcularBoundingBox(geometria))
      .toThrow('Não foi possível calcular o bounding box.');
  });

  it('rejeita coordenadas não finitas', () => {
    const geometria: GeometriaTerritorio = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [Number.NaN, 5],
          [10, 10],
          [0, 0],
        ],
      ],
    };

    expect(() => calcularBoundingBox(geometria))
      .toThrow('Geometria contém coordenadas inválidas.');
  });
});

describe('pontoDentroBoundingBox', () => {
  const box = {
    longitudeMinima: -47,
    latitudeMinima: -24,
    longitudeMaxima: -46,
    latitudeMaxima: -23,
  };

  it('aceita ponto dentro do retângulo', () => {
    expect(
      pontoDentroBoundingBox(-46.5, -23.5, box),
    ).toBe(true);
  });

  it('rejeita ponto fora do retângulo', () => {
    expect(
      pontoDentroBoundingBox(-48, -23.5, box),
    ).toBe(false);
  });

  it('aceita ponto exatamente na borda', () => {
    expect(
      pontoDentroBoundingBox(-47, -23.5, box),
    ).toBe(true);
  });

  it('aceita ponto exatamente no vértice', () => {
    expect(
      pontoDentroBoundingBox(-47, -24, box),
    ).toBe(true);
  });

  it('rejeita ponto acima do limite de latitude', () => {
    expect(
      pontoDentroBoundingBox(-46.5, -22, box),
    ).toBe(false);
  });

  it('rejeita ponto abaixo do limite de latitude', () => {
    expect(
      pontoDentroBoundingBox(-46.5, -25, box),
    ).toBe(false);
  });
});
