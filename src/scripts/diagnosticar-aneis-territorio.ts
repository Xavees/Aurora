
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module.js';

import { TerritorioOrmEntity } from '../modules/territorios/infrastructure/persistence/typeorm/entities/territorio.orm-entity.js';

import { verificarPontoPoligono } from '../modules/territorios/domain/services/verificar-ponto-poligono.js';

import type {
  GeometriaTerritorio,
} from '../modules/territorios/domain/entities/territorio.entity.js';

const BANCO_PERMITIDO = 'aurora_test';
const CODIGO_CARAGUATATUBA = '3510500';

const PONTO = {
  idOcorrencia: '14549',
  latitude: -23.67272791,
  longitude: -45.43438680,
};

async function executar(): Promise<void> {
  const indiceBanco = process.argv.indexOf('--banco');

  if (
    process.env.NODE_ENV !== 'test' ||
    indiceBanco === -1 ||
    process.argv[indiceBanco + 1] !== BANCO_PERMITIDO
  ) {
    throw new Error(
      'Diagnóstico permitido apenas em aurora_test.',
    );
  }

  const app = await NestFactory.createApplicationContext(
    AppModule,
    { logger: ['error', 'warn'] },
  );

  try {
    const dataSource = app.get(DataSource);

    const banco: Array<{ nome: string }> =
      await dataSource.query(
        'SELECT DATABASE() AS nome',
      );

    if (banco[0]?.nome !== BANCO_PERMITIDO) {
      throw new Error('Banco de dados incorreto.');
    }

    const territorio = await dataSource
      .getRepository(TerritorioOrmEntity)
      .findOneByOrFail({
        tipo: 'MUNICIPIO',
        codigoOficial: CODIGO_CARAGUATATUBA,
      });

    const geometria = JSON.parse(
      territorio.geometria,
    ) as GeometriaTerritorio;

    if (geometria.type !== 'Polygon') {
      throw new Error(
        'Esperada geometria Polygon para este diagnóstico.',
      );
    }

    const aneis = geometria.coordinates as number[][][];

    console.log('\n=== DIAGNÓSTICO DE ANÉIS ===');
    console.log('Município:', territorio.nome);
    console.log('Ocorrência:', PONTO.idOcorrencia);
    console.log('Latitude:', PONTO.latitude);
    console.log('Longitude:', PONTO.longitude);
    console.log('Quantidade de anéis:', aneis.length);

    const resultados = aneis.map((anel, indice) => {
      // Tratamos cada anel como um Polygon isolado,
      // exclusivamente para fins de diagnóstico.
      const geometriaIsolada: GeometriaTerritorio = {
        type: 'Polygon',
        coordinates: [anel],
      };

      return {
        anel: indice + 1,
        vertices: anel.length,
        posicao: verificarPontoPoligono(
          PONTO.longitude,
          PONTO.latitude,
          geometriaIsolada,
        ),
      };
    });

    console.table(resultados);

    console.log(
      'Resultado com geometria original:',
      verificarPontoPoligono(
        PONTO.longitude,
        PONTO.latitude,
        geometria,
      ),
    );
  } finally {
    await app.close();
  }
}

executar().catch((erro: unknown) => {
  console.error('Erro no diagnóstico:', erro);
  process.exitCode = 1;
});
