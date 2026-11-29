
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { createHash, randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

import { criarAppE2E } from '../helpers/app-e2e.js';

import { TransacaoImportacaoCriminalService } from '../../src/modules/indicadores-criminais/infrastructure/persistence/typeorm/services/transacao-importacao-criminal.service.js';

import { PersistenciaImportacaoCriminalService } from '../../src/modules/indicadores-criminais/infrastructure/persistence/typeorm/services/persistencia-importacao-criminal.service.js';

describe('Importação criminal — duplicidades E2E', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let transacao: TransacaoImportacaoCriminalService;
  let persistencia: PersistenciaImportacaoCriminalService;

  function gerarHash(valor: string): string {
    return createHash('sha256')
      .update(valor)
      .digest('hex');
  }

  function dadosImportacao(
    hashArquivo: string,
    fonte: string,
    mesReferencia = 1,
  ) {
    return {
      nomeArquivo: `crimes_2022-${String(
        mesReferencia,
      ).padStart(2, '0')}.xlsx`,
      hashArquivo,
      anoReferencia: 2022,
      mesReferencia,
      fonte,
      totalRegistros: 1,
    };
  }

  beforeAll(async () => {
    app = await criarAppE2E();

    dataSource = app.get(DataSource);

    const registros: Array<{ banco: string }> =
      await dataSource.query(
        'SELECT DATABASE() AS banco',
      );

    if (registros[0]?.banco !== 'aurora_test') {
      throw new Error(
        'Testes permitidos somente no aurora_test.',
      );
    }

    transacao = app.get(
      TransacaoImportacaoCriminalService,
    );

    persistencia = app.get(
      PersistenciaImportacaoCriminalService,
    );
  }, 30_000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('rejeita duas importações com o mesmo hash', async () => {
    const identificador = randomUUID();
    const hash = gerarHash(identificador);
    const fonte = `TESTE_HASH_${identificador}`;

    await expect(
      transacao.executar(async (manager) => {
        await persistencia.criar(
          manager,
          dadosImportacao(hash, fonte, 1),
        );

        // Mesmo hash, mas período diferente.
        await persistencia.criar(
          manager,
          dadosImportacao(hash, fonte, 2),
        );
      }),
    ).rejects.toThrow();

    const resultado: Array<{ total: number }> =
      await dataSource.query(
        `SELECT COUNT(*) AS total
         FROM importacao_criminal
         WHERE hash_arquivo = ?`,
        [hash],
      );

    // A transação inteira deve ser desfeita.
    expect(Number(resultado[0]?.total)).toBe(0);
  });

  it('rejeita importações do mesmo período e fonte', async () => {
    const identificador = randomUUID();

    const hash1 = gerarHash(`${identificador}-1`);
    const hash2 = gerarHash(`${identificador}-2`);

    const fonte = `TESTE_PERIODO_${identificador}`;

    await expect(
      transacao.executar(async (manager) => {
        await persistencia.criar(
          manager,
          dadosImportacao(hash1, fonte, 1),
        );

        // Hash diferente, mesmo ano, mês e fonte.
        await persistencia.criar(
          manager,
          dadosImportacao(hash2, fonte, 1),
        );
      }),
    ).rejects.toThrow();

    const resultado: Array<{ total: number }> =
      await dataSource.query(
        `SELECT COUNT(*) AS total
         FROM importacao_criminal
         WHERE fonte = ?`,
        [fonte],
      );

    expect(Number(resultado[0]?.total)).toBe(0);
  });

  it('permite períodos diferentes para a mesma fonte', async () => {
    const identificador = randomUUID();
    const fonte = `TESTE_PERIODOS_${identificador}`;

    const hash1 = gerarHash(`${identificador}-jan`);
    const hash2 = gerarHash(`${identificador}-fev`);

    // Usamos um rollback intencional para não deixar
    // registros de teste no banco.
    await expect(
      transacao.executar(async (manager) => {
        const janeiro = await persistencia.criar(
          manager,
          dadosImportacao(hash1, fonte, 1),
        );

        const fevereiro = await persistencia.criar(
          manager,
          dadosImportacao(hash2, fonte, 2),
        );

        expect(janeiro.id).toBeDefined();
        expect(fevereiro.id).toBeDefined();
        expect(janeiro.id).not.toBe(fevereiro.id);

        throw new Error('ROLLBACK_TESTE_CONTROLADO');
      }),
    ).rejects.toThrow('ROLLBACK_TESTE_CONTROLADO');

    const resultado: Array<{ total: number }> =
      await dataSource.query(
        `SELECT COUNT(*) AS total
         FROM importacao_criminal
         WHERE fonte = ?`,
        [fonte],
      );

    expect(Number(resultado[0]?.total)).toBe(0);
  });
});
