
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

import type {
  DadosCriacaoImportacaoCriminal,
  ImportacaoCriminal,
} from '../../../../domain/entities/importacao-criminal.entity.js';

import { ImportacaoCriminalOrmEntity } from '../entities/importacao-criminal.orm-entity.js';
import { ImportacaoCriminalMapper } from '../mappers/importacao-criminal.mapper.js';

@Injectable()
export class PersistenciaImportacaoCriminalService {
  async criar(
    manager: EntityManager,
    dados: DadosCriacaoImportacaoCriminal,
  ): Promise<ImportacaoCriminal> {
    // Usa o repositório vinculado à transação atual.
    const repository = manager.getRepository(
      ImportacaoCriminalOrmEntity,
    );

    const entidade = repository.create({
      ...dados,
      status: 'EM_ANDAMENTO',
      registrosProcessados: 0,
      concluidoEm: null,
    });

    const salva = await repository.save(entidade);

    return ImportacaoCriminalMapper.paraDominio(salva);
  }

  async concluir(
    manager: EntityManager,
    idImportacao: string,
    registrosProcessados: number,
  ): Promise<void> {
    const resultado = await manager.update(
      ImportacaoCriminalOrmEntity,
      { id: idImportacao },
      {
        status: 'CONCLUIDA',
        registrosProcessados,
        concluidoEm: new Date(),
      },
    );

    if (resultado.affected !== 1) {
      throw new Error(
        'Não foi possível concluir a importação criminal.',
      );
    }
  }
}
