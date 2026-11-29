
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { DataSource } from 'typeorm';

import { criarAppE2E } from '../helpers/app-e2e.js';

describe('Territórios — consulta de municípios (E2E)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let token: string;
  let usuarioId: string | undefined;

  const TOTAL_MUNICIPIOS = 25;

  // Identifica exclusivamente os registros desta suíte.
  const fonteFixture = `fixture-e2e-${randomUUID()}`;

  // Geometria sintética utilizada exclusivamente nos testes.
  const geometriaFixture = {
    type: 'Polygon',
    coordinates: [
      [
        [-46.7, -23.6],
        [-46.6, -23.6],
        [-46.6, -23.5],
        [-46.7, -23.5],
        [-46.7, -23.6],
      ],
    ],
  };

  /**
   * Impede que a preparação ou limpeza dos testes
   * seja executada no banco principal.
   */
  async function garantirBancoTeste(): Promise<void> {
    const registros: Array<{ banco: string }> =
      await db.query('SELECT DATABASE() AS banco');

    if (registros[0]?.banco !== 'aurora_test') {
      throw new Error(
        'Operação permitida somente no aurora_test.',
      );
    }
  }

  /**
   * Cria municípios suficientes para testar consultas,
   * paginação e limites sem depender de dados externos.
   */
  async function semearMunicipios(): Promise<void> {
    await garantirBancoTeste();

    const municipios = [
      {
        codigo: '3550308',
        nome: 'São Paulo',
      },

      ...Array.from(
        { length: TOTAL_MUNICIPIOS - 1 },
        (_, indice) => ({
          codigo: String(9900001 + indice),
          nome: `Municipio Teste ${String(indice + 1).padStart(2, '0')}`,
        }),
      ),
    ];

    for (const municipio of municipios) {
      await db.query(
        `INSERT INTO territorio_poligono (
          codigo_oficial,
          nome,
          tipo_territorio,
          geometria,
          fonte
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          municipio.codigo,
          municipio.nome,
          'MUNICIPIO',
          JSON.stringify(geometriaFixture),
          fonteFixture,
        ],
      );
    }
  }

  /**
   * Remove exclusivamente os municípios criados
   * por esta execução da suíte.
   */
  async function limparMunicipios(): Promise<void> {
    await garantirBancoTeste();

    await db.query(
      `DELETE FROM territorio_poligono
       WHERE fonte = ?`,
      [fonteFixture],
    );
  }

  beforeAll(async () => {
    app = await criarAppE2E();
    db = app.get(DataSource);

    await garantirBancoTeste();

    // Prepara os dados necessários para os testes.
    await semearMunicipios();

    const email = `territorios-${randomUUID()}@example.com`;
    const senha = 'TerritoriosTeste123!';

    const cadastro = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        nome: 'Usuario Teste Territorios',
        email,
        senha,
      })
      .expect(201);

    usuarioId = String(cadastro.body.usuarioId);

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, senha })
      .expect(200);

    token = login.body.access_token as string;
  }, 30_000);

  afterAll(async () => {
    try {
      if (db?.isInitialized) {
        await garantirBancoTeste();

        await limparMunicipios();

        if (usuarioId) {
          await db.query(
            'DELETE FROM usuario WHERE id_usuario = ?',
            [usuarioId],
          );
        }
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  // ==========================================================
  // CONSULTA INDIVIDUAL
  // ==========================================================

  it('200 retorna São Paulo com sua geometria', async () => {
    const resposta = await request(app.getHttpServer())
      .get('/territorios/municipios/3550308')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(resposta.body).toMatchObject({
      codigoOficial: '3550308',
      nome: 'São Paulo',
      tipo: 'MUNICIPIO',
      geometria: {
        type: 'Polygon',
      },
    });

    expect(
      resposta.body.geometria.coordinates,
    ).toEqual(geometriaFixture.coordinates);
  });

  it('400 rejeita código IBGE inválido', async () => {
    await request(app.getHttpServer())
      .get('/territorios/municipios/abc')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('401 rejeita requisição sem JWT', async () => {
    await request(app.getHttpServer())
      .get('/territorios/municipios/3550308')
      .expect(401);
  });

  it('404 retorna erro para município inexistente', async () => {
    await request(app.getHttpServer())
      .get('/territorios/municipios/9999999')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  // ==========================================================
  // LISTAGEM E PAGINAÇÃO
  // ==========================================================

  describe('GET /territorios/municipios', () => {
    const endpoint = '/territorios/municipios';

    it('200 retorna municípios paginados', async () => {
      const resposta = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(resposta.body).toMatchObject({
        pagina: 1,
        limite: 20,
        total: TOTAL_MUNICIPIOS,
      });

      expect(resposta.body.registros).toHaveLength(20);
    });

    it('respeita o limite informado', async () => {
      const resposta = await request(app.getHttpServer())
        .get(`${endpoint}?pagina=1&limite=10`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(resposta.body.registros).toHaveLength(10);
      expect(resposta.body.limite).toBe(10);
    });

    it('não repete municípios entre páginas', async () => {
      const primeira = await request(app.getHttpServer())
        .get(`${endpoint}?pagina=1&limite=10`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const segunda = await request(app.getHttpServer())
        .get(`${endpoint}?pagina=2&limite=10`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Garante que ambas as páginas possuem registros.
      expect(primeira.body.registros).toHaveLength(10);
      expect(segunda.body.registros).toHaveLength(10);

      const codigosPrimeira = primeira.body.registros.map(
        (territorio: { codigoOficial: string }) =>
          territorio.codigoOficial,
      );

      const codigosSegunda = segunda.body.registros.map(
        (territorio: { codigoOficial: string }) =>
          territorio.codigoOficial,
      );

      expect(
        codigosPrimeira.some((codigo: string) =>
          codigosSegunda.includes(codigo),
        ),
      ).toBe(false);
    });

    it('não retorna geometrias na listagem', async () => {
      const resposta = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Evita que uma lista vazia faça o teste passar.
      expect(resposta.body.registros).toHaveLength(20);

      for (const territorio of resposta.body.registros) {
        expect(territorio).not.toHaveProperty('geometria');
        expect(territorio).toHaveProperty('codigoOficial');
        expect(territorio).toHaveProperty('nome');
        expect(territorio).toHaveProperty('tipo');
      }
    });

    it('retorna lista vazia em página inexistente', async () => {
      const resposta = await request(app.getHttpServer())
        .get(`${endpoint}?pagina=9999&limite=20`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(resposta.body.registros).toEqual([]);
      expect(resposta.body.total).toBe(TOTAL_MUNICIPIOS);
    });

    it.each([
      '?pagina=0',
      '?pagina=-1',
      '?pagina=abc',
      '?limite=0',
      '?limite=101',
      '?limite=abc',
    ])(
      '400 rejeita parâmetros inválidos: %s',
      async (query) => {
        await request(app.getHttpServer())
          .get(`${endpoint}${query}`)
          .set('Authorization', `Bearer ${token}`)
          .expect(400);
      },
    );

    it('401 exige autenticação JWT', async () => {
      await request(app.getHttpServer())
        .get(endpoint)
        .expect(401);
    });
  });
});
