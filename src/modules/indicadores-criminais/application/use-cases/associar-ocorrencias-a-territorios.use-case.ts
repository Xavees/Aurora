import type { DadosAssociacaoTerritorial } from '../../domain/entities/associacao-territorial.entity.js';

import { Inject, Injectable } from '@nestjs/common';

import type { TerritorioRepository } from '../../../territorios/domain/repositories/territorio.repository.js';

import { TERRITORIO_REPOSITORY } from '../../../territorios/infrastructure/persistence/typeorm/repositories/territorio.repository.token.js';

import { IdentificarMunicipioPorCoordenadasService } from '../../../territorios/domain/services/identificar-municipio-por-coordenadas.service.js';
import type { ImportacaoCriminalRepository } from '../../domain/repositories/importacao-criminal.repository.js';
import { IMPORTACAO_CRIMINAL_REPOSITORY } from '../../domain/repositories/importacao-criminal.repository.token.js';
import { OCORRENCIA_CRIMINAL_REPOSITORY } from '../../domain/repositories/ocorrencia-criminal.repository.token.js';
import type { OcorrenciaCriminalRepository } from '../../domain/repositories/ocorrencia-criminal.repository.js';
import { ASSOCIACAO_TERRITORIAL_REPOSITORY } from '../../domain/repositories/associacao-territorial.repository.token.js';
import type { AssociacaoTerritorialRepository } from '../../domain/repositories/associacao-territorial.repository.js';

export type ModoAssociacao = 'SIMULACAO' | 'PERSISTENCIA';

export interface ResultadoAssociacaoTerritorial {
  anoReferencia: number;
  modo: ModoAssociacao;
  esperadas: number;
  analisadas: number;
  identificadas: number;
  semCorrespondencia: number;
  ambiguas: number;
  coordenadasInvalidas: number;
  persistidas: number;
}

@Injectable()
export class AssociarOcorrenciasATerritoriosUseCase {
  private readonly TAMANHO_LOTE = 2000;
  private readonly VERSAO_ALGORITMO = '1.0.0';
  private readonly TOTAL_MUNICIPIOS = 645;

  constructor(
    @Inject(IMPORTACAO_CRIMINAL_REPOSITORY)
    private readonly importacoes: ImportacaoCriminalRepository,

    @Inject(OCORRENCIA_CRIMINAL_REPOSITORY)
    private readonly ocorrencias: OcorrenciaCriminalRepository,

    @Inject(ASSOCIACAO_TERRITORIAL_REPOSITORY)
    private readonly associacoes: AssociacaoTerritorialRepository,

    @Inject(TERRITORIO_REPOSITORY)
    private readonly territorios: TerritorioRepository,
  ) {}

