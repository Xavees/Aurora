
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module.js';

import { TerritorioOrmEntity } from '../modules/territorios/infrastructure/persistence/typeorm/entities/territorio.orm-entity.js';

import { IdentificarMunicipioPorCoordenadasService } from '../modules/territorios/domain/services/identificar-municipio-por-coordenadas.service.js';

import type {
  GeometriaTerritorio,
  Territorio,
} from '../modules/territorios/domain/entities/territorio.entity.js';

// ============================================================
// 1. CONFIGURAÇÕES
// ============================================================

const ANO_REFERENCIA = 2022;
const BANCO_PERMITIDO = 'aurora_test';

const TOTAL_MUNICIPIOS_ESPERADO = 645;
const TOTAL_MESES_ESPERADO = 12;

const TAMANHO_LOTE = 2000;
const LIMITE_EXEMPLOS = 10;

// ============================================================
// 2. TIPOS
// ============================================================

interface OcorrenciaConsulta {
  id: string;
  latitude: string | number;
  longitude: string | number;
}

interface ImportacaoConsulta {
  id: string;
  mes: number;
  total: number;
}

interface ExemploNaoIdentificado {
  id: string;
  mes: number;
  latitude: number;
  longitude: number;
  status: 'SEM_CORRESPONDENCIA' | 'AMBIGUO' | 'COORDENADA_INVALIDA';
  candidatos?: string[];
}

interface ResultadoMensal {
  mes: number;
  esperadas: number;
  analisadas: number;
  identificadas: number;
  semCorrespondencia: number;
  ambiguas: number;
  coordenadasInvalidas: number;
}

interface TotaisGerais {
  esperadas: number;
  analisadas: number;
  identificadas: number;
  semCorrespondencia: number;
  ambiguas: number;
  coordenadasInvalidas: number;
}

// ============================================================
// 3. SEGURANÇA
// ============================================================

function validarArgumentos(): void {
  const indiceBanco = process.argv.indexOf('--banco');

  if (
    process.env.NODE_ENV !== 'test' ||
    indiceBanco === -1 ||
    process.argv[indiceBanco + 1] !== BANCO_PERMITIDO
  ) {
    throw new Error(
      'Execução permitida apenas com NODE_ENV=test e --banco aurora_test.',
    );
  }
}

async function validarConexao(
  dataSource: DataSource,
): Promise<void> {
  const resultado: Array<{ banco: string }> =
    await dataSource.query(
      'SELECT DATABASE() AS banco',
    );

  const bancoAtual = resultado[0]?.banco;

  if (bancoAtual !== BANCO_PERMITIDO) {
    throw new Error(
      `Banco incorreto: ${bancoAtual ?? 'desconhecido'}.`,
    );
  }
}

// ============================================================
// 4. CARREGAR MUNICÍPIOS
// ============================================================

async function carregarMunicipios(
  dataSource: DataSource,
): Promise<Territorio[]> {
  const entidades = await dataSource
    .getRepository(TerritorioOrmEntity)
    .find({
      where: {
        tipo: 'MUNICIPIO',
      },
      order: {
        codigoOficial: 'ASC',
      },
    });

  if (
    entidades.length !==
    TOTAL_MUNICIPIOS_ESPERADO
  ) {
    throw new Error(
      `Esperados ${TOTAL_MUNICIPIOS_ESPERADO} municípios, encontrados ${entidades.length}.`,
    );
  }

  return entidades.map((entidade) => ({
    id: String(entidade.id),
    codigoOficial: entidade.codigoOficial,
    nome: entidade.nome,
    tipo: entidade.tipo,
    geometria: JSON.parse(
      entidade.geometria,
    ) as GeometriaTerritorio,
    fonte: entidade.fonte,
  }));
}

// ============================================================
// 5. CARREGAR IMPORTAÇÕES
// ============================================================

async function carregarImportacoes(
  dataSource: DataSource,
): Promise<ImportacaoConsulta[]> {
  const registros: Array<{
    id: string;
    mes: number;
    total: string | number;
    processados: string | number;
    status: string;
  }> = await dataSource.query(
    `
    SELECT
      id_importacao AS id,
      mes_referencia AS mes,
      total_registros AS total,
      registros_processados AS processados,
      status
    FROM importacao_criminal
    WHERE ano_referencia = ?
    ORDER BY mes_referencia ASC
    `,
    [ANO_REFERENCIA],
  );

  if (registros.length !== TOTAL_MESES_ESPERADO) {
    throw new Error(
      `Esperadas ${TOTAL_MESES_ESPERADO} importações, encontradas ${registros.length}.`,
    );
  }

  const meses = new Set<number>();

  for (const registro of registros) {
    const mes = Number(registro.mes);
    const total = Number(registro.total);
    const processados = Number(registro.processados);

    if (mes < 1 || mes > 12 || meses.has(mes)) {
      throw new Error(
        `Mês ausente, duplicado ou inválido: ${mes}.`,
      );
    }

    meses.add(mes);

    if (
      registro.status !== 'CONCLUIDA' ||
      !Number.isSafeInteger(total) ||
      total < 0 ||
      total !== processados
    ) {
      throw new Error(
        `Importação do mês ${mes} está inconsistente.`,
      );
    }
  }

  return registros.map((registro) => ({
    id: String(registro.id),
    mes: Number(registro.mes),
    total: Number(registro.total),
  }));
}

