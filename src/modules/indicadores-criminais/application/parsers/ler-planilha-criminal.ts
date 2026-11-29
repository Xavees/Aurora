
import ExcelJS from 'exceljs';

import type {
  RegistroPlanilhaCriminal,
} from './tipos-planilha-criminal.js';

const COLUNAS_ESPERADAS = [
  'tipo_crime',
  'descricao',
  'latitude',
  'longitude',
  'bairro_nome',
] as const;

// Converte valores das células em texto.
function lerTexto(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '';
  }

  if (typeof valor === 'string') {
    return valor.trim();
  }

  if (typeof valor === 'number') {
    return String(valor);
  }

  throw new Error(
    'A planilha contém um valor de texto inválido.',
  );
}

// Extrai os valores posicionais da linha do ExcelJS.
// A posição zero é reservada pelo ExcelJS.
function obterValoresLinha(
  valores: ExcelJS.CellValue[] | {
    [key: string]: ExcelJS.CellValue;
  },
): unknown[] {
  if (!Array.isArray(valores)) {
    throw new Error(
      'Formato de linha não suportado na planilha.',
    );
  }

  return valores.slice(1);
}

// Valida e converte latitude e longitude.
function lerCoordenada(
  valor: unknown,
  campo: 'latitude' | 'longitude',
  numeroLinha: number,
): number {
  if (
    typeof valor !== 'string' &&
    typeof valor !== 'number'
  ) {
    throw new Error(
      `Linha ${numeroLinha}: ${campo} inválida.`,
    );
  }

  const numero =
    typeof valor === 'number'
      ? valor
      : Number(valor.trim().replace(',', '.'));

  const limite = campo === 'latitude' ? 90 : 180;

  if (
    !Number.isFinite(numero) ||
    numero < -limite ||
    numero > limite
  ) {
    throw new Error(
      `Linha ${numeroLinha}: ${campo} fora dos limites válidos.`,
    );
  }

  return numero;
}

// Verifica se as cinco colunas estão corretas.
function validarCabecalho(
  valores: unknown[],
): string[] {
  const colunas = COLUNAS_ESPERADAS.map(
    (_, indice) => lerTexto(valores[indice]),
  );

  for (
    let indice = 0;
    indice < COLUNAS_ESPERADAS.length;
    indice++
  ) {
    if (colunas[indice] !== COLUNAS_ESPERADAS[indice]) {
      throw new Error(
        `Cabeçalho inválido na coluna ${indice + 1}. ` +
        `Esperado: ${COLUNAS_ESPERADAS[indice]}. ` +
        `Recebido: ${colunas[indice]}.`,
      );
    }
  }

  if (valores.length > COLUNAS_ESPERADAS.length) {
    throw new Error(
      'A planilha possui colunas adicionais inesperadas.',
    );
  }

  return colunas;
}

// Lê e valida somente o cabeçalho.
// Mantida para os testes unitários existentes.
export async function lerCabecalhoPlanilhaCriminal(
  caminhoArquivo: string,
): Promise<string[]> {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.readFile(caminhoArquivo);

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new Error(
      'A planilha criminal não possui nenhuma aba.',
    );
  }

  const valores = obterValoresLinha(
    worksheet.getRow(1).values,
  );

  return validarCabecalho(valores);
}

// Lê as ocorrências progressivamente, por streaming.
export async function* lerRegistrosPlanilhaCriminal(
  caminhoArquivo: string,
): AsyncGenerator<RegistroPlanilhaCriminal> {
  const workbook = new ExcelJS.stream.xlsx.WorkbookReader(
    caminhoArquivo,
    {
      worksheets: 'emit',
      sharedStrings: 'cache',
      hyperlinks: 'ignore',
      styles: 'ignore',
    },
  );

  let encontrouAba = false;

  for await (const worksheet of workbook) {
    if (encontrouAba) {
      throw new Error(
        'A planilha possui mais de uma aba.',
      );
    }

    encontrouAba = true;

    let cabecalhoValidado = false;

    for await (const row of worksheet) {
      const valores = obterValoresLinha(row.values);

      // A primeira linha deve conter o cabeçalho.
      if (!cabecalhoValidado) {
        if (row.number !== 1) {
          throw new Error(
            'A primeira linha deve conter o cabeçalho.',
          );
        }

        validarCabecalho(valores);
        cabecalhoValidado = true;

        continue;
      }

      // Ignora linhas completamente vazias.
      const linhaVazia = valores.every(
        (valor) =>
          valor === null ||
          valor === undefined ||
          valor === '',
      );

      if (linhaVazia) {
        continue;
      }

      const tipoCrime = lerTexto(valores[0]);

      if (!tipoCrime) {
        throw new Error(
          `Linha ${row.number}: tipo_crime obrigatório.`,
        );
      }

      const descricao = lerTexto(valores[1]);
      const bairroOriginal = lerTexto(valores[4]);

      const latitude = lerCoordenada(
        valores[2],
        'latitude',
        row.number,
      );

      const longitude = lerCoordenada(
        valores[3],
        'longitude',
        row.number,
      );

      // Entrega um registro validado por vez.
      yield {
        numeroLinha: row.number,
        tipoCrime,
        descricao: descricao || null,
        bairroOriginal: bairroOriginal || null,
        latitude,
        longitude,
      };
    }

    if (!cabecalhoValidado) {
      throw new Error(
        'A planilha não possui cabeçalho.',
      );
    }
  }

  if (!encontrouAba) {
    throw new Error(
      'A planilha criminal não possui nenhuma aba.',
    );
  }
}
