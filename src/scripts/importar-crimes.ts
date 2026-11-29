
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module.js';

import { ImportarCrimesUseCase } from '../modules/indicadores-criminais/application/use-cases/importar-crimes.use-case.js';

interface ArgumentosImportacao {
  arquivo: string;
  banco: string | null;
  confirmar: boolean;
}

function lerArgumentos(
  argumentos: string[],
): ArgumentosImportacao {
  let arquivo: string | null = null;
  let banco: string | null = null;
  let confirmar = false;

  for (let indice = 0; indice < argumentos.length; indice++) {
    const argumento = argumentos[indice];

    if (argumento === '--arquivo') {
      arquivo = argumentos[++indice] ?? null;
    } else if (argumento === '--banco') {
      banco = argumentos[++indice] ?? null;
    } else if (argumento === '--confirmar') {
      confirmar = true;
    } else {
      throw new Error(
        `Argumento desconhecido: ${argumento}`,
      );
    }
  }

  if (!arquivo || arquivo.startsWith('--')) {
    throw new Error(
      'Informe --arquivo caminho/para/crimes_AAAA-MM.xlsx',
    );
  }

  if (banco?.startsWith('--')) {
    throw new Error(
      'Informe um nome válido após --banco.',
    );
  }

  return { arquivo, banco, confirmar };
}

async function executar(): Promise<void> {
  const argumentos = lerArgumentos(
    process.argv.slice(2),
  );

  const app = await NestFactory.createApplicationContext(
    AppModule,
    { logger: ['error', 'warn'] },
  );

  try {
    const dataSource = app.get(DataSource);

    const resultadoBanco: Array<{ banco: string }> =
      await dataSource.query(
        'SELECT DATABASE() AS banco',
      );

    const bancoConectado = resultadoBanco[0]?.banco;

    if (!bancoConectado) {
      throw new Error(
        'Não foi possível identificar o banco conectado.',
      );
    }

    if (argumentos.confirmar) {
      if (
        bancoConectado !== 'aurora_test' ||
        argumentos.banco !== 'aurora_test' ||
        process.env.NODE_ENV !== 'test'
      ) {
        throw new Error(
          'Importação bloqueada: a gravação exige ' +
          'NODE_ENV=test, conexão com aurora_test ' +
          'e --banco aurora_test.',
        );
      }
    }

    const importarCrimes = app.get(
      ImportarCrimesUseCase,
    );

    const resultado = await importarCrimes.executar(
      argumentos.arquivo,
      argumentos.confirmar,
    );

    console.log('\n=== IMPORTAÇÃO CRIMINAL ===');
    console.log('Arquivo:', resultado.nomeArquivo);
    console.log('Período:', resultado.mesReferencia, '/', resultado.anoReferencia);
    console.log('Validados:', resultado.totalValidado);
    console.log('Processados:', resultado.totalProcessado);
    console.log('Simulação:', resultado.simulacao);
    console.log('Banco:', bancoConectado);
  } finally {
    await app.close();
  }
}

executar().catch((erro: unknown) => {
  console.error(
    'Falha na importação criminal:',
    erro instanceof Error ? erro.message : erro,
  );

  process.exitCode = 1;
});
