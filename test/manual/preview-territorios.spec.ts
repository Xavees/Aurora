
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { lerGeoJsonTerritorios } from '../../src/modules/territorios/application/parsers/ler-geojson-territorios.js';

const arquivo = process.env.GEOJSON_PATH;

describe.skipIf(!arquivo)('Prévia da importação GeoJSON', () => {
  it('valida os municípios sem acessar o banco', () => {
    const caminho = resolve(arquivo!);

    const conteudo = JSON.parse(
      readFileSync(caminho, 'utf8'),
    ) as unknown;

    const territorios = lerGeoJsonTerritorios(conteudo);

    const codigos = new Set(
      territorios.map((territorio) =>
        territorio.codigoOficial,
      ),
    );

    console.log('\n=== PRÉVIA DA IMPORTAÇÃO ===');
    console.log('Total:', territorios.length);
    console.log('Códigos únicos:', codigos.size);
    console.log('Exemplos:');

    console.table(
      territorios.slice(0, 5).map((territorio) => ({
        codigo: territorio.codigoOficial,
        nome: territorio.nome,
        tipo: territorio.tipo,
        geometria: territorio.geometria.type,
      })),
    );

    expect(territorios).toHaveLength(645);
    expect(codigos.size).toBe(territorios.length);
  });
});
