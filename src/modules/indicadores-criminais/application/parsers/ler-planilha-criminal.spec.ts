
import { afterEach, describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { lerCabecalhoPlanilhaCriminal } from './ler-planilha-criminal.js';

describe('lerCabecalhoPlanilhaCriminal', () => {
  const diretoriosTemporarios: string[] = [];

  async function criarPlanilha(
    cabecalhos: string[],
  ): Promise<string> {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-crimes-'),
    );

    diretoriosTemporarios.push(diretorio);

    const caminho = join(diretorio, 'teste.xlsx');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Crimes');

    worksheet.addRow(cabecalhos);

    await workbook.xlsx.writeFile(caminho);

    return caminho;
  }

  afterEach(async () => {
    for (const diretorio of diretoriosTemporarios) {
      await rm(diretorio, {
        recursive: true,
        force: true,
      });
    }

    diretoriosTemporarios.length = 0;
  });

  it('aceita o cabeçalho esperado', async () => {
    const caminho = await criarPlanilha([
      'tipo_crime',
      'descricao',
      'latitude',
      'longitude',
      'bairro_nome',
    ]);

    const resultado = await lerCabecalhoPlanilhaCriminal(
      caminho,
    );

    expect(resultado).toEqual([
      'tipo_crime',
      'descricao',
      'latitude',
      'longitude',
      'bairro_nome',
    ]);
  });

  it('rejeita coluna obrigatória incorreta', async () => {
    const caminho = await criarPlanilha([
      'crime',
      'descricao',
      'latitude',
      'longitude',
      'bairro_nome',
    ]);

    await expect(
      lerCabecalhoPlanilhaCriminal(caminho),
    ).rejects.toThrow(
      'Cabeçalho inválido na coluna 1',
    );
  });

  it('rejeita colunas adicionais', async () => {
    const caminho = await criarPlanilha([
      'tipo_crime',
      'descricao',
      'latitude',
      'longitude',
      'bairro_nome',
      'data_ocorrencia',
    ]);

    await expect(
      lerCabecalhoPlanilhaCriminal(caminho),
    ).rejects.toThrow(
      'A planilha possui colunas adicionais inesperadas.',
    );
  });

  it('rejeita planilha sem abas', async () => {
    // Um arquivo XLSX gerado sem abas pode não ser
    // aceito pelo próprio ExcelJS. Por isso, testamos
    // esse cenário por meio de uma planilha com aba
    // vazia e cabeçalho ausente.
    const caminho = await criarPlanilha([]);

    await expect(
      lerCabecalhoPlanilhaCriminal(caminho),
    ).rejects.toThrow('Cabeçalho inválido');
  });
});
