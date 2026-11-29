
import 'reflect-metadata';

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module.js';
import { ImportarTerritoriosUseCase } from '../modules/territorios/application/use-cases/importar-territorios.use-case.js';





async function main(): Promise<void> {
  const argumentos = process.argv.slice(2);

  const indiceArquivo = argumentos.indexOf('--arquivo');

  if (
    indiceArquivo === -1 ||
    !argumentos[indiceArquivo + 1]
  ) {
    throw new Error(
      'Informe o caminho usando --arquivo.',
    );
  }

  const caminho = resolve(argumentos[indiceArquivo + 1]);

  const confirmar = argumentos.includes('--confirmar');

  const contexto = await NestFactory.createApplicationContext(
    AppModule,
    { logger: ['error', 'warn'] },
  );

  try {
    const db = contexto.get(DataSource);

    const registros: Array<{ banco: string }> =
      await db.query('SELECT DATABASE() AS banco');

    const banco = registros[0]?.banco;

    if (!banco) {
      throw new Error('Banco de dados não identificado.');
    }

    console.log(`Banco conectado: ${banco}`);

    // A gravação exige autorização explícita do banco.
    if (confirmar) {
      const indiceBanco = argumentos.indexOf('--banco');
      const bancoAutorizado =
        argumentos[indiceBanco + 1];

      if (
        bancoAutorizado !== banco ||
        !['aurora_test', 'app_aurora'].includes(banco)
      ) {
        throw new Error(
          'Importação bloqueada: banco não autorizado.',
        );
      }
    }

    const texto = await readFile(caminho, 'utf8');
    const conteudo: unknown = JSON.parse(texto);

    const useCase = contexto.get(
      ImportarTerritoriosUseCase,
    );

    const resultado = await useCase.executar(
      conteudo,
      confirmar,
    );

    console.log('\n=== IMPORTAÇÃO DE TERRITÓRIOS ===');
    console.log('Validados:', resultado.totalValidado);
    console.log('Processados:', resultado.totalProcessado);
    console.log('Simulação:', resultado.simulacao);
    console.log('Banco:', banco);
  } finally {
    await contexto.close();
  }
}

main().catch((erro: unknown) => {
  console.error('Falha na importação:', erro);
  process.exitCode = 1;
});
