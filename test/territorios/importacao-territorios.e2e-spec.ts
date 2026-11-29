
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';
import { DataSource } from 'typeorm';

import type { DadosCriacaoTerritorio } from '../../src/modules/territorios/domain/repositories/territorio.repository.js';

import { TerritorioOrmEntity } from '../../src/modules/territorios/infrastructure/persistence/typeorm/entities/territorio.orm-entity.js';

import { TypeOrmImportacaoTerritoriosRepository } from '../../src/modules/territorios/infrastructure/persistence/typeorm/repositories/typeorm-importacao-territorios.repository.js';

describe('Importação de territórios (MariaDB real)', () => {
  let db: DataSource;
  let repository: TypeOrmImportacaoTerritoriosRepository;

  const prefixo = 'TESTE_ROLLBACK_';

  function criarTerritorio(
    indice: number,
  ): DadosCriacaoTerritorio {
    return {
      codigoOficial: `${prefixo}${indice}`,
      nome: `Município teste ${indice}`,
      tipo: 'MUNICIPIO',
      fonte: 'Teste E2E',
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

  async function limparFixtures(): Promise<void> {
    await db.query(
      `DELETE FROM territorio_poligono
       WHERE codigo_oficial LIKE ?`,
      [`${prefixo}%`],
    );
  }

  async function contarFixtures(): Promise<number> {
    const registros: Array<{ total: number | string }> =
      await db.query(
        `SELECT COUNT(*) AS total
         FROM territorio_poligono
         WHERE codigo_oficial LIKE ?`,
        [`${prefixo}%`],
      );

    return Number(registros[0]?.total ?? 0);
  }

  beforeAll(async () => {
    if (
      process.env.NODE_ENV !== 'test' ||
      process.env.DB_DATABASE !== 'aurora_test' ||
      process.env.DB_USERNAME !== 'aurora_e2e'
    ) {
      throw new Error(
        'Teste bloqueado fora do ambiente aurora_test.',
      );
    }

    db = new DataSource({
      type: 'mysql',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 3306),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: 'aurora_test',
      entities: [TerritorioOrmEntity],
      synchronize: false,
    });

    await db.initialize();

    const registros: Array<{ banco: string }> =
      await db.query('SELECT DATABASE() AS banco');

    if (registros[0]?.banco !== 'aurora_test') {
      throw new Error('Banco de testes inválido.');
    }

    repository =
      new TypeOrmImportacaoTerritoriosRepository(
        db.getRepository(TerritorioOrmEntity),
      );

    await limparFixtures();
  });

  afterAll(async () => {
    if (db?.isInitialized) {
      await limparFixtures();
      await db.destroy();
    }
  });

  it('desfaz todos os lotes quando ocorre um erro', async () => {
    const territorios = Array.from(
      { length: 21 },
      (_, indice) => criarTerritorio(indice),
    );

    // O último registro viola uma coluna NOT NULL.
    territorios[20]!.nome = null as unknown as string;

    await expect(
      repository.salvarEmLote(territorios),
    ).rejects.toThrow();

    // Nenhum registro do primeiro lote pode permanecer.
    expect(await contarFixtures()).toBe(0);
  });

  it('importa e reimporta sem duplicar', async () => {
    const territorios = [
      criarTerritorio(100),
      criarTerritorio(101),
    ];

    expect(
      await repository.salvarEmLote(territorios),
    ).toBe(2);

    expect(await contarFixtures()).toBe(2);

    // A segunda importação deve atualizar, não duplicar.
    expect(
      await repository.salvarEmLote(territorios),
    ).toBe(2);

    expect(await contarFixtures()).toBe(2);
  });
});
