
import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';

import type { DadosCriacaoTerritorio } from '../../../../domain/repositories/territorio.repository.js';

import { TerritorioOrmEntity } from '../entities/territorio.orm-entity.js';
import { TypeOrmImportacaoTerritoriosRepository } from './typeorm-importacao-territorios.repository.js';

function criarTerritorio(
  codigoOficial: string,
): DadosCriacaoTerritorio {
  return {
    codigoOficial,
    nome: `Município ${codigoOficial}`,
    tipo: 'MUNICIPIO',
    fonte: 'GeoJSON de teste',
    geometria: {
      type: 'Polygon',
      coordinates: [[
        [-46.7, -23.5],
        [-46.6, -23.5],
        [-46.6, -23.6],
        [-46.7, -23.5],
      ]],
    },
  };
}

function criarCenario() {
  const upsert = vi.fn().mockResolvedValue(undefined);

  const transaction = vi.fn(
    async (callback: (manager: {
      upsert: typeof upsert;
    }) => Promise<number>) => {
      return callback({ upsert });
    },
  );

  const repository = {
    manager: {
      transaction,
    },
  } as unknown as Repository<TerritorioOrmEntity>;

  const sut = new TypeOrmImportacaoTerritoriosRepository(
    repository,
  );

  return { sut, upsert, transaction };
}

describe('TypeOrmImportacaoTerritoriosRepository', () => {
  it('não inicia transação para lista vazia', async () => {
    const { sut, transaction } = criarCenario();

    const resultado = await sut.salvarEmLote([]);

    expect(resultado).toBe(0);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('persiste territórios com geometria serializada', async () => {
    const { sut, upsert, transaction } = criarCenario();
    const territorio = criarTerritorio('3550308');

    const resultado = await sut.salvarEmLote([
      territorio,
    ]);

    expect(resultado).toBe(1);
    expect(transaction).toHaveBeenCalledOnce();

    expect(upsert).toHaveBeenCalledExactlyOnceWith(
      TerritorioOrmEntity,
      [{
        codigoOficial: territorio.codigoOficial,
        nome: territorio.nome,
        tipo: territorio.tipo,
        geometria: JSON.stringify(
          territorio.geometria,
        ),
        fonte: territorio.fonte,
      }],
      ['tipo', 'codigoOficial'],
    );
  });

  it('divide 45 territórios em lotes de 20', async () => {
    const { sut, upsert, transaction } = criarCenario();

    const territorios = Array.from(
      { length: 45 },
      (_, indice) =>
        criarTerritorio(String(3500000 + indice)),
    );

    const resultado = await sut.salvarEmLote(
      territorios,
    );

    expect(resultado).toBe(45);
    expect(transaction).toHaveBeenCalledOnce();
    expect(upsert).toHaveBeenCalledTimes(3);

    const tamanhos = upsert.mock.calls.map(
      (chamada) =>
        (chamada[1] as unknown[]).length,
    );

    expect(tamanhos).toEqual([20, 20, 5]);
  });

  it('propaga falhas e interrompe os próximos lotes', async () => {
    const { sut, upsert } = criarCenario();

    upsert.mockRejectedValueOnce(
      new Error('Falha no banco'),
    );

    const territorios = Array.from(
      { length: 45 },
      (_, indice) =>
        criarTerritorio(String(3500000 + indice)),
    );

    await expect(
      sut.salvarEmLote(territorios),
    ).rejects.toThrow('Falha no banco');

    expect(upsert).toHaveBeenCalledOnce();
  });
});
