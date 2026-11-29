
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { lerGeoJsonTerritorios } from '../../application/parsers/ler-geojson-territorios.js';

import { verificarPontoPoligono } from './verificar-ponto-poligono.js';

import {
  calcularBoundingBox,
  pontoDentroBoundingBox,
} from './calcular-bounding-box.js';

const LONGITUDE = -46.69486345;
const LATITUDE = -23.63361808;

describe('Diagnóstico da ocorrência 25111', () => {
  it('verifica a coordenada contra São Paulo', async () => {
    const caminho = resolve(
      'data/importacao/bairros_corrigido.geojson',
    );

    const conteudo: unknown = JSON.parse(
      await readFile(caminho, 'utf8'),
    );

    const territorios = lerGeoJsonTerritorios(conteudo);

    const saoPaulo = territorios.find(
      (territorio) =>
        territorio.codigoOficial === '3550308',
    );

    expect(saoPaulo).toBeDefined();

    const geometria = saoPaulo!.geometria;

    const boundingBox = calcularBoundingBox(geometria);

    const dentroBoundingBox = pontoDentroBoundingBox(
      LONGITUDE,
      LATITUDE,
      boundingBox,
    );

    const posicao = verificarPontoPoligono(
      LONGITUDE,
      LATITUDE,
      geometria,
    );

    console.log('\n=== OCORRÊNCIA 25111 ===');
    console.log('Município:', saoPaulo!.nome);
    console.log('Bounding Box:', boundingBox);
    console.log(
      'Dentro do Bounding Box:',
      dentroBoundingBox,
    );
    console.log('Resultado do polígono:', posicao);

    // Teste diagnóstico: verificamos se a
    // classificação foi obtida corretamente.
    // Ainda não presumimos que seja DENTRO.
    expect(['DENTRO', 'FORA', 'FRONTEIRA'])
      .toContain(posicao);
  });
});
