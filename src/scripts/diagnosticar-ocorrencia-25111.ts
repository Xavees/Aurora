
import 'reflect-metadata';

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module.js';

import { TerritorioOrmEntity } from '../modules/territorios/infrastructure/persistence/typeorm/entities/territorio.orm-entity.js';

import { verificarPontoPoligono } from '../modules/territorios/domain/services/verificar-ponto-poligono.js';

import { IdentificarMunicipioPorCoordenadasService } from '../modules/territorios/domain/services/identificar-municipio-por-coordenadas.service.js';

import type {
  GeometriaTerritorio,
  Territorio,
} from '../modules/territorios/domain/entities/territorio.entity.js';

const BANCO = 'aurora_test';
const ID_OCORRENCIA = '25111';
const CODIGO_SAO_PAULO = '3550308';

async function executar(): Promise<void> {
  const indiceBanco = process.argv.indexOf('--banco');

  if (
    process.env.NODE_ENV !== 'test' ||
    indiceBanco === -1 ||
    process.argv[indiceBanco + 1] !== BANCO
  ) {
    throw new Error(
      'Execute somente com NODE_ENV=test e --banco aurora_test.',
    );
  }

  const app = await NestFactory.createApplicationContext(
    AppModule,
    { logger: ['error', 'warn'] },
  );

  try {
    const db = app.get(DataSource);

    const conexao: Array<{ banco: string }> =
      await db.query('SELECT DATABASE() AS banco');

    if (conexao[0]?.banco !== BANCO) {
      throw new Error('Banco incorreto.');
    }

    // 1. Recupera a coordenada diretamente do banco.
    const ocorrencias: Array<{
      id: string;
      latitude: string | number;
      longitude: string | number;
    }> = await db.query(
      `
      SELECT
        id_ocorrencia AS id,
        latitude,
        longitude
      FROM ocorrencia_criminal
      WHERE id_ocorrencia = ?
      `,
      [ID_OCORRENCIA],
    );

    const ocorrencia = ocorrencias[0];

    if (!ocorrencia) {
      throw new Error('Ocorrência não encontrada.');
    }

    const latitude = Number(ocorrencia.latitude);
    const longitude = Number(ocorrencia.longitude);

    // 2. Recupera o polígono de São Paulo do MariaDB.
    const entidade = await db
      .getRepository(TerritorioOrmEntity)
      .findOneByOrFail({
        tipo: 'MUNICIPIO',
        codigoOficial: CODIGO_SAO_PAULO,
      });

    const geometriaBanco = JSON.parse(
      entidade.geometria,
    ) as GeometriaTerritorio;

    // 3. Recupera o mesmo município no arquivo corrigido.
    const conteudo = JSON.parse(
      await readFile(
        resolve('data/importacao/bairros_corrigido.geojson'),
        'utf8',
      ),
    ) as {
      features: Array<{
        properties: { id: string | number };
        geometry: GeometriaTerritorio;
      }>;
    };

    const feature = conteudo.features.find(
      (item) =>
        String(item.properties.id) === CODIGO_SAO_PAULO,
    );

    if (!feature) {
      throw new Error(
        'São Paulo não encontrado no GeoJSON.',
      );
    }

    const geometriaArquivo = feature.geometry;

    // 4. Compara as duas geometrias.
    const geometriasIguais =
      JSON.stringify(geometriaBanco) ===
      JSON.stringify(geometriaArquivo);

    // 5. Testa o ponto contra ambas.
    const resultadoBanco = verificarPontoPoligono(
      longitude,
      latitude,
      geometriaBanco,
    );

    const resultadoArquivo = verificarPontoPoligono(
      longitude,
      latitude,
      geometriaArquivo,
    );

    // 6. Testa também o serviço completo com São Paulo.
    const municipio: Territorio = {
      id: String(entidade.id),
      codigoOficial: entidade.codigoOficial,
      nome: entidade.nome,
      tipo: entidade.tipo,
      geometria: geometriaBanco,
      fonte: entidade.fonte,
    };

    const identificador =
      new IdentificarMunicipioPorCoordenadasService([
        municipio,
      ]);

    const resultadoServico = identificador.identificar(
      longitude,
      latitude,
    );

    console.log('\n=== DIAGNÓSTICO 25111 ===');
    console.log('Banco:', conexao[0]?.banco);
    console.log('Latitude:', latitude);
    console.log('Longitude:', longitude);

    console.log('\n=== COMPARAÇÃO ===');
    console.log(
      'Geometrias idênticas:',
      geometriasIguais,
    );
    console.log(
      'Resultado no banco:',
      resultadoBanco,
    );
    console.log(
      'Resultado no arquivo:',
      resultadoArquivo,
    );

    console.log('\n=== SERVIÇO ===');
    console.log(resultadoServico);
  } finally {
    await app.close();
  }
}

executar().catch((erro: unknown) => {
  console.error('Falha no diagnóstico:', erro);
  process.exitCode = 1;
});
