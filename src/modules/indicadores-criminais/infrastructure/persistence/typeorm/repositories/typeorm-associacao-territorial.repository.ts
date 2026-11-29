import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type {
  AssociacaoTerritorial,
  DadosAssociacaoTerritorial,
} from '../../../../domain/entities/associacao-territorial.entity.js';

import type { AssociacaoTerritorialRepository } from '../../../../domain/repositories/associacao-territorial.repository.js';

import { AssociacaoTerritorialOrmEntity } from '../entities/associacao-territorial.orm-entity.js';
import { AssociacaoTerritorialMapper } from '../mappers/associacao-territorial.mapper.js';

@Injectable()
export class TypeOrmAssociacaoTerritorialRepository
  implements AssociacaoTerritorialRepository
{
  private readonly TAMANHO_LOTE = 500;

  constructor(
    @InjectRepository(AssociacaoTerritorialOrmEntity)
    private readonly repository: Repository<AssociacaoTerritorialOrmEntity>,
  ) {}

  async buscarPorOcorrenciaId(
    ocorrenciaId: string,
  ): Promise<AssociacaoTerritorial | null> {
    const entidade = await this.repository.findOneBy({ ocorrenciaId });

    return entidade
      ? AssociacaoTerritorialMapper.paraDominio(entidade)
      : null;
  }

  async salvarEmLote(
    associacoes: DadosAssociacaoTerritorial[],
  ): Promise<number> {
    if (associacoes.length === 0) return 0;

    // Todos os lotes fazem parte da mesma transação.
    // Se algum deles falhar, as gravações desta chamada serão revertidas.
    await this.repository.manager.transaction(async (manager) => {
      // É importante obter o repositório pelo manager transacional,
      // e não utilizar o repositório global dentro da transação.
      const repositorioTransacional = manager.getRepository(
        AssociacaoTerritorialOrmEntity,
      );

      for (
        let inicio = 0;
        inicio < associacoes.length;
        inicio += this.TAMANHO_LOTE
      ) {
        const lote = associacoes.slice(
          inicio,
          inicio + this.TAMANHO_LOTE,
        );

        // Upsert permite inserir novas associações e atualizar
        // as existentes usando id_ocorrencia como chave de conflito.
        await repositorioTransacional.upsert(lote, ['ocorrenciaId']);
      }
    });

    // Retorna quantas associações foram processadas pela operação,
    // incluindo as que já existiam e foram atualizadas.
    return associacoes.length;
  }

  async contarPorStatus(): Promise<{
    identificadas: number;
    semCorrespondencia: number;
    ambiguas: number;
  }> {
    const [identificadas, semCorrespondencia, ambiguas] =
      await Promise.all([
        this.repository.countBy({ status: 'IDENTIFICADO' }),
        this.repository.countBy({ status: 'SEM_CORRESPONDENCIA' }),
        this.repository.countBy({ status: 'AMBIGUO' }),
      ]);

    return {
      identificadas,
      semCorrespondencia,
      ambiguas,
    };
  }

  async contarTotal(): Promise<number> {
    return this.repository.count();
  }
}