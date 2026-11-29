
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type {
  DadosCriacaoTerritorio,
} from '../../../../domain/repositories/territorio.repository.js';

import type {
  ImportacaoTerritoriosRepository,
} from '../../../../domain/repositories/importacao-territorios.repository.js';

import { TerritorioOrmEntity } from '../entities/territorio.orm-entity.js';

@Injectable()
export class TypeOrmImportacaoTerritoriosRepository
  implements ImportacaoTerritoriosRepository
{
  constructor(
    @InjectRepository(TerritorioOrmEntity)
    private readonly repository: Repository<TerritorioOrmEntity>,
  ) {}

  async salvarEmLote(
    territorios: DadosCriacaoTerritorio[],
  ): Promise<number> {
    if (territorios.length === 0) {
      return 0;
    }

    return this.repository.manager.transaction(async (manager) => {
      const tamanhoLote = 20;

      for (
        let indice = 0;
        indice < territorios.length;
        indice += tamanhoLote
      ) {
        const lote = territorios.slice(
          indice,
          indice + tamanhoLote,
        );

        const registros = lote.map((territorio) => ({
          codigoOficial: territorio.codigoOficial,
          nome: territorio.nome,
          tipo: territorio.tipo,
          geometria: JSON.stringify(territorio.geometria),
          fonte: territorio.fonte,
        }));

        await manager.upsert(
          TerritorioOrmEntity,
          registros,
          ['tipo', 'codigoOficial'],
        );
      }

      return territorios.length;
    });
  }
}
