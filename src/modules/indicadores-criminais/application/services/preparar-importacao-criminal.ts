
import { createWriteStream } from 'node:fs';
import {
  mkdtemp,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { finished } from 'node:stream/promises';

import { lerRegistrosPlanilhaCriminal } from '../parsers/ler-planilha-criminal.js';

export interface ImportacaoCriminalPreparada {
  caminhoTemporario: string;
  totalRegistros: number;

  limpar(): Promise<void>;
}

export async function prepararImportacaoCriminal(
  caminhoPlanilha: string,
): Promise<ImportacaoCriminalPreparada> {
  const diretorio = await mkdtemp(
    join(tmpdir(), 'aurora-importacao-criminal-'),
  );

  const caminhoTemporario = join(
    diretorio,
    'ocorrencias.jsonl',
  );

  const escrita = createWriteStream(caminhoTemporario, {
    encoding: 'utf8',
  });

  let totalRegistros = 0;

  const limpar = async (): Promise<void> => {
    await rm(diretorio, {
      recursive: true,
      force: true,
    });
  };

  try {
    for await (
      const registro of lerRegistrosPlanilhaCriminal(
        caminhoPlanilha,
      )
    ) {
      const linha = `${JSON.stringify(registro)}\n`;

      if (!escrita.write(linha)) {
        await once(escrita, 'drain');
      }

      totalRegistros++;
    }

    escrita.end();
    await finished(escrita);

    return {
      caminhoTemporario,
      totalRegistros,
      limpar,
    };
  } catch (erro) {
    escrita.destroy();

    try {
      await finished(escrita);
    } catch {
      // O erro original da leitura será preservado.
    }

    await limpar();

    throw erro;
  }
}
