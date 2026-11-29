
import { afterEach, describe, expect, it } from 'vitest';

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { calcularHashArquivo } from './calcular-hash-arquivo.js';

describe('calcularHashArquivo', () => {
  const diretorios: string[] = [];

  async function criarArquivo(
    conteudo: string,
  ): Promise<string> {
    const diretorio = await mkdtemp(
      join(tmpdir(), 'aurora-hash-'),
    );

    diretorios.push(diretorio);

    const caminho = join(diretorio, 'arquivo.txt');

    await writeFile(caminho, conteudo);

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

  it('gera um SHA-256 de 64 caracteres', async () => {
    const caminho = await criarArquivo('Aurora');

    const hash = await calcularHashArquivo(caminho);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('gera hashes iguais para arquivos idênticos', async () => {
    const primeiro = await criarArquivo('Mesmo conteúdo');
    const segundo = await criarArquivo('Mesmo conteúdo');

    expect(
      await calcularHashArquivo(primeiro),
    ).toBe(
      await calcularHashArquivo(segundo),
    );
  });

  it('gera hashes diferentes para conteúdos diferentes', async () => {
    const primeiro = await criarArquivo('Janeiro');
    const segundo = await criarArquivo('Fevereiro');

    expect(
      await calcularHashArquivo(primeiro),
    ).not.toBe(
      await calcularHashArquivo(segundo),
    );
  });

  it('rejeita arquivos inexistentes', async () => {
    await expect(
      calcularHashArquivo('/arquivo/inexistente.xlsx'),
    ).rejects.toThrow();
  });
});
