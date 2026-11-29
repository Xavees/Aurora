
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { AssociacaoTerritorialRepository } from '../../domain/repositories/associacao-territorial.repository.js';

import type { ImportacaoCriminalRepository } from '../../domain/repositories/importacao-criminal.repository.js';

import type { OcorrenciaCriminalRepository } from '../../domain/repositories/ocorrencia-criminal.repository.js';

import type { TerritorioRepository } from '../../../territorios/domain/repositories/territorio.repository.js';

import { AssociarOcorrenciasATerritoriosUseCase } from './associar-ocorrencias-a-territorios.use-case.js';

// Isolamos o algoritmo geográfico para testar somente
// as responsabilidades do caso de uso.
const mocks = vi.hoisted(() => ({
  identificar: vi.fn(),
}));

vi.mock(
  '../../../territorios/domain/services/identificar-municipio-por-coordenadas.service.js',
  () => ({
    IdentificarMunicipioPorCoordenadasService: class {
      identificar = mocks.identificar;
    },
  }),
);

describe('AssociarOcorrenciasATerritoriosUseCase', () => {
  const importacoesMock = {
    listarPorAno: vi.fn(),
  };

  const ocorrenciasMock = {
    contarPorImportacao: vi.fn(),
    buscarLoteParaAssociacao: vi.fn(),
  };

  const associacoesMock = {
    salvarEmLote: vi.fn(),
  };

  const territoriosMock = {
    listar: vi.fn(),
  };

  // Simula os 645 municípios exigidos pelo caso de uso.
  const municipios = Array.from(
    { length: 645 },
    (_, indice) => ({
      id: String(indice + 1),
      tipo: 'MUNICIPIO',
      nome: `Município ${indice + 1}`,
    }),
  );

  // Janeiro contém duas ocorrências.
  // Os demais meses estão concluídos, mas vazios.
  const importacoes = Array.from(
    { length: 12 },
    (_, indice) => ({
      id: String(indice + 1),
      anoReferencia: 2022,
      mesReferencia: indice + 1,
      status: 'CONCLUIDA',
      totalRegistros: indice === 0 ? 2 : 0,
      registrosProcessados: indice === 0 ? 2 : 0,
    }),
  );

  const ocorrencias = [
    {
      id: '100',
      latitude: '-23.55000000',
      longitude: '-46.63000000',
    },
    {
      id: '101',
      latitude: '-23.56000000',
      longitude: '-46.64000000',
    },
  ];

  let useCase: AssociarOcorrenciasATerritoriosUseCase;

  beforeEach(() => {
    vi.resetAllMocks();

    territoriosMock.listar.mockResolvedValue(municipios);

    importacoesMock.listarPorAno.mockResolvedValue(
      importacoes,
    );

    ocorrenciasMock.contarPorImportacao
      .mockImplementation(
        async (id: string) => id === '1' ? 2 : 0,
      );

    ocorrenciasMock.buscarLoteParaAssociacao
      .mockImplementation(
        async (
          idImportacao: string,
          ultimoId: string,
        ) => {
          if (
            idImportacao === '1' &&
            ultimoId === '0'
          ) {
            return ocorrencias;
          }

          return [];
        },
      );

    mocks.identificar.mockReturnValue({
      status: 'IDENTIFICADO',
      municipio: municipios[0],
    });

    associacoesMock.salvarEmLote
      .mockImplementation(
        async (lote: unknown[]) => lote.length,
      );

    useCase =
      new AssociarOcorrenciasATerritoriosUseCase(
        importacoesMock as unknown as ImportacaoCriminalRepository,

        ocorrenciasMock as unknown as OcorrenciaCriminalRepository,

        associacoesMock as unknown as AssociacaoTerritorialRepository,

        territoriosMock as unknown as TerritorioRepository,
      );
  });

  it('executa simulação sem gravar no banco', async () => {
    const resultado = await useCase.executar(2022);

    expect(resultado).toEqual({
      anoReferencia: 2022,
      modo: 'SIMULACAO',
      esperadas: 2,
      analisadas: 2,
      identificadas: 2,
      semCorrespondencia: 0,
      ambiguas: 0,
      coordenadasInvalidas: 0,
      persistidas: 0,
    });

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('persiste associações identificadas', async () => {
    const resultado = await useCase.executar(
      2022,
      'PERSISTENCIA',
    );

    expect(associacoesMock.salvarEmLote)
      .toHaveBeenCalledWith([
        {
          ocorrenciaId: '100',
          territorioId: '1',
          status: 'IDENTIFICADO',
          metodo: 'PONTO_NO_POLIGONO',
          versaoAlgoritmo: '1.0.0',
        },
        {
          ocorrenciaId: '101',
          territorioId: '1',
          status: 'IDENTIFICADO',
          metodo: 'PONTO_NO_POLIGONO',
          versaoAlgoritmo: '1.0.0',
        },
      ]);

    expect(resultado.persistidas).toBe(2);
    expect(resultado.identificadas).toBe(2);
  });

  it('classifica ocorrências sem correspondência e ambíguas', async () => {
    mocks.identificar
      .mockReturnValueOnce({
        status: 'SEM_CORRESPONDENCIA',
        municipio: null,
      })
      .mockReturnValueOnce({
        status: 'AMBIGUO',
        municipio: null,
        codigosCandidatos: ['1', '2'],
      });

    const resultado = await useCase.executar(
      2022,
      'PERSISTENCIA',
    );

    expect(resultado).toMatchObject({
      identificadas: 0,
      semCorrespondencia: 1,
      ambiguas: 1,
      persistidas: 2,
    });

    expect(associacoesMock.salvarEmLote)
      .toHaveBeenCalledWith([
        expect.objectContaining({
          ocorrenciaId: '100',
          territorioId: null,
          status: 'SEM_CORRESPONDENCIA',
        }),
        expect.objectContaining({
          ocorrenciaId: '101',
          territorioId: null,
          status: 'AMBIGUO',
        }),
      ]);
  });

  it('não persiste coordenadas inválidas', async () => {
    ocorrenciasMock.buscarLoteParaAssociacao
      .mockResolvedValueOnce([
        {
          id: '100',
          latitude: null,
          longitude: '-46.63',
        },
        {
          id: '101',
          latitude: '95',
          longitude: '-46.64',
        },
      ])
      .mockResolvedValue([]);

    const resultado = await useCase.executar(
      2022,
      'PERSISTENCIA',
    );

    expect(resultado).toMatchObject({
      analisadas: 2,
      coordenadasInvalidas: 2,
      persistidas: 0,
    });

    expect(mocks.identificar)
      .not.toHaveBeenCalled();

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('rejeita ano de referência inválido', async () => {
    await expect(
      useCase.executar(-2022),
    ).rejects.toThrow(
      'Ano de referência inválido.',
    );

    expect(territoriosMock.listar)
      .not.toHaveBeenCalled();
  });

  it('rejeita quantidade incorreta de municípios', async () => {
    territoriosMock.listar.mockResolvedValue([]);

    await expect(
      useCase.executar(2022),
    ).rejects.toThrow(
      'Esperados 645 municípios',
    );

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('rejeita quantidade incompleta de importações', async () => {
    importacoesMock.listarPorAno.mockResolvedValue(
      importacoes.slice(0, 11),
    );

    await expect(
      useCase.executar(2022),
    ).rejects.toThrow(
      'São necessárias 12 importações mensais.',
    );
  });

  it('rejeita importações não concluídas', async () => {
    importacoesMock.listarPorAno.mockResolvedValue(
      importacoes.map((importacao, indice) => ({
        ...importacao,
        status:
          indice === 0
            ? 'EM_ANDAMENTO'
            : 'CONCLUIDA',
      })),
    );

    await expect(
      useCase.executar(2022, 'PERSISTENCIA'),
    ).rejects.toThrow(
      'Importação 1 inconsistente.',
    );

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('rejeita meses duplicados', async () => {
    importacoesMock.listarPorAno.mockResolvedValue(
      importacoes.map((importacao) => ({
        ...importacao,
        mesReferencia: 1,
      })),
    );

    await expect(
      useCase.executar(2022, 'PERSISTENCIA'),
    ).rejects.toThrow(
      'Mês de referência inconsistente',
    );

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('rejeita divergência na quantidade de ocorrências', async () => {
    ocorrenciasMock.contarPorImportacao
      .mockResolvedValueOnce(1);

    await expect(
      useCase.executar(2022, 'PERSISTENCIA'),
    ).rejects.toThrow(
      'Quantidade de ocorrências inconsistente',
    );

    expect(associacoesMock.salvarEmLote)
      .not.toHaveBeenCalled();
  });

  it('processa múltiplos lotes utilizando o último ID', async () => {
    ocorrenciasMock.buscarLoteParaAssociacao
      .mockResolvedValueOnce([ocorrencias[0]!])
      .mockResolvedValueOnce([ocorrencias[1]!])
      .mockResolvedValue([]);

    const resultado = await useCase.executar(
      2022,
      'PERSISTENCIA',
    );

    expect(ocorrenciasMock.buscarLoteParaAssociacao)
      .toHaveBeenNthCalledWith(1, '1', '0', 2000);

    expect(ocorrenciasMock.buscarLoteParaAssociacao)
      .toHaveBeenNthCalledWith(2, '1', '100', 2000);

    expect(ocorrenciasMock.buscarLoteParaAssociacao)
      .toHaveBeenNthCalledWith(3, '1', '101', 2000);

    expect(associacoesMock.salvarEmLote)
      .toHaveBeenCalledTimes(2);

    expect(resultado.persistidas).toBe(2);
  });

  it('rejeita divergência na quantidade persistida', async () => {
    associacoesMock.salvarEmLote
      .mockResolvedValue(1);

    await expect(
      useCase.executar(2022, 'PERSISTENCIA'),
    ).rejects.toThrow(
      'Quantidade de associações persistidas inconsistente.',
    );
  });

  it('propaga falha durante a persistência', async () => {
    associacoesMock.salvarEmLote
      .mockRejectedValue(
        new Error('Falha na persistência do lote.'),
      );

    await expect(
      useCase.executar(2022, 'PERSISTENCIA'),
    ).rejects.toThrow(
      'Falha na persistência do lote.',
    );
  });
});
