
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  DetalhesOcorrenciaMapa,
} from '../../domain/entities/ocorrencia-mapa.entity.js';

import type {
  OcorrenciaMapaRepository,
} from '../../domain/repositories/ocorrencia-mapa.repository.js';

import { OCORRENCIA_MAPA_REPOSITORY } from '../../domain/repositories/ocorrencia-mapa.repository.token.js';

@Injectable()
export class BuscarDetalhesOcorrenciaUseCase {
  constructor(
    @Inject(OCORRENCIA_MAPA_REPOSITORY)
    private readonly ocorrencias: OcorrenciaMapaRepository,
  ) {}

  async executar(
    id: string,
  ): Promise<DetalhesOcorrenciaMapa> {
    if (
      !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > 9223372036854775807n
    ) {
      throw new BadRequestException(
        'Identificador de ocorrência inválido.',
      );
    }

    const ocorrencia =
      await this.ocorrencias.buscarPorId(id);

    if (!ocorrencia) {
      throw new NotFoundException(
        'Ocorrência criminal não encontrada.',
      );
    }

    return ocorrencia;
  }
}