// ============================================================
// 6. BUSCAR OCORRÊNCIAS EM LOTES
// ============================================================

async function buscarLote(
  dataSource: DataSource,
  idImportacao: string,
  ultimoId: string,
): Promise<OcorrenciaConsulta[]> {
  // Paginação por chave primária:
  //
  // WHERE id_ocorrencia > ultimoId
  // ORDER BY id_ocorrencia
  // LIMIT 2000
  //
  // Evita OFFSET crescente e não carrega
  // todas as ocorrências na memória.

  return dataSource.query(
    `
    SELECT
      id_ocorrencia AS id,
      latitude,
      longitude
    FROM ocorrencia_criminal
    WHERE id_importacao = ?
      AND id_ocorrencia > ?
    ORDER BY id_ocorrencia ASC
    LIMIT ?
    `,
    [
      idImportacao,
      ultimoId,
      TAMANHO_LOTE,
    ],
  );
}

// ============================================================
// 7. CLASSIFICAR UM LOTE
// ============================================================

function classificarLote(
  ocorrencias: OcorrenciaConsulta[],
  mes: number,
  resultado: ResultadoMensal,
  identificador: IdentificarMunicipioPorCoordenadasService,
  exemplos: ExemploNaoIdentificado[],
): void {
  for (const ocorrencia of ocorrencias) {
    const latitude = Number(ocorrencia.latitude);
    const longitude = Number(ocorrencia.longitude);

if (String(ocorrencia.id) === '25111') {
  console.log(
    '\n=== OCORRÊNCIA 25111 ENCONTRADA NO LOTE ===',
  );
  console.log({
    id: ocorrencia.id,
    mes,
    latitude: ocorrencia.latitude,
    longitude: ocorrencia.longitude,
  });
}

    resultado.analisadas++;

    // Proteção para dados inválidos ou ausentes.
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      resultado.coordenadasInvalidas++;

      if (exemplos.length < LIMITE_EXEMPLOS) {
        exemplos.push({
          id: String(ocorrencia.id),
          mes,
          latitude,
          longitude,
          status: 'COORDENADA_INVALIDA',
        });
      }

      continue;
    }

    const identificacao = identificador.identificar(
      longitude,
      latitude,
    );

    switch (identificacao.status) {
      case 'IDENTIFICADO': {
        resultado.identificadas++;
        break;
      }

      case 'SEM_CORRESPONDENCIA': {
        resultado.semCorrespondencia++;

        if (exemplos.length < LIMITE_EXEMPLOS) {
          exemplos.push({
            id: String(ocorrencia.id),
            mes,
            latitude,
            longitude,
            status: 'SEM_CORRESPONDENCIA',
          });
        }

        break;
      }

      case 'AMBIGUO': {
        resultado.ambiguas++;

        if (exemplos.length < LIMITE_EXEMPLOS) {
          exemplos.push({
            id: String(ocorrencia.id),
            mes,
            latitude,
            longitude,
            status: 'AMBIGUO',
            candidatos:
              identificacao.codigosCandidatos,
          });
        }

        break;
      }
    }
  }
}

// ============================================================
// 8. PROCESSAR IMPORTAÇÃO MENSAL
// ============================================================

async function processarMes(
  dataSource: DataSource,
  importacao: ImportacaoConsulta,
  identificador: IdentificarMunicipioPorCoordenadasService,
  exemplos: ExemploNaoIdentificado[],
): Promise<ResultadoMensal> {
  const resultado: ResultadoMensal = {
    mes: importacao.mes,
    esperadas: importacao.total,
    analisadas: 0,
    identificadas: 0,
    semCorrespondencia: 0,
    ambiguas: 0,
    coordenadasInvalidas: 0,
  };

  let ultimoId = '0';

  while (true) {
    const ocorrencias = await buscarLote(
      dataSource,
      importacao.id,
      ultimoId,
    );

    if (ocorrencias.length === 0) {
      break;
    }

    classificarLote(
      ocorrencias,
      importacao.mes,
      resultado,
      identificador,
      exemplos,
    );

    // Preserva o BIGINT como string.
    // Não convertemos o ID para Number.
    ultimoId = String(
      ocorrencias[ocorrencias.length - 1]!.id,
    );

    if (ocorrencias.length < TAMANHO_LOTE) {
      break;
    }
  }

  if (resultado.analisadas !== resultado.esperadas) {
    throw new Error(
      `Mês ${importacao.mes}: esperadas ${resultado.esperadas}, analisadas ${resultado.analisadas}.`,
    );
  }

  return resultado;
}

