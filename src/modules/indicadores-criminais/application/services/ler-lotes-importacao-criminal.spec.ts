
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { lerLotesImportacaoCriminal } from './ler-lotes-importacao-criminal.js';

import type {
  RegistroPlanilhaCriminal,
} from '../parsers/tipos-planilha-criminal.js';

describe('lerLotesImportacaoCriminal', () => {
  const diretorios: string[] = [];

  function criarRegistro(
    numeroLinha: number,
  ): RegistroPlanilhaCriminal {
    return {
      numeroLinha,
      tipoCrime: 'Roubo',
      descricao: 'Registro de teste',
      bairroOriginal: 'Centro',
      latitude: -23.55,
      longitude: -46.63,
    };
  }

  async function criarJsonl(
    registros: RegistroPlanilhaCriminal[],
  ): Promise<string> {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-jsonl-teste-'),
    );

    diretorios.push(diretorio);

    const caminho = join(diretorio, 'ocorrencias.jsonl');

    const conteudo = registros
      .map((registro) => JSON.stringify(registro))
      .join('\n');

    await writeFile(caminho, conteudo, 'utf8');

    return caminho;
  }

  async function coletarLotes(
    caminho: string,
    tamanhoLote = 500,
  ): Promise<RegistroPlanilhaCriminal[][]> {
    const lotes: RegistroPlanilhaCriminal[][] = [];

    for await (
      const lote of lerLotesImportacaoCriminal(
        caminho,
        tamanhoLote,
      )
    ) {
      lotes.push(lote);
    }

    return lotes;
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

  it('divide 1001 registros em lotes de 500, 500 e 1', async () => {
    const registros = Array.from(
      { length: 1001 },
      (_, indice) => criarRegistro(indice + 2),
    );

    const caminho = await criarJsonl(registros);
    const lotes = await coletarLotes(caminho);

    expect(lotes.map((lote) => lote.length)).toEqual([
      500,
      500,
      1,
    ]);

    expect(lotes.flat()).toEqual(registros);
  });

  it('preserva registros com conteúdo repetido', async () => {
    const registros = [
      criarRegistro(2),
      criarRegistro(3),
    ];

    const caminho = await criarJsonl(registros);
    const lotes = await coletarLotes(caminho);

    expect(lotes.flat()).toHaveLength(2);
    expect(lotes[0]?.[0]?.numeroLinha).toBe(2);
    expect(lotes[0]?.[1]?.numeroLinha).toBe(3);
  });

  it('aceita um lote personalizado', async () => {
    const registros = Array.from(
      { length: 5 },
      (_, indice) => criarRegistro(indice + 2),
    );

    const caminho = await criarJsonl(registros);
    const lotes = await coletarLotes(caminho, 2);

    expect(lotes.map((lote) => lote.length)).toEqual([
      2,
      2,
      1,
    ]);
  });

  it('não produz lotes para arquivo vazio', async () => {
    const caminho = await criarJsonl([]);

    const lotes = await coletarLotes(caminho);

    expect(lotes).toEqual([]);
  });

  it.each([0, -1, 501, 1.5])(
    'rejeita tamanho de lote inválido: %s',
    async (tamanho) => {
      const caminho = await criarJsonl([
        criarRegistro(2),
      ]);

      await expect(
        coletarLotes(caminho, tamanho),
      ).rejects.toThrow(
        'O tamanho do lote deve ser um inteiro entre 1 e 500.',
      );
    },
  );

  it('rejeita JSONL malformado', async () => {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-jsonl-invalido-'),
    );

    diretorios.push(diretorio);

    const caminho = join(diretorio, 'invalido.jsonl');

    await writeFile(
      caminho,
      `${JSON.stringify(criarRegistro(2))}\n{invalido}`,
      'utf8',
    );

    await expect(
      coletarLotes(caminho),
    ).rejects.toThrow(
      'JSONL inválido na linha 2.',
    );
  });
});
