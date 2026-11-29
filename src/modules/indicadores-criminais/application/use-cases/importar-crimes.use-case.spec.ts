
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ConflictException } from '@nestjs/common';

import type {
  ImportacaoCriminalRepository,
} from '../../domain/repositories/importacao-criminal.repository.js';

import type { EntityManager } from 'typeorm';

import { ImportarCrimesUseCase } from './importar-crimes.use-case.js';

import { TransacaoImportacaoCriminalService } from '../../infrastructure/persistence/typeorm/services/transacao-importacao-criminal.service.js';

import { PersistenciaImportacaoCriminalService } from '../../infrastructure/persistence/typeorm/services/persistencia-importacao-criminal.service.js';

import { PersistenciaOcorrenciasCriminaisService } from '../../infrastructure/persistence/typeorm/services/persistencia-ocorrencias-criminais.service.js';

const mocks = vi.hoisted(() => ({
  calcularHash: vi.fn(),
  preparar: vi.fn(),
  limpar: vi.fn(),
  lerLotes: vi.fn(),
}));

vi.mock('../services/calcular-hash-arquivo.js', () => ({
  calcularHashArquivo: mocks.calcularHash,
}));

vi.mock('../services/preparar-importacao-criminal.js', () => ({
  prepararImportacaoCriminal: mocks.preparar,
}));

vi.mock('../services/ler-lotes-importacao-criminal.js', () => ({
  lerLotesImportacaoCriminal: mocks.lerLotes,
}));

