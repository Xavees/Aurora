import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConsultarIndicadoresMunicipioUseCase } from './consultar-indicadores-municipio.use-case.js';
import type { ImportacaoCriminal } from '../../domain/entities/importacao-criminal.entity.js';
import type { ImportacaoCriminalRepository } from '../../domain/repositories/importacao-criminal.repository.js';
import type { IndicadorCriminalRepository } from '../../domain/repositories/indicador-criminal.repository.js';

function criarCenario() {
  const importacoes: ImportacaoCriminal[] = Array.from(
    { length: 12 },
    (_, i) => ({
      id: String(i + 1),
      nomeArquivo: `mes-${i + 1}.xlsx`,
      hashArquivo: String(i),
      anoReferencia: 2022,
      mesReferencia: i + 1,
      fonte: 'Fixture',
      status: 'CONCLUIDA',
      totalRegistros: 10,
      registrosProcessados: 10,
      criadoEm: new Date('2022-01-01T00:00:00Z'),
      concluidoEm: new Date('2023-01-01T00:00:00Z'),
    }),
  );
  const resultado = {
    codigoOficial: '3550308',
    municipio: 'São Paulo',
    anoReferencia: 2022,
    totalOcorrencias: 120,
    porTipoCrime: [{ tipoCrime: 'Furto', total: 120 }],
    porMes: Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, total: 10 })),
  };
  const indicadores = {
    consultarPorMunicipio: vi
      .fn<IndicadorCriminalRepository['consultarPorMunicipio']>()
      .mockResolvedValue(resultado),
  } satisfies IndicadorCriminalRepository;
  const repositorioImportacoes = {
    buscarPorHash: vi.fn(),
    buscarPorId: vi.fn(),
    criar: vi.fn(),
    concluir: vi.fn(),
    registrarFalha: vi.fn(),
    buscarConcluidaPorPeriodoEFonte: vi.fn(),
    listarPorAno: vi
      .fn<ImportacaoCriminalRepository['listarPorAno']>()
      .mockResolvedValue(importacoes),
  } satisfies ImportacaoCriminalRepository;
  return {
    sut: new ConsultarIndicadoresMunicipioUseCase(
      indicadores,
      repositorioImportacoes,
    ),
    indicadores,
    repositorioImportacoes,
    importacoes,
    resultado,
  };
}

describe('ConsultarIndicadoresMunicipioUseCase', () => {
  it('consulta o município com as 12 importações completas e usa 2022 por padrão', async () => {
    const c = criarCenario();
    expect(await c.sut.executar('3550308')).toBe(c.resultado);
    expect(
      c.repositorioImportacoes.listarPorAno,
    ).toHaveBeenCalledExactlyOnceWith(2022);
    expect(c.indicadores.consultarPorMunicipio).toHaveBeenCalledExactlyOnceWith(
      '3550308',
      2022,
    );
  });

  it.each(['', '355030', '35503080', '35503A8', ' 3550308'])(
    'rejeita código IBGE inválido: %j',
    async (codigo) => {
      const c = criarCenario();
      await expect(c.sut.executar(codigo)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(c.repositorioImportacoes.listarPorAno).not.toHaveBeenCalled();
      expect(c.indicadores.consultarPorMunicipio).not.toHaveBeenCalled();
    },
  );

  it.each([0, -1, 2022.5, NaN, Infinity])(
    'rejeita ano inválido: %s',
    async (ano) => {
      const c = criarCenario();
      await expect(c.sut.executar('3550308', ano)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(c.repositorioImportacoes.listarPorAno).not.toHaveBeenCalled();
    },
  );

  it('rejeita ano válido ainda indisponível', async () => {
    const c = criarCenario();
    await expect(c.sut.executar('3550308', 2023)).rejects.toThrow(
      new NotFoundException('Indicadores indisponíveis para o ano solicitado.'),
    );
    expect(c.repositorioImportacoes.listarPorAno).not.toHaveBeenCalled();
    expect(c.indicadores.consultarPorMunicipio).not.toHaveBeenCalled();
  });

  it.each([
    'ausente',
    'em andamento',
    'falhou',
    'contagem divergente',
    'duplicado',
    'mes zero',
    'mes 13',
    'mes fracionado',
  ])(
    'não apresenta indicadores com importação inconsistente: %s',
    async (cenario) => {
      const c = criarCenario();
      // Cada cenário parte de 12 meses válidos e altera uma única condição.
      if (cenario === 'ausente') c.importacoes.pop();
      if (cenario === 'em andamento') c.importacoes[0]!.status = 'EM_ANDAMENTO';
      if (cenario === 'falhou') c.importacoes[0]!.status = 'FALHOU';
      if (cenario === 'contagem divergente')
        c.importacoes[0]!.registrosProcessados = 9;
      if (cenario === 'duplicado') c.importacoes[11]!.mesReferencia = 1;
      if (cenario === 'mes zero') c.importacoes[0]!.mesReferencia = 0;
      if (cenario === 'mes 13') c.importacoes[11]!.mesReferencia = 13;
      if (cenario === 'mes fracionado') c.importacoes[0]!.mesReferencia = 1.5;
      await expect(c.sut.executar('3550308')).rejects.toThrow(
        new NotFoundException(
          'Dados criminais incompletos para o ano solicitado.',
        ),
      );
      expect(c.indicadores.consultarPorMunicipio).not.toHaveBeenCalled();
    },
  );

  it('retorna NotFoundException quando o município não existe', async () => {
    const c = criarCenario();
    c.indicadores.consultarPorMunicipio.mockResolvedValue(null);
    await expect(c.sut.executar('3550308')).rejects.toThrow(
      new NotFoundException('Município não encontrado.'),
    );
    expect(c.indicadores.consultarPorMunicipio).toHaveBeenCalledExactlyOnceWith(
      '3550308',
      2022,
    );
  });

  it('propaga falha ao consultar importações sem consultar indicadores', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de leitura');
    c.repositorioImportacoes.listarPorAno.mockRejectedValue(erro);
    await expect(c.sut.executar('3550308')).rejects.toBe(erro);
    expect(c.indicadores.consultarPorMunicipio).not.toHaveBeenCalled();
  });

  it('propaga falha do repositório de indicadores', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de agregação');
    c.indicadores.consultarPorMunicipio.mockRejectedValue(erro);
    await expect(c.sut.executar('3550308')).rejects.toBe(erro);
  });
});
