
import { basename } from 'node:path';

export interface PeriodoPlanilhaCriminal {
  anoReferencia: number;
  mesReferencia: number;
}

export function extrairPeriodoPlanilha(
  caminhoArquivo: string,
): PeriodoPlanilhaCriminal {
  const nomeArquivo = basename(caminhoArquivo);

  const resultado = /^crimes_(\d{4})-(\d{2})\.xlsx$/i.exec(
    nomeArquivo,
  );

  if (!resultado) {
    throw new Error(
      'Nome de arquivo inválido. ' +
      'Formato esperado: crimes_AAAA-MM.xlsx.',
    );
  }

  const anoReferencia = Number(resultado[1]);
  const mesReferencia = Number(resultado[2]);

  if (anoReferencia < 1900 || anoReferencia > 2100) {
    throw new Error(
      'Ano de referência fora dos limites permitidos.',
    );
  }

  if (mesReferencia < 1 || mesReferencia > 12) {
    throw new Error(
      'Mês de referência inválido.',
    );
  }

  return {
    anoReferencia,
    mesReferencia,
  };
}
