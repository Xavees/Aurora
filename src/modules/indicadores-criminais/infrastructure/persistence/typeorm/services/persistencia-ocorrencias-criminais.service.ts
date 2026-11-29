
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

import type {
  DadosCriacaoOcorrenciaCriminal,
} from '../../../../domain/entities/ocorrencia-criminal.entity.js';

import { OcorrenciaCriminalOrmEntity } from '../entities/ocorrencia-criminal.orm-entity.js';

@Injectable()
export class PersistenciaOcorrenciasCriminaisService {
  private readonly TAMANHO_LOTE = 500;

  async salvarEmLote(
    manager: EntityManager,
    ocorrencias: DadosCriacaoOcorrenciaCriminal[],
  ): Promise<number> {
    if (ocorrencias.length === 0) {
      return 0;
    }

    const repository = manager.getRepository(
      OcorrenciaCriminalOrmEntity,
    );

    let totalProcessado = 0;

    for (
      let inicio = 0;
      inicio < ocorrencias.length;
      inicio += this.TAMANHO_LOTE
    ) {
      const lote = ocorrencias.slice(
        inicio,
        inicio + this.TAMANHO_LOTE,
      );

      await repository.insert(lote);

      totalProcessado += lote.length;
    }

    return totalProcessado;
  }
}
