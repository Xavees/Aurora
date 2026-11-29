
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  IndicadoresMunicipio,
} from '../../domain/entities/indicador-criminal.entity.js';

import type {
  IndicadorCriminalRepository,
} from '../../domain/repositories/indicador-criminal.repository.js';

import type {
  ImportacaoCriminalRepository,
} from '../../domain/repositories/importacao-criminal.repository.js';

import { INDICADOR_CRIMINAL_REPOSITORY } from '../../domain/repositories/indicador-criminal.repository.token.js';

import { IMPORTACAO_CRIMINAL_REPOSITORY } from '../../domain/repositories/importacao-criminal.repository.token.js';

@Injectable()
export class ConsultarIndicadoresMunicipioUseCase {
  constructor(
    @Inject(INDICADOR_CRIMINAL_REPOSITORY)
    private readonly indicadores: IndicadorCriminalRepository,

    @Inject(IMPORTACAO_CRIMINAL_REPOSITORY)
    private readonly importacoes: ImportacaoCriminalRepository,
  ) {}

  async executar(
    codigoOficial: string,
    anoReferencia: number = 2022,
  ): Promise<IndicadoresMunicipio> {
    if (!/^\d{7}$/.test(codigoOficial)) {
      throw new BadRequestException(
        'Código oficial do município inválido.',
      );
    }

    if (
      !Number.isInteger(anoReferencia) ||
      anoReferencia <= 0
    ) {
      throw new BadRequestException(
        'Ano de referência inválido.',
      );
    }

    // Atualmente, somente 2022 possui associações
    // territoriais processadas e auditadas.
    if (anoReferencia !== 2022) {
      throw new NotFoundException(
        'Indicadores indisponíveis para o ano solicitado.',
      );
    }

    const importacoes =
      await this.importacoes.listarPorAno(anoReferencia);

    const meses = new Set(
      importacoes.map(
        (importacao) => Number(importacao.mesReferencia),
      ),
    );

    const anoCompleto =
      importacoes.length === 12 &&
      meses.size === 12 &&
      importacoes.every(
        (importacao) =>
          Number.isInteger(Number(importacao.mesReferencia)) &&
          Number(importacao.mesReferencia) >= 1 &&
          Number(importacao.mesReferencia) <= 12 &&
          importacao.status === 'CONCLUIDA' &&
          Number(importacao.totalRegistros) ===
            Number(importacao.registrosProcessados),
      );

    // Evita apresentar ausência de dados como
    // ausência de ocorrências criminais.
    if (!anoCompleto) {
      throw new NotFoundException(
        'Dados criminais incompletos para o ano solicitado.',
      );
    }

    const resultado =
      await this.indicadores.consultarPorMunicipio(
        codigoOficial,
        anoReferencia,
      );

    if (!resultado) {
      throw new NotFoundException(
        'Município não encontrado.',
      );
    }

    return resultado;
  }
}
