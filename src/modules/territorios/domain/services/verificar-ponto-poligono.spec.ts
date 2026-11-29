
import { describe, expect, it } from 'vitest';

import { verificarPontoPoligono } from './verificar-ponto-poligono.js';

import type {
  GeometriaTerritorio,
} from '../entities/territorio.entity.js';

describe('verificarPontoPoligono', () => {
  // Quadrado fictício utilizado para testar a geometria.
  const quadrado: GeometriaTerritorio = {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
        [0, 0],
      ],
    ],
  };

  // Polígono com uma região interna excluída.
  const poligonoComBuraco: GeometriaTerritorio = {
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

  // Duas regiões separadas pertencentes à mesma geometria.
  const multipoligono: GeometriaTerritorio = {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [0, 0],
          [4, 0],
          [4, 4],
          [0, 4],
          [0, 0],
        ],
      ],
      [
        [
          [10, 10],
          [14, 10],
          [14, 14],
          [10, 14],
          [10, 10],
        ],
      ],
    ],
  };

  it('identifica ponto dentro de um Polygon', () => {
    expect(
      verificarPontoPoligono(5, 5, quadrado),
    ).toBe('DENTRO');
  });

  it('identifica ponto fora de um Polygon', () => {
    expect(
      verificarPontoPoligono(15, 5, quadrado),
    ).toBe('FORA');
  });

  it('identifica ponto sobre uma aresta', () => {
    expect(
      verificarPontoPoligono(0, 5, quadrado),
    ).toBe('FRONTEIRA');
  });

  it('identifica ponto sobre um vértice', () => {
    expect(
      verificarPontoPoligono(0, 0, quadrado),
    ).toBe('FRONTEIRA');
  });

  it('identifica ponto dentro de um buraco', () => {
    expect(
      verificarPontoPoligono(5, 5, poligonoComBuraco),
    ).toBe('FORA');
  });

  it('identifica ponto sobre a borda de um buraco', () => {
    expect(
      verificarPontoPoligono(3, 5, poligonoComBuraco),
    ).toBe('FRONTEIRA');
  });

  it('identifica ponto na área válida de polígono com buraco', () => {
    expect(
      verificarPontoPoligono(2, 2, poligonoComBuraco),
    ).toBe('DENTRO');
  });

  it('identifica ponto na primeira parte de um MultiPolygon', () => {
    expect(
      verificarPontoPoligono(2, 2, multipoligono),
    ).toBe('DENTRO');
  });

  it('identifica ponto na segunda parte de um MultiPolygon', () => {
    expect(
      verificarPontoPoligono(12, 12, multipoligono),
    ).toBe('DENTRO');
  });

  it('identifica ponto fora de todas as partes', () => {
    expect(
      verificarPontoPoligono(7, 7, multipoligono),
    ).toBe('FORA');
  });

  it('rejeita latitude inválida', () => {
    expect(() =>
      verificarPontoPoligono(0, 95, quadrado),
    ).toThrow('Coordenadas geográficas inválidas.');
  });

  it('rejeita longitude inválida', () => {
    expect(() =>
      verificarPontoPoligono(-200, 0, quadrado),
    ).toThrow('Coordenadas geográficas inválidas.');
  });

  it('rejeita coordenadas não finitas', () => {
    expect(() =>
      verificarPontoPoligono(
        Number.NaN,
        5,
        quadrado,
      ),
    ).toThrow('Coordenadas geográficas inválidas.');
  });
});
