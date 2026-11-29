
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module.js';

import {
  AssociarOcorrenciasATerritoriosUseCase,
} from '../modules/indicadores-criminais/application/use-cases/associar-ocorrencias-a-territorios.use-case.js';

import type {
  ModoAssociacao,
  ResultadoAssociacaoTerritorial,
} from '../modules/indicadores-criminais/application/use-cases/associar-ocorrencias-a-territorios.use-case.js';

const ANO_REFERENCIA = 2022;
const BANCO_PERMITIDO = 'aurora_test';

const RESULTADO_ESPERADO = {
  esperadas: 348428,
  analisadas: 348428,
  identificadas: 348309,
  semCorrespondencia: 119,
  ambiguas: 0,
  coordenadasInvalidas: 0,
};

// Valida a intenção de execução antes de iniciar o NestJS.
function validarArgumentos(): ModoAssociacao {
  const argumentos = process.argv.slice(2);
  const indiceBanco = argumentos.indexOf('--banco');

  if (
    process.env.NODE_ENV !== 'test' ||
    indiceBanco === -1 ||
    argumentos[indiceBanco + 1] !== BANCO_PERMITIDO
  ) {
    throw new Error(
      'Execução permitida apenas com NODE_ENV=test e --banco aurora_test.',
    );
  }

  const persistir = argumentos.includes('--persistir');
  const confirmar = argumentos.includes('--confirmar');

  if (persistir !== confirmar) {
    throw new Error(
      'A persistência exige --persistir e --confirmar juntos.',
    );
  }

  return persistir
    ? 'PERSISTENCIA'
    : 'SIMULACAO';
}

// Confere o banco efetivamente conectado,
// sem confiar apenas nos argumentos da CLI.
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

// Compara o processamento com os resultados
// da simulação geográfica original.
function validarResultado(
  resultado: ResultadoAssociacaoTerritorial,
): void {
  for (const [chave, esperado] of Object.entries(
    RESULTADO_ESPERADO,
  )) {
    const obtido =
      resultado[chave as keyof ResultadoAssociacaoTerritorial];

    if (obtido !== esperado) {
      throw new Error(
        `Divergência em ${chave}: esperado ${esperado}, obtido ${obtido}.`,
      );
    }
  }

  const persistidasEsperadas =
    resultado.modo === 'PERSISTENCIA'
      ? RESULTADO_ESPERADO.analisadas
      : 0;

  if (resultado.persistidas !== persistidasEsperadas) {
    throw new Error(
      'Quantidade de associações persistidas inconsistente.',
    );
  }
}

function exibirRelatorio(
  resultado: ResultadoAssociacaoTerritorial,
  duracaoMs: number,
): void {
  const taxaIdentificacao =
    resultado.analisadas > 0
      ? (
          resultado.identificadas /
          resultado.analisadas *
          100
        ).toFixed(2)
      : '0.00';

  console.log('\n=== ASSOCIAÇÃO TERRITORIAL ===');
  console.log('Banco:', BANCO_PERMITIDO);

  console.table(resultado);

  console.log(
    `Taxa de identificação: ${taxaIdentificacao}%`,
  );

  console.log(
    `Duração: ${(duracaoMs / 1000).toFixed(3)} segundos`,
  );
}

async function executar(): Promise<void> {
  const modo = validarArgumentos();

  // Carrega a aplicação sem iniciar um servidor HTTP.
  const app = await NestFactory.createApplicationContext(
    AppModule,
    {
      logger: ['error', 'warn'],
    },
  );

  try {
    const dataSource = app.get(DataSource);

    await validarConexao(dataSource);

    const useCase = app.get(
      AssociarOcorrenciasATerritoriosUseCase,
    );

    console.log('Banco validado:', BANCO_PERMITIDO);
    console.log('Modo de execução:', modo);

    // Antes de qualquer persistência, executa uma
    // simulação completa para validar os dados.
    if (modo === 'PERSISTENCIA') {
      console.log('Executando simulação preventiva...');

      const simulacao = await useCase.executar(
        ANO_REFERENCIA,
        'SIMULACAO',
      );

      validarResultado(simulacao);

      console.log('Simulação preventiva aprovada.');
    }

    const inicio = performance.now();

    const resultado = await useCase.executar(
      ANO_REFERENCIA,
      modo,
    );

    exibirRelatorio(
      resultado,
      performance.now() - inicio,
    );

    validarResultado(resultado);

    console.log('\nProcessamento validado com sucesso.');
  } finally {
    await app.close();
  }
}

executar().catch((erro: unknown) => {
  console.error('Erro na associação territorial:', erro);
  process.exitCode = 1;
});
