
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import ExcelJS from 'exceljs';

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { lerRegistrosPlanilhaCriminal } from './ler-planilha-criminal.js';

import type {
  RegistroPlanilhaCriminal,
} from './tipos-planilha-criminal.js';

describe('lerRegistrosPlanilhaCriminal', () => {
  const diretoriosTemporarios: string[] = [];

  const cabecalho = [
    'tipo_crime',
    'descricao',
    'latitude',
    'longitude',
    'bairro_nome',
  ];

  async function criarPlanilha(
    linhas: unknown[][],
    segundaAba = false,
  ): Promise<string> {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-crimes-stream-'),
    );

    diretoriosTemporarios.push(diretorio);

    const caminho = join(diretorio, 'crimes-teste.xlsx');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Crimes');

    worksheet.addRow(cabecalho);

    for (const linha of linhas) {
      worksheet.addRow(linha as ExcelJS.CellValue[]);
    }

    if (segundaAba) {
      const outra = workbook.addWorksheet('Outra aba');
      outra.addRow(cabecalho);
    }

    await workbook.xlsx.writeFile(caminho);

    return caminho;
  }

  async function coletarRegistros(
    caminho: string,
  ): Promise<RegistroPlanilhaCriminal[]> {
    const registros: RegistroPlanilhaCriminal[] = [];

    for await (
      const registro of lerRegistrosPlanilhaCriminal(caminho)
    ) {
      registros.push(registro);
    }

    return registros;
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

  it('lê e converte uma ocorrência válida', async () => {
    const caminho = await criarPlanilha([
      [
        'Roubo (art. 157)',
        'Roubo em via pública',
        '-23,55000000',
        '-46,63000000',
        'Sé',
      ],
    ]);

    const registros = await coletarRegistros(caminho);

    expect(registros).toEqual([
      {
        numeroLinha: 2,
        tipoCrime: 'Roubo (art. 157)',
        descricao: 'Roubo em via pública',
        latitude: -23.55,
        longitude: -46.63,
        bairroOriginal: 'Sé',
      },
    ]);
  });

  it('preserva ocorrências com conteúdo repetido', async () => {
    const linha = [
      'Furto',
      'Furto em via pública',
      -23.55,
      -46.63,
      'Centro',
    ];

    const caminho = await criarPlanilha([
      linha,
      linha,
    ]);

    const registros = await coletarRegistros(caminho);

    expect(registros).toHaveLength(2);
    expect(registros[0]?.numeroLinha).toBe(2);
    expect(registros[1]?.numeroLinha).toBe(3);

    expect(registros[0]?.tipoCrime).toBe(
      registros[1]?.tipoCrime,
    );
  });

  it('ignora linhas vazias e preserva o número original', async () => {
    const caminho = await criarPlanilha([
      ['Furto', 'Descrição', -23.55, -46.63, 'Centro'],
      [],
      ['Roubo', 'Descrição', -23.56, -46.64, 'Sé'],
    ]);

    const registros = await coletarRegistros(caminho);

    expect(registros).toHaveLength(2);
    expect(registros[0]?.numeroLinha).toBe(2);
    expect(registros[1]?.numeroLinha).toBe(4);
  });

  it('rejeita latitude fora dos limites', async () => {
    const caminho = await criarPlanilha([
      ['Roubo', 'Descrição', -95, -46.63, 'Centro'],
    ]);

    await expect(
      coletarRegistros(caminho),
    ).rejects.toThrow(
      'Linha 2: latitude fora dos limites válidos.',
    );
  });

  it('rejeita longitude fora dos limites', async () => {
    const caminho = await criarPlanilha([
      ['Roubo', 'Descrição', -23.55, -200, 'Centro'],
    ]);

    await expect(
      coletarRegistros(caminho),
    ).rejects.toThrow(
      'Linha 2: longitude fora dos limites válidos.',
    );
  });

  it('rejeita ocorrência sem tipo de crime', async () => {
    const caminho = await criarPlanilha([
      [null, 'Descrição', -23.55, -46.63, 'Centro'],
    ]);

    await expect(
      coletarRegistros(caminho),
    ).rejects.toThrow(
      'Linha 2: tipo_crime obrigatório.',
    );
  });

  it('rejeita arquivo com mais de uma aba', async () => {
    const caminho = await criarPlanilha(
      [
        ['Roubo', 'Descrição', -23.55, -46.63, 'Centro'],
      ],
      true,
    );

    await expect(
      coletarRegistros(caminho),
    ).rejects.toThrow(
      'A planilha possui mais de uma aba.',
    );
  });
});
