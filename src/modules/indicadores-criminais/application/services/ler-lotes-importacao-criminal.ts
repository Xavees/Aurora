
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

import type {
  RegistroPlanilhaCriminal,
} from '../parsers/tipos-planilha-criminal.js';

const TAMANHO_LOTE_PADRAO = 500;

export async function* lerLotesImportacaoCriminal(
  caminhoTemporario: string,
  tamanhoLote = TAMANHO_LOTE_PADRAO,
): AsyncGenerator<RegistroPlanilhaCriminal[]> {
  if (
    !Number.isInteger(tamanhoLote) ||
    tamanhoLote < 1 ||
    tamanhoLote > 500
  ) {
    throw new Error(
      'O tamanho do lote deve ser um inteiro entre 1 e 500.',
    );
  }

  const arquivo = createReadStream(caminhoTemporario, {
    encoding: 'utf8',
  });

  const leitor = createInterface({
    input: arquivo,
    crlfDelay: Infinity,
  });

  let lote: RegistroPlanilhaCriminal[] = [];
  let numeroLinhaJsonl = 0;

  try {
    for await (const linha of leitor) {
      numeroLinhaJsonl++;

      if (!linha.trim()) {
        continue;
      }

      let registro: RegistroPlanilhaCriminal;

      try {
        registro = JSON.parse(
          linha,
        ) as RegistroPlanilhaCriminal;
      } catch {
        throw new Error(
          `JSONL inválido na linha ${numeroLinhaJsonl}.`,
        );
      }

      lote.push(registro);

      if (lote.length === tamanhoLote) {
        yield lote;
        lote = [];
      }
    }

    if (lote.length > 0) {
      yield lote;
    }
  } finally {
    leitor.close();
    arquivo.destroy();
  }
}
