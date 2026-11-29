
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import ExcelJS from 'exceljs';

import {
  access,
  mkdtemp,
  readFile,
  rm,
} from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { prepararImportacaoCriminal } from './preparar-importacao-criminal.js';

describe('prepararImportacaoCriminal', () => {
  const diretorios: string[] = [];

  const cabecalho = [
    'tipo_crime',
    'descricao',
    'latitude',
    'longitude',
    'bairro_nome',
  ];

  async function criarPlanilha(
    linhas: ExcelJS.CellValue[][],
  ): Promise<string> {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-preparacao-teste-'),
    );

    diretorios.push(diretorio);

    const caminho = join(diretorio, 'crimes-teste.xlsx');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Crimes');

    worksheet.addRow(cabecalho);

    for (const linha of linhas) {
      worksheet.addRow(linha);
    }

    await workbook.xlsx.writeFile(caminho);

    return caminho;
  }

  afterEach(async () => {
    for (const diretorio of diretorios) {
      await rm(diretorio, {
        recursive: true,
        force: true,
      });
    }

    diretorios.length = 0;
  });

  it('gera um JSONL com os registros validados', async () => {
    const caminho = await criarPlanilha([
      [
        'Roubo',
        'Roubo em via pública',
        -23.55,
        -46.63,
        'Sé',
      ],
      [
        'Furto',
        'Furto em comércio',
        -23.56,
        -46.64,
        'Centro',
      ],
    ]);

    const preparada = await prepararImportacaoCriminal(
      caminho,
    );

    try {
      expect(preparada.totalRegistros).toBe(2);

      const conteudo = await readFile(
        preparada.caminhoTemporario,
        'utf8',
      );

      const linhas = conteudo.trim().split('\n');

      expect(linhas).toHaveLength(2);

      expect(JSON.parse(linhas[0])).toMatchObject({
        numeroLinha: 2,
        tipoCrime: 'Roubo',
        latitude: -23.55,
        longitude: -46.63,
        bairroOriginal: 'Sé',
      });

      expect(JSON.parse(linhas[1])).toMatchObject({
        numeroLinha: 3,
        tipoCrime: 'Furto',
      });
    } finally {
      await preparada.limpar();
    }
  });

  it('preserva registros repetidos', async () => {
    const linha: ExcelJS.CellValue[] = [
      'Roubo',
      'Descrição',
      -23.55,
      -46.63,
      'Centro',
    ];

    const caminho = await criarPlanilha([linha, linha]);

    const preparada = await prepararImportacaoCriminal(
      caminho,
    );

    try {
      expect(preparada.totalRegistros).toBe(2);

      const conteudo = await readFile(
        preparada.caminhoTemporario,
        'utf8',
      );

      const registros = conteudo
        .trim()
        .split('\n')
        .map((texto) => JSON.parse(texto));

      expect(registros[0].numeroLinha).toBe(2);
      expect(registros[1].numeroLinha).toBe(3);
    } finally {
      await preparada.limpar();
    }
  });

  it('remove o arquivo temporário ao chamar limpar', async () => {
    const caminho = await criarPlanilha([
      ['Furto', 'Descrição', -23.55, -46.63, 'Centro'],
    ]);

    const preparada = await prepararImportacaoCriminal(
      caminho,
    );

    await preparada.limpar();

    await expect(
      access(preparada.caminhoTemporario),
    ).rejects.toThrow();
  });

  it('rejeita planilhas inválidas', async () => {
    const caminho = await criarPlanilha([
      ['Roubo', 'Descrição', -95, -46.63, 'Centro'],
    ]);

    await expect(
      prepararImportacaoCriminal(caminho),
    ).rejects.toThrow(
      'Linha 2: latitude fora dos limites válidos.',
    );
  });
});
