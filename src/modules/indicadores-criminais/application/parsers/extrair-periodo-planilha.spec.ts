
import { describe, expect, it } from 'vitest';

import { extrairPeriodoPlanilha } from './extrair-periodo-planilha.js';

describe('extrairPeriodoPlanilha', () => {
  it('identifica janeiro de 2022', () => {
    expect(
      extrairPeriodoPlanilha('crimes_2022-01.xlsx'),
    ).toEqual({
      anoReferencia: 2022,
      mesReferencia: 1,
    });
  });

  it('identifica dezembro de 2022', () => {
    expect(
      extrairPeriodoPlanilha('crimes_2022-12.xlsx'),
    ).toEqual({
      anoReferencia: 2022,
      mesReferencia: 12,
    });
  });

  it('aceita um caminho completo', () => {
    expect(
      extrairPeriodoPlanilha(
        '/workspace/data/importacao/crimes_2022-06.xlsx',
      ),
    ).toEqual({
      anoReferencia: 2022,
      mesReferencia: 6,
    });
  });

  it('rejeita mês zero', () => {
    expect(() =>
      extrairPeriodoPlanilha('crimes_2022-00.xlsx'),
    ).toThrow('Mês de referência inválido.');
  });

  it('rejeita mês maior que 12', () => {
    expect(() =>
      extrairPeriodoPlanilha('crimes_2022-13.xlsx'),
    ).toThrow('Mês de referência inválido.');
  });

  it('rejeita ano fora dos limites', () => {
    expect(() =>
      extrairPeriodoPlanilha('crimes_1800-01.xlsx'),
    ).toThrow(
      'Ano de referência fora dos limites permitidos.',
    );
  });

  it('rejeita nomes com formato incorreto', () => {
    expect(() =>
      extrairPeriodoPlanilha('crimes_janeiro_2022.xlsx'),
    ).toThrow(
      'Nome de arquivo inválido.',
    );
  });

  it('rejeita arquivos de outros formatos', () => {
    expect(() =>
      extrairPeriodoPlanilha('crimes_2022-01.csv'),
    ).toThrow(
      'Nome de arquivo inválido.',
    );
  });
});
