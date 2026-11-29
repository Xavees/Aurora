
import { describe, expect, it } from 'vitest';

import { resolve } from 'node:path';
import { access } from 'node:fs/promises';

import { lerRegistrosPlanilhaCriminal } from '../../src/modules/indicadores-criminais/application/parsers/ler-planilha-criminal.js';

describe('Pré-visualização das ocorrências criminais', () => {
  it('lê a planilha de janeiro sem acessar o banco', async () => {
    const caminho = resolve(
      'data/importacao/crimes_2022-01.xlsx',
    );

    await access(caminho);

    let total = 0;
    let semBairro = 0;

    const primeirosRegistros: Array<{
      numeroLinha: number;
      tipoCrime: string;
      latitude: number;
      longitude: number;
      bairroOriginal: string | null;
    }> = [];

    for await (
      const registro of lerRegistrosPlanilhaCriminal(caminho)
    ) {
      total++;

      if (registro.bairroOriginal === null) {
        semBairro++;
      }

      // Guarda somente os três primeiros registros,
      // evitando carregar a planilha inteira na memória.
      if (primeirosRegistros.length < 3) {
        primeirosRegistros.push({
          numeroLinha: registro.numeroLinha,
          tipoCrime: registro.tipoCrime,
          latitude: registro.latitude,
          longitude: registro.longitude,
          bairroOriginal: registro.bairroOriginal,
        });
      }
    }

    console.log('\n=== PRÉ-VISUALIZAÇÃO CRIMINAL ===');
    console.log('Arquivo: crimes_2022-01.xlsx');
    console.log('Registros lidos:', total);
    console.log('Registros sem bairro:', semBairro);
    console.log('Primeiros registros:', primeirosRegistros);

   
expect(total).toBe(26_295);

expect(primeirosRegistros).toHaveLength(3);

expect(
  primeirosRegistros.every(
    (registro) =>
      Number.isFinite(registro.latitude) &&
      Number.isFinite(registro.longitude),
  ),
).toBe(true);

  }, 120_000);
});
