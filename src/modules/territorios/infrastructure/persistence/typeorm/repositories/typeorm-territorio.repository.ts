
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type {
  Territorio,
  GeometriaTerritorio,
} from '../../../../domain/entities/territorio.entity.js';

import type {
  DadosCriacaoTerritorio,
  ResultadoTerritoriosPaginados,
  TerritorioRepository,
} from '../../../../domain/repositories/territorio.repository.js';

import { TerritorioOrmEntity } from '../entities/territorio.orm-entity.js';

@Injectable()
export class TypeOrmTerritorioRepository
  implements TerritorioRepository
{
  constructor(
    @InjectRepository(TerritorioOrmEntity)
    private readonly repository: Repository<TerritorioOrmEntity>,
  ) {}

  // Busca um território pelo tipo e código oficial.
  async buscarPorCodigo(
    tipo: Territorio['tipo'],
    codigoOficial: string,
  ): Promise<Territorio | null> {
    const entidade = await this.repository.findOneBy({
      tipo,
      codigoOficial,
    });

    return entidade ? this.paraDominio(entidade) : null;
  }

  // Lista os territórios cadastrados.
  async listar(): Promise<Territorio[]> {
    const entidades = await this.repository.find({
      order: {
        nome: 'ASC',
      },
    });

    return entidades.map((entidade) =>
      this.paraDominio(entidade),
    );
  }

  // Insere ou atualiza um território sem duplicar seu código.
  async salvar(
    dados: DadosCriacaoTerritorio,
  ): Promise<Territorio> {
    await this.repository.upsert(
      {
        codigoOficial: dados.codigoOficial,
        nome: dados.nome,
        tipo: dados.tipo,
        geometria: JSON.stringify(dados.geometria),
        fonte: dados.fonte,
      },
      ['tipo', 'codigoOficial'],
    );

    const entidade = await this.repository.findOneByOrFail({
      tipo: dados.tipo,
      codigoOficial: dados.codigoOficial,
    });

    return this.paraDominio(entidade);    
  }


async listarPaginado(
  pagina: number,
  limite: number,
): Promise<ResultadoTerritoriosPaginados> {
  const paginaSegura = Math.max(1, Math.trunc(pagina));
  const limiteSeguro = Math.min(
    100,
    Math.max(1, Math.trunc(limite)),
  );

  const [entidades, total] = await this.repository
    .createQueryBuilder('territorio')
    .select([
      'territorio.codigoOficial',
      'territorio.nome',
      'territorio.tipo',
    ])
    .orderBy('territorio.nome', 'ASC')
    .addOrderBy('territorio.id', 'ASC')
    .skip((paginaSegura - 1) * limiteSeguro)
    .take(limiteSeguro)
    .getManyAndCount();

  return {
    registros: entidades.map((entidade) => ({
      codigoOficial: entidade.codigoOficial,
      nome: entidade.nome,
      tipo: entidade.tipo,
    })),
    total,
    pagina: paginaSegura,
    limite: limiteSeguro,
  };
}


  // Converte o registro do MariaDB para a entidade de domínio.
  private paraDominio(
    entidade: TerritorioOrmEntity,
  ): Territorio {
    return {
      id: String(entidade.id),
      codigoOficial: entidade.codigoOficial,
      nome: entidade.nome,
      tipo: entidade.tipo,
      geometria: JSON.parse(
        entidade.geometria,
      ) as GeometriaTerritorio,
      fonte: entidade.fonte,
    };
  }
}
