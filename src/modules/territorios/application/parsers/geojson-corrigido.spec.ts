
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { lerGeoJsonTerritorios } from './ler-geojson-territorios.js';

import { verificarPontoPoligono } from '../../domain/services/verificar-ponto-poligono.js';

import type {
  DadosCriacaoTerritorio,
} from '../../domain/repositories/territorio.repository.js';

const CAMINHO_GEOJSON = resolve(
  'data/importacao/bairros_corrigido.geojson',
);

const MUNICIPIOS_CORRIGIDOS = [
  '3555406', // Ubatuba
  '3520400', // Ilhabela
  '3550704', // São Sebastião
  '3537602', // Peruíbe
  '3510500', // Caraguatatuba
  '3506359', // Bertioga
  '3509908', // Cananéia
];

describe('GeoJSON corrigido dos municípios', () => {
  let territorios: DadosCriacaoTerritorio[];

  beforeAll(async () => {
    const conteudo = JSON.parse(
      await readFile(CAMINHO_GEOJSON, 'utf8'),
    ) as unknown;

    territorios = lerGeoJsonTerritorios(conteudo);
  });

  it('preserva os 645 municípios', () => {
    expect(territorios).toHaveLength(645);

    const codigos = territorios.map(
      (territorio) => territorio.codigoOficial,
    );

    expect(new Set(codigos).size).toBe(645);
  });

  it('representa os sete municípios corrigidos como MultiPolygon', () => {
    for (const codigo of MUNICIPIOS_CORRIGIDOS) {
      const municipio = territorios.find(
        (territorio) =>
          territorio.codigoOficial === codigo,
      );

      expect(municipio).toBeDefined();
      expect(municipio?.geometria.type).toBe(
        'MultiPolygon',
      );
    }
  });

  it('preserva São Pedro como Polygon', () => {
    const saoPedro = territorios.find(
      (territorio) =>
        territorio.codigoOficial === '3550407',
    );

    expect(saoPedro?.geometria.type).toBe('Polygon');
    expect(
      saoPedro?.geometria.coordinates,
    ).toHaveLength(2);
  });

  it('identifica a ocorrência 14549 dentro de Caraguatatuba', () => {
    const caraguatatuba = territorios.find(
      (territorio) =>
        territorio.codigoOficial === '3510500',
    );

    expect(caraguatatuba).toBeDefined();

    const resultado = verificarPontoPoligono(
      -45.43438680,
      -23.67272791,
      caraguatatuba!.geometria,
    );

    expect(resultado).toBe('DENTRO');
  });
});
