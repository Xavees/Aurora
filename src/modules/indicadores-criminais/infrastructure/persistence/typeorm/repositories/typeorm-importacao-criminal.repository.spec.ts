
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Repository } from 'typeorm';

import { TypeOrmImportacaoCriminalRepository } from './typeorm-importacao-criminal.repository.js';
import { ImportacaoCriminalOrmEntity } from '../entities/importacao-criminal.orm-entity.js';

describe('TypeOrmImportacaoCriminalRepository', () => {
  const repositoryMock = {
    findOne: vi.fn(),
    findOneBy: vi.fn(),
  };

  let repository: TypeOrmImportacaoCriminalRepository;

  beforeEach(() => {
    vi.clearAllMocks();

    repository = new TypeOrmImportacaoCriminalRepository(
      repositoryMock as unknown as Repository<ImportacaoCriminalOrmEntity>,
    );
  });

  const importacaoConcluida = {
    id: '1',
    nomeArquivo: 'crimes_2022-01.xlsx',
    hashArquivo: 'a'.repeat(64),
    anoReferencia: 2022,
    mesReferencia: 1,
    fonte: 'Dados criminais 2022',
    status: 'CONCLUIDA' as const,
    totalRegistros: 26_295,
    registrosProcessados: 26_295,
    criadoEm: new Date('2026-11-27T12:00:00Z'),
    concluidoEm: new Date('2026-11-27T12:05:00Z'),
  };

  it('encontra importação concluída pelo período e fonte', async () => {
    repositoryMock.findOne.mockResolvedValue(importacaoConcluida);

    const resultado = await repository.buscarConcluidaPorPeriodoEFonte(
      2022,
      1,
      'Dados criminais 2022',
    );

    expect(repositoryMock.findOne).toHaveBeenCalledWith({
      where: {
        anoReferencia: 2022,
        mesReferencia: 1,
        fonte: 'Dados criminais 2022',
        status: 'CONCLUIDA',
      },
    });

    expect(resultado).toMatchObject({
      id: '1',
      anoReferencia: 2022,
      mesReferencia: 1,
      status: 'CONCLUIDA',
    });
  });

  it('retorna null quando não existe importação concluída', async () => {
    repositoryMock.findOne.mockResolvedValue(null);

    const resultado = await repository.buscarConcluidaPorPeriodoEFonte(
      2022,
      2,
      'Dados criminais 2022',
    );

    expect(resultado).toBeNull();
  });

  it('identifica um arquivo já registrado pelo hash', async () => {
    const hash = 'a'.repeat(64);

    repositoryMock.findOneBy.mockResolvedValue(importacaoConcluida);

    const resultado = await repository.buscarPorHash(hash);

    expect(repositoryMock.findOneBy).toHaveBeenCalledWith({
      hashArquivo: hash,
    });

    expect(resultado?.status).toBe('CONCLUIDA');
    expect(resultado?.hashArquivo).toBe(hash);
  });

  it('retorna null quando o hash é desconhecido', async () => {
    repositoryMock.findOneBy.mockResolvedValue(null);

    const resultado = await repository.buscarPorHash(
      'b'.repeat(64),
    );

    expect(resultado).toBeNull();
  });

  it('não confunde importações concluídas com importações em andamento', async () => {
    repositoryMock.findOne.mockResolvedValue(null);

    const resultado = await repository.buscarConcluidaPorPeriodoEFonte(
      2022,
      1,
      'Dados criminais 2022',
    );

    expect(resultado).toBeNull();

    expect(repositoryMock.findOne).toHaveBeenCalledWith({
      where: expect.objectContaining({
        status: 'CONCLUIDA',
      }),
    });
  });
});