// ============================================================
// 9. CALCULAR TOTAIS
// ============================================================

function calcularTotais(
  resultados: ResultadoMensal[],
): TotaisGerais {
  return resultados.reduce<TotaisGerais>(
    (total, resultado) => ({
      esperadas:
        total.esperadas + resultado.esperadas,

      analisadas:
        total.analisadas + resultado.analisadas,

      identificadas:
        total.identificadas +
        resultado.identificadas,

      semCorrespondencia:
        total.semCorrespondencia +
        resultado.semCorrespondencia,

      ambiguas:
        total.ambiguas + resultado.ambiguas,

      coordenadasInvalidas:
        total.coordenadasInvalidas +
        resultado.coordenadasInvalidas,
    }),
    {
      esperadas: 0,
      analisadas: 0,
      identificadas: 0,
      semCorrespondencia: 0,
      ambiguas: 0,
      coordenadasInvalidas: 0,
    },
  );
}

// ============================================================
// 10. EXIBIR RELATÓRIO
// ============================================================

function exibirRelatorio(
  resultados: ResultadoMensal[],
  exemplos: ExemploNaoIdentificado[],
  duracaoMs: number,
): void {
  const totais = calcularTotais(resultados);

  const taxa =
    totais.analisadas > 0
      ? (
          (totais.identificadas /
            totais.analisadas) *
          100
        ).toFixed(2)
      : '0.00';

  console.log(
    '\n=== RELATÓRIO GEOGRÁFICO COMPLETO 2022 ===',
  );

  console.log('Banco:', BANCO_PERMITIDO);
  console.log(
    'Municípios:',
    TOTAL_MUNICIPIOS_ESPERADO,
  );
  console.log('Tamanho dos lotes:', TAMANHO_LOTE);

  console.table(resultados);

  console.log('\n=== TOTAIS GERAIS ===');
  console.table(totais);

  console.log(
    `Taxa de identificação: ${taxa}%`,
  );

  console.log(
    `Duração: ${(duracaoMs / 1000).toFixed(3)} segundos`,
  );

  console.log(
    '\n=== EXEMPLOS NÃO IDENTIFICADOS / AMBÍGUOS ===',
  );

  console.table(exemplos);
}

// ============================================================
// 11. EXECUÇÃO PRINCIPAL
// ============================================================

async function executar(): Promise<void> {
  validarArgumentos();

  const app = await NestFactory.createApplicationContext(
    AppModule,
    {
      logger: ['error', 'warn'],
    },
  );

  try {
    const dataSource = app.get(DataSource);

    await validarConexao(dataSource);
    



const diagnostico: Array<{
  id: string;
  latitude: string | number;
  longitude: string | number;
}> = await dataSource.query(
  `
  SELECT
    id_ocorrencia AS id,
    latitude,
    longitude
  FROM ocorrencia_criminal
  WHERE id_ocorrencia = ?
  `,
  ['25111'],
);

console.log(
  '\n=== DIAGNÓSTICO INTERNO: OCORRÊNCIA 25111 ===',
);
console.table(diagnostico);




    // Os 645 municípios ficam preparados em memória
    // durante toda a simulação.
    const municipios = await carregarMunicipios(
      dataSource,
    );

    const identificador =
      new IdentificarMunicipioPorCoordenadasService(
        municipios,
      );

    const importacoes = await carregarImportacoes(
      dataSource,
    );

    const resultados: ResultadoMensal[] = [];
    const exemplos: ExemploNaoIdentificado[] = [];

    const inicio = performance.now();

    for (const importacao of importacoes) {
      console.log(
        `Processando mês ${String(importacao.mes).padStart(2, '0')}...`,
      );

      const resultado = await processarMes(
        dataSource,
        importacao,
        identificador,
        exemplos,
      );

      resultados.push(resultado);

      console.log(
        `Mês ${String(importacao.mes).padStart(2, '0')}: ${resultado.analisadas} analisadas.`,
      );
    }

    const duracaoMs = performance.now() - inicio;

    const totais = calcularTotais(resultados);

    if (totais.analisadas !== totais.esperadas) {
      throw new Error(
        'A quantidade total analisada não corresponde à quantidade esperada.',
      );
    }

    if (
      totais.identificadas +
        totais.semCorrespondencia +
        totais.ambiguas +
        totais.coordenadasInvalidas !==
      totais.analisadas
    ) {
      throw new Error(
        'Os totais de classificação não correspondem às ocorrências analisadas.',
      );
    }

    exibirRelatorio(
      resultados,
      exemplos,
      duracaoMs,
    );
  } finally {
    await app.close();
  }
}

executar().catch((erro: unknown) => {
  console.error('Erro na simulação:', erro);
  process.exitCode = 1;
});
