
import {
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';

import { basename } from 'node:path';

import { IMPORTACAO_CRIMINAL_REPOSITORY } from '../../domain/repositories/importacao-criminal.repository.token.js';

import type {
  ImportacaoCriminalRepository,
} from '../../domain/repositories/importacao-criminal.repository.js';

import type {
  DadosCriacaoOcorrenciaCriminal,
} from '../../domain/entities/ocorrencia-criminal.entity.js';

import type {
  ResultadoImportacaoCriminal,
} from '../types/resultado-importacao-criminal.js';

import { calcularHashArquivo } from '../services/calcular-hash-arquivo.js';

import { prepararImportacaoCriminal } from '../services/preparar-importacao-criminal.js';

import { lerLotesImportacaoCriminal } from '../services/ler-lotes-importacao-criminal.js';

import { extrairPeriodoPlanilha } from '../parsers/extrair-periodo-planilha.js';

import { TransacaoImportacaoCriminalService } from '../../infrastructure/persistence/typeorm/services/transacao-importacao-criminal.service.js';

import { PersistenciaImportacaoCriminalService } from '../../infrastructure/persistence/typeorm/services/persistencia-importacao-criminal.service.js';

import { PersistenciaOcorrenciasCriminaisService } from '../../infrastructure/persistence/typeorm/services/persistencia-ocorrencias-criminais.service.js';

@Injectable()
export class ImportarCrimesUseCase {
  private readonly FONTE = 'Dados criminais 2022';

  constructor(
    @Inject(IMPORTACAO_CRIMINAL_REPOSITORY)
    private readonly importacaoRepository: ImportacaoCriminalRepository,

    private readonly transacao: TransacaoImportacaoCriminalService,

    private readonly persistenciaImportacao: PersistenciaImportacaoCriminalService,

    private readonly persistenciaOcorrencias: PersistenciaOcorrenciasCriminaisService,
  ) {}

  async executar(
    caminhoArquivo: string,
    confirmarImportacao = false,
  ): Promise<ResultadoImportacaoCriminal> {
    // 1. Identificar o período pelo nome do arquivo.
    const { anoReferencia, mesReferencia } =
      extrairPeriodoPlanilha(caminhoArquivo);

    const nomeArquivo = basename(caminhoArquivo);

    // 2. Calcular SHA-256 do arquivo original.
    const hashArquivo = await calcularHashArquivo(
      caminhoArquivo,
    );

    // 3. Verificar duplicidade pelo hash.
    const existente = await this.importacaoRepository
      .buscarPorHash(hashArquivo);

    if (existente) {
      throw new ConflictException(
        'Este arquivo já possui uma importação registrada.',
      );
    }

    // 4. Verificar duplicidade por período e fonte.
    const periodoExistente = await this.importacaoRepository
      .buscarConcluidaPorPeriodoEFonte(
        anoReferencia,
        mesReferencia,
        this.FONTE,
      );

    if (periodoExistente) {
      throw new ConflictException(
        'Já existe uma importação concluída para este período e fonte.',
      );
    }

    // 5. Validar o XLSX inteiro antes de abrir a transação.
    const preparada = await prepararImportacaoCriminal(
      caminhoArquivo,
    );

    try {
      const totalValidado = preparada.totalRegistros;

      // 6. Simulação: não acessa a persistência de escrita.
      if (!confirmarImportacao) {
        return {
          nomeArquivo,
          anoReferencia,
          mesReferencia,
          hashArquivo,
          totalValidado,
          totalProcessado: 0,
          simulacao: true,
        };
      }

      // Evita registrar uma importação vazia.
      if (totalValidado === 0) {
        throw new Error(
          'A planilha não possui ocorrências para importar.',
        );
      }

      // 7. Todas as operações abaixo compartilham
      // o mesmo EntityManager transacional.
      const totalProcessado = await this.transacao.executar(
        async (manager) => {
          // Registra o arquivo na tabela importacao_criminal.
          const importacao =
            await this.persistenciaImportacao.criar(
              manager,
              {
                nomeArquivo,
                hashArquivo,
                anoReferencia,
                mesReferencia,
                fonte: this.FONTE,
                totalRegistros: totalValidado,
              },
            );

          let processados = 0;

          // 8. Lê o JSONL progressivamente.
          for await (
            const lote of lerLotesImportacaoCriminal(
              preparada.caminhoTemporario,
            )
          ) {
            // Associa as linhas à importação criada.
            const ocorrencias: DadosCriacaoOcorrenciaCriminal[] =
              lote.map((registro) => ({
                idImportacao: importacao.id,
                numeroLinha: registro.numeroLinha,
                tipoCrime: registro.tipoCrime,
                descricao: registro.descricao,
                bairroOriginal: registro.bairroOriginal,
                latitude: registro.latitude,
                longitude: registro.longitude,
              }));

            // 9. Persiste usando o mesmo EntityManager.
            const quantidade =
              await this.persistenciaOcorrencias.salvarEmLote(
                manager,
                ocorrencias,
              );

            processados += quantidade;
          }

          // 10. Confere a quantidade antes do COMMIT.
          if (processados !== totalValidado) {
            throw new Error(
              `Divergência na importação criminal: ` +
              `${totalValidado} validados, ` +
              `${processados} processados.`,
            );
          }

          // 11. Marca a importação como concluída.
          await this.persistenciaImportacao.concluir(
            manager,
            importacao.id,
            processados,
          );

          return processados;
        },
      );

      return {
        nomeArquivo,
        anoReferencia,
        mesReferencia,
        hashArquivo,
        totalValidado,
        totalProcessado,
        simulacao: false,
      };
    } finally {
      // Remove o JSONL, independentemente do resultado.
      await preparada.limpar();
    }
  }
}
