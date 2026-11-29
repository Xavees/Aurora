
import { describe, expect, it } from 'vitest';

import { validarGeometriaTerritorio } from './validar-geometria-territorio.js';

const anelValido = [
  [-46.7, -23.5],
  [-46.6, -23.5],
  [-46.6, -23.6],
  [-46.7, -23.5],
];

describe('validarGeometriaTerritorio', () => {
  it('aceita um Polygon válido', () => {
    const geometria = {
      type: 'Polygon',
      coordinates: [anelValido],
    };

    expect(validarGeometriaTerritorio(geometria))
      .toEqual(geometria);
  });

  it('aceita um MultiPolygon válido', () => {
    const geometria = {
      type: 'MultiPolygon',
      coordinates: [[anelValido], [anelValido]],
    };

    expect(validarGeometriaTerritorio(geometria))
      .toEqual(geometria);
  });

  it('rejeita coordenadas fora dos limites', () => {
    expect(() =>
      validarGeometriaTerritorio({
        type: 'Polygon',
        coordinates: [[
          [200, -23],
          [-46, -23],
          [-46, -24],
          [200, -23],
        ]],
      }),
    ).toThrow();
  });

  it('rejeita anéis abertos', () => {
    expect(() =>
      validarGeometriaTerritorio({
        type: 'Polygon',
        coordinates: [[
          [-46, -23],
          [-45, -23],
          [-45, -24],
          [-44, -24],
        ]],
      }),
    ).toThrow();
  });

  it('rejeita geometrias desconhecidas', () => {
    expect(() =>
      validarGeometriaTerritorio({
        type: 'Point',
        coordinates: [-46.6, -23.5],
      }),
    ).toThrow();
  });
});
