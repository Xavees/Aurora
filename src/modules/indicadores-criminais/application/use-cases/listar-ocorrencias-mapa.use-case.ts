
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  FiltrosOcorrenciasMapa,
  ResultadoOcorrenciasMapa,
} from '../../domain/entities/ocorrencia-mapa.entity.js';

import type {
  OcorrenciaMapaRepository,
} from '../../domain/repositories/ocorrencia-mapa.repository.js';

import { OCORRENCIA_MAPA_REPOSITORY } from '../../domain/repositories/ocorrencia-mapa.repository.token.js';

@Injectable()
export class ListarOcorrenciasMapaUseCase {
  constructor(
    @Inject(OCORRENCIA_MAPA_REPOSITORY)
    private readonly ocorrencias: OcorrenciaMapaRepository,
  ) {}

  async executar(
    filtros: FiltrosOcorrenciasMapa,
  ): Promise<ResultadoOcorrenciasMapa> {
    this.validarLimitesGeograficos(filtros);

    if (
      !Number.isInteger(filtros.anoReferencia) ||
      filtros.anoReferencia <= 0
    ) {
      throw new BadRequestException(
        'Ano de referência inválido.',
      );
    }

    if (filtros.anoReferencia !== 2022) {
      throw new NotFoundException(
        'Dados criminais indisponíveis para o ano solicitado.',
      );
    }

    if (
      filtros.mesReferencia !== undefined &&
      (
        !Number.isInteger(filtros.mesReferencia) ||
        filtros.mesReferencia < 1 ||
        filtros.mesReferencia > 12
      )
    ) {
      throw new BadRequestException(
        'Mês de referência inválido.',
      );
    }

    if (
      !Number.isInteger(filtros.limite) ||
      filtros.limite < 1 ||
      filtros.limite > 2000
    ) {
      throw new BadRequestException(
        'O limite deve estar entre 1 e 2000.',
      );
    }

    if (filtros.cursor !== undefined) {
      if (
        !/^[1-9]\d{0,18}$/.test(filtros.cursor) ||
        BigInt(filtros.cursor) > 9223372036854775807n
      ) {
        throw new BadRequestException(
          'Cursor de paginação inválido.',
        );
      }
    }

    if (
      filtros.tipoCrime !== undefined &&
      (
        typeof filtros.tipoCrime !== 'string' ||
        filtros.tipoCrime.trim().length === 0 ||
        filtros.tipoCrime.length > 255
      )
    ) {
      throw new BadRequestException(
        'Tipo de crime inválido.',
      );
    }

    return this.ocorrencias.listar(filtros);
  }

  private validarLimitesGeograficos(
    filtros: FiltrosOcorrenciasMapa,
  ): void {
    const {
      latitudeMin,
      latitudeMax,
      longitudeMin,
      longitudeMax,
    } = filtros;

    const coordenadas = [
      latitudeMin,
      latitudeMax,
      longitudeMin,
      longitudeMax,
    ];

    if (
      coordenadas.some(
        (valor) => !Number.isFinite(valor),
      ) ||
      latitudeMin < -90 ||
      latitudeMax > 90 ||
      longitudeMin < -180 ||
      longitudeMax > 180 ||
      latitudeMin >= latitudeMax ||
      longitudeMin >= longitudeMax
    ) {
      throw new BadRequestException(
        'Limites geográficos inválidos.',
      );
    }
  }
}