  async executar(
    anoReferencia: number,
    modo: ModoAssociacao = 'SIMULACAO',
  ): Promise<ResultadoAssociacaoTerritorial> {
    if (!Number.isSafeInteger(anoReferencia) || anoReferencia <= 0) {
      throw new Error('Ano de referência inválido.');
    }

    if (modo !== 'SIMULACAO' && modo !== 'PERSISTENCIA') {
      throw new Error('Modo de associação inválido.');
    }

    const territorios = await this.territorios.listar();

    const municipios = territorios.filter(
      (territorio) => territorio.tipo === 'MUNICIPIO',
    );

    if (municipios.length !== this.TOTAL_MUNICIPIOS) {
      throw new Error(
        `Esperados ${this.TOTAL_MUNICIPIOS} municípios, encontrados ${municipios.length}.`,
      );
    }

    // Prepara as geometrias e bounding boxes apenas uma vez.
    const identificador = new IdentificarMunicipioPorCoordenadasService(
      municipios,
    );

    const importacoes = await this.importacoes.listarPorAno(anoReferencia);

    if (importacoes.length !== 12) {
      throw new Error('São necessárias 12 importações mensais.');
    }

    const resultado: ResultadoAssociacaoTerritorial = {
      anoReferencia,
      modo,
      esperadas: 0,
      analisadas: 0,
      identificadas: 0,
      semCorrespondencia: 0,
      ambiguas: 0,
      coordenadasInvalidas: 0,
      persistidas: 0,
    };

    const meses = new Set<number>();

    // Valida todas as importações antes de iniciar
    // qualquer operação de persistência.
    for (const importacao of importacoes) {
      const mes = Number(importacao.mesReferencia);
      const total = Number(importacao.totalRegistros);

      if (!Number.isInteger(mes) || mes < 1 || mes > 12 || meses.has(mes)) {
        throw new Error(`Mês de referência inconsistente: ${mes}.`);
      }

      meses.add(mes);

      if (
        importacao.status !== 'CONCLUIDA' ||
        !Number.isSafeInteger(total) ||
        total < 0 ||
        total !== Number(importacao.registrosProcessados)
      ) {
        throw new Error(`Importação ${importacao.id} inconsistente.`);
      }

      const quantidade = await this.ocorrencias.contarPorImportacao(
        importacao.id,
      );

      if (quantidade !== total) {
        throw new Error(
          `Quantidade de ocorrências inconsistente na importação ${importacao.id}.`,
        );
      }

      resultado.esperadas += total;
    }

    for (const importacao of importacoes) {
      let ultimoId = '0';
      let analisadasNoMes = 0;

      while (true) {
        const ocorrencias = await this.ocorrencias.buscarLoteParaAssociacao(
          importacao.id,
          ultimoId,
          this.TAMANHO_LOTE,
        );

        if (ocorrencias.length === 0) {
          break;
        }

        const lote: DadosAssociacaoTerritorial[] = [];

        for (const ocorrencia of ocorrencias) {
          resultado.analisadas++;
          analisadasNoMes++;

          const latitude = this.converterCoordenada(ocorrencia.latitude);

          const longitude = this.converterCoordenada(ocorrencia.longitude);

          if (
            latitude === null ||
            longitude === null ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
          ) {
            resultado.coordenadasInvalidas++;

            // Não atribuímos um município a uma
            // ocorrência com coordenadas inválidas.
            continue;
          }

          const identificacao = identificador.identificar(longitude, latitude);

          const dadosBase = {
            ocorrenciaId: ocorrencia.id,
            metodo: 'PONTO_NO_POLIGONO' as const,
            versaoAlgoritmo: this.VERSAO_ALGORITMO,
          };

          switch (identificacao.status) {
            case 'IDENTIFICADO':
              resultado.identificadas++;

              lote.push({
                ...dadosBase,
                territorioId: identificacao.municipio.id,
                status: 'IDENTIFICADO',
              });

              break;

            case 'SEM_CORRESPONDENCIA':
              resultado.semCorrespondencia++;

              lote.push({
                ...dadosBase,
                territorioId: null,
                status: 'SEM_CORRESPONDENCIA',
              });

              break;

            case 'AMBIGUO':
              resultado.ambiguas++;

              lote.push({
                ...dadosBase,
                territorioId: null,
                status: 'AMBIGUO',
              });

              break;
          }
        }

        // A simulação nunca realiza gravações.
        if (modo === 'PERSISTENCIA' && lote.length > 0) {
          const quantidade = await this.associacoes.salvarEmLote(lote);

          if (quantidade !== lote.length) {
            throw new Error(
              'Quantidade de associações persistidas inconsistente.',
            );
          }

          resultado.persistidas += quantidade;
        }

        // Mantém o BIGINT como string durante a paginação.
        ultimoId = ocorrencias[ocorrencias.length - 1]!.id;
      }

      if (analisadasNoMes !== Number(importacao.totalRegistros)) {
        throw new Error(
          `Quantidade analisada inconsistente no mês ${importacao.mesReferencia}.`,
        );
      }
    }

    const totalClassificado =
      resultado.identificadas +
      resultado.semCorrespondencia +
      resultado.ambiguas +
      resultado.coordenadasInvalidas;

    if (
      resultado.analisadas !== resultado.esperadas ||
      totalClassificado !== resultado.analisadas
    ) {
      throw new Error('Resultado final da associação inconsistente.');
    }

    return resultado;
  }

  private converterCoordenada(valor: string | number | null): number | null {
    if (valor === null || (typeof valor === 'string' && valor.trim() === '')) {
      return null;
    }

    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : null;
  }
}
