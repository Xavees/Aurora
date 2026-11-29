import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type { DadosCriacaoOcorrenciaCriminal } from '../../../../domain/entities/ocorrencia-criminal.entity.js';

import type {
  OcorrenciaCriminalRepository,
  OcorrenciaParaAssociacaoTerritorial,
} from '../../../../domain/repositories/ocorrencia-criminal.repository.js';

import { OcorrenciaCriminalOrmEntity } from '../entities/ocorrencia-criminal.orm-entity.js';

@Injectable()
export class TypeOrmOcorrenciaCriminalRepository implements OcorrenciaCriminalRepository {
  private readonly TAMANHO_LOTE = 500;

  constructor(
    @InjectRepository(OcorrenciaCriminalOrmEntity)
    private readonly repository: Repository<OcorrenciaCriminalOrmEntity>,
  ) {}

  async salvarEmLote(
    ocorrencias: DadosCriacaoOcorrenciaCriminal[],
  ): Promise<number> {
    if (ocorrencias.length === 0) {
      return 0;
    }

    for (
      let inicio = 0;
      inicio < ocorrencias.length;
      inicio += this.TAMANHO_LOTE
    ) {
      const lote = ocorrencias.slice(inicio, inicio + this.TAMANHO_LOTE);

      await this.repository.insert(lote);
    }

    return ocorrencias.length;
  }

  async contarPorImportacao(idImportacao: string): Promise<number> {
    return this.repository.count({
      where: { idImportacao },
    });
  }

  async buscarLoteParaAssociacao(
    idImportacao: string,
    ultimoId: string,
    limite: number,
  ): Promise<OcorrenciaParaAssociacaoTerritorial[]> {
    if (!Number.isSafeInteger(limite) || limite <= 0) {
      throw new Error('Limite de consulta inválido.');
    }

    // Selecionamos somente os campos necessários
    // para a classificação territorial.
    const registros = await this.repository
      .createQueryBuilder('ocorrencia')
      .select('ocorrencia.id', 'id')
      .addSelect('ocorrencia.latitude', 'latitude')
      .addSelect('ocorrencia.longitude', 'longitude')
      .where('ocorrencia.idImportacao = :idImportacao', {
        idImportacao,
      })
      // O último ID funciona como cursor da paginação.
      .andWhere('ocorrencia.id > :ultimoId', {
        ultimoId,
      })
      .orderBy('ocorrencia.id', 'ASC')
      .limit(limite)
      .getRawMany<OcorrenciaParaAssociacaoTerritorial>();

    return registros.map((registro) => ({
      id: String(registro.id),
      latitude: registro.latitude,
      longitude: registro.longitude,
    }));
  }
}
