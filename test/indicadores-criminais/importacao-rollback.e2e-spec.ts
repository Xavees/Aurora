
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { randomUUID, createHash } from 'node:crypto';
import { DataSource } from 'typeorm';

import { criarAppE2E } from '../helpers/app-e2e.js';

import { TransacaoImportacaoCriminalService } from '../../src/modules/indicadores-criminais/infrastructure/persistence/typeorm/services/transacao-importacao-criminal.service.js';

import { PersistenciaImportacaoCriminalService } from '../../src/modules/indicadores-criminais/infrastructure/persistence/typeorm/services/persistencia-importacao-criminal.service.js';

import { PersistenciaOcorrenciasCriminaisService } from '../../src/modules/indicadores-criminais/infrastructure/persistence/typeorm/services/persistencia-ocorrencias-criminais.service.js';

describe('Importação criminal — rollback E2E', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let transacao: TransacaoImportacaoCriminalService;
  let persistenciaImportacao: PersistenciaImportacaoCriminalService;
  let persistenciaOcorrencias: PersistenciaOcorrenciasCriminaisService;

  beforeAll(async () => {
    app = await criarAppE2E();

    dataSource = app.get(DataSource);

    // Proteção obrigatória contra acesso ao banco principal.
    const resultado: Array<{ banco: string }> =
      await dataSource.query(
        'SELECT DATABASE() AS banco',
      );

    if (resultado[0]?.banco !== 'aurora_test') {
      throw new Error(
        'Teste E2E bloqueado: banco diferente de aurora_test.',
      );
    }

    transacao = app.get(
      TransacaoImportacaoCriminalService,
    );

    persistenciaImportacao = app.get(
      PersistenciaImportacaoCriminalService,
    );

    persistenciaOcorrencias = app.get(
      PersistenciaOcorrenciasCriminaisService,
    );
  }, 30_000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('desfaz a importação e as ocorrências após uma falha', async () => {
    const identificador = randomUUID();

    const hash = createHash('sha256')
      .update(identificador)
      .digest('hex');

    const fonte = `TESTE_ROLLBACK_${identificador}`;

    // O erro é proposital: queremos verificar o rollback.
    await expect(
      transacao.executar(async (manager) => {
        const importacao =
          await persistenciaImportacao.criar(
            manager,
            {
              nomeArquivo: 'crimes_2022-01.xlsx',
              hashArquivo: hash,
              anoReferencia: 2022,
              mesReferencia: 1,
              fonte,
              totalRegistros: 2,
            },
          );

        const processados =
          await persistenciaOcorrencias.salvarEmLote(
            manager,
            [
              {
                idImportacao: importacao.id,
                numeroLinha: 2,
                tipoCrime: 'Roubo',
                descricao: 'Teste de rollback',
                bairroOriginal: 'Centro',
                latitude: -23.55,
                longitude: -46.63,
              },
              {
                idImportacao: importacao.id,
                numeroLinha: 3,
                tipoCrime: 'Furto',
                descricao: 'Teste de rollback',
                bairroOriginal: 'Sé',
                latitude: -23.56,
                longitude: -46.64,
              },
            ],
          );

        expect(processados).toBe(2);

        // Simula uma falha após as inserções.
        throw new Error('FALHA_SIMULADA_ROLLBACK');
      }),
    ).rejects.toThrow('FALHA_SIMULADA_ROLLBACK');

    // Confirma que a importação foi desfeita.
    const importacoes: Array<{ total: number }> =
      await dataSource.query(
        `SELECT COUNT(*) AS total
         FROM importacao_criminal
         WHERE hash_arquivo = ?`,
        [hash],
      );

    expect(Number(importacoes[0]?.total)).toBe(0);

    // Confirma que nenhuma ocorrência desse teste permaneceu.
    const ocorrencias: Array<{ total: number }> =
      await dataSource.query(
        `SELECT COUNT(*) AS total
         FROM ocorrencia_criminal AS o
         INNER JOIN importacao_criminal AS i
           ON i.id_importacao = o.id_importacao
         WHERE i.hash_arquivo = ?`,
        [hash],
      );

    expect(Number(ocorrencias[0]?.total)).toBe(0);
  }, 30_000);
});