describe('ImportarCrimesUseCase', () => {
  const caminho = 'data/importacao/crimes_2022-01.xlsx';
  const hash = 'a'.repeat(64);

  const managerMock = {} as EntityManager;

  const repositoryMock = {
    buscarPorHash: vi.fn(),
    buscarConcluidaPorPeriodoEFonte: vi.fn(),
  };

  const transacaoMock = {
    executar: vi.fn(),
  };

  const persistenciaImportacaoMock = {
    criar: vi.fn(),
    concluir: vi.fn(),
  };

  const persistenciaOcorrenciasMock = {
    salvarEmLote: vi.fn(),
  };

  let useCase: ImportarCrimesUseCase;

  beforeEach(() => {
    vi.resetAllMocks();

    repositoryMock.buscarPorHash.mockResolvedValue(null);

    repositoryMock.buscarConcluidaPorPeriodoEFonte
      .mockResolvedValue(null);

    mocks.calcularHash.mockResolvedValue(hash);
    mocks.limpar.mockResolvedValue(undefined);

    mocks.preparar.mockResolvedValue({
      caminhoTemporario: '/tmp/ocorrencias.jsonl',
      totalRegistros: 2,
      limpar: mocks.limpar,
    });

    const registros = [
      {
        numeroLinha: 2,
        tipoCrime: 'Roubo',
        descricao: 'Ocorrência de teste',
        bairroOriginal: 'Centro',
        latitude: -23.55,
        longitude: -46.63,
      },
      {
        numeroLinha: 3,
        tipoCrime: 'Furto',
        descricao: 'Outra ocorrência',
        bairroOriginal: 'Sé',
        latitude: -23.56,
        longitude: -46.64,
      },
    ];

    mocks.lerLotes.mockImplementation(
      async function* () {
        yield registros;
      },
    );

    transacaoMock.executar.mockImplementation(
      async (
        operacao: (
          manager: EntityManager,
        ) => Promise<unknown>,
      ) => operacao(managerMock),
    );

    persistenciaImportacaoMock.criar.mockResolvedValue({
      id: '10',
    });

    persistenciaImportacaoMock.concluir
      .mockResolvedValue(undefined);

    persistenciaOcorrenciasMock.salvarEmLote
      .mockResolvedValue(2);

    useCase = new ImportarCrimesUseCase(
      repositoryMock as unknown as ImportacaoCriminalRepository,

      transacaoMock as unknown as TransacaoImportacaoCriminalService,

      persistenciaImportacaoMock as unknown as PersistenciaImportacaoCriminalService,

      persistenciaOcorrenciasMock as unknown as PersistenciaOcorrenciasCriminaisService,
    );
  });

  it('retorna simulação sem gravar no banco', async () => {
    const resultado = await useCase.executar(caminho);

    expect(resultado).toEqual({
      nomeArquivo: 'crimes_2022-01.xlsx',
      anoReferencia: 2022,
      mesReferencia: 1,
      hashArquivo: hash,
      totalValidado: 2,
      totalProcessado: 0,
      simulacao: true,
    });

    expect(transacaoMock.executar)
      .not.toHaveBeenCalled();

    expect(mocks.limpar).toHaveBeenCalledOnce();
  });

  it('rejeita arquivo com hash já registrado', async () => {
    repositoryMock.buscarPorHash.mockResolvedValue({
      id: '1',
      status: 'CONCLUIDA',
    });

    await expect(
      useCase.executar(caminho),
    ).rejects.toThrow(ConflictException);

    expect(mocks.preparar).not.toHaveBeenCalled();
    expect(transacaoMock.executar).not.toHaveBeenCalled();
  });

  it('rejeita período e fonte já concluídos', async () => {
    repositoryMock.buscarConcluidaPorPeriodoEFonte
      .mockResolvedValue({
        id: '1',
        status: 'CONCLUIDA',
      });

    await expect(
      useCase.executar(caminho),
    ).rejects.toThrow(ConflictException);

    expect(mocks.preparar).not.toHaveBeenCalled();
  });

  it('propaga erros de validação da planilha', async () => {
    mocks.preparar.mockRejectedValue(
      new Error('Linha 42: latitude inválida.'),
    );

    await expect(
      useCase.executar(caminho),
    ).rejects.toThrow(
      'Linha 42: latitude inválida.',
    );

    expect(transacaoMock.executar).not.toHaveBeenCalled();
  });

  it('importa os registros dentro de uma transação', async () => {
    const resultado = await useCase.executar(
      caminho,
      true,
    );

    expect(transacaoMock.executar)
      .toHaveBeenCalledOnce();

    expect(persistenciaImportacaoMock.criar)
      .toHaveBeenCalledWith(
        managerMock,
        expect.objectContaining({
          anoReferencia: 2022,
          mesReferencia: 1,
          totalRegistros: 2,
        }),
      );

    expect(persistenciaOcorrenciasMock.salvarEmLote)
      .toHaveBeenCalledWith(
        managerMock,
        expect.arrayContaining([
          expect.objectContaining({
            idImportacao: '10',
            numeroLinha: 2,
            tipoCrime: 'Roubo',
          }),
        ]),
      );

    expect(persistenciaImportacaoMock.concluir)
      .toHaveBeenCalledWith(
        managerMock,
        '10',
        2,
      );

    expect(resultado).toMatchObject({
      totalValidado: 2,
      totalProcessado: 2,
      simulacao: false,
    });

    expect(mocks.limpar).toHaveBeenCalledOnce();
  });

  it('rejeita importação sem registros', async () => {
    mocks.preparar.mockResolvedValue({
      caminhoTemporario: '/tmp/vazio.jsonl',
      totalRegistros: 0,
      limpar: mocks.limpar,
    });

    await expect(
      useCase.executar(caminho, true),
    ).rejects.toThrow(
      'A planilha não possui ocorrências para importar.',
    );

    expect(transacaoMock.executar)
      .not.toHaveBeenCalled();

    expect(mocks.limpar).toHaveBeenCalledOnce();
  });

  it('rejeita divergência entre validados e processados', async () => {
    persistenciaOcorrenciasMock.salvarEmLote
      .mockResolvedValue(1);

    await expect(
      useCase.executar(caminho, true),
    ).rejects.toThrow(
      'Divergência na importação criminal',
    );

    expect(persistenciaImportacaoMock.concluir)
      .not.toHaveBeenCalled();

    expect(mocks.limpar).toHaveBeenCalledOnce();
  });

  it('propaga falha na persistência e limpa o JSONL', async () => {
    persistenciaOcorrenciasMock.salvarEmLote
      .mockRejectedValue(
        new Error('Falha na inserção do lote.'),
      );

    await expect(
      useCase.executar(caminho, true),
    ).rejects.toThrow(
      'Falha na inserção do lote.',
    );

    expect(persistenciaImportacaoMock.concluir)
      .not.toHaveBeenCalled();

    expect(mocks.limpar).toHaveBeenCalledOnce();
  });
});
