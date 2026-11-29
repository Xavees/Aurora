
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import type {
  ImportacaoCriminalRepository,
} from '../../../../domain/repositories/importacao-criminal.repository.js';

import type {
  ImportacaoCriminal,
  DadosCriacaoImportacaoCriminal,
} from '../../../../domain/entities/importacao-criminal.entity.js';

import { ImportacaoCriminalOrmEntity } from '../entities/importacao-criminal.orm-entity.js';

import { ImportacaoCriminalMapper } from '../mappers/importacao-criminal.mapper.js';

@Injectable()
export class TypeOrmImportacaoCriminalRepository
  implements ImportacaoCriminalRepository
{
  constructor(
    @InjectRepository(ImportacaoCriminalOrmEntity)
    private readonly repository: Repository<ImportacaoCriminalOrmEntity>,
  ) {}

  // Verifica se um arquivo já foi registrado.
  async buscarPorHash(
    hashArquivo: string,
  ): Promise<ImportacaoCriminal | null> {
    const entidade = await this.repository.findOneBy({
      hashArquivo,
    });

    return entidade
      ? ImportacaoCriminalMapper.paraDominio(entidade)
      : null;
  }

  // Busca uma importação pelo ID.
  async buscarPorId(
    id: string,
  ): Promise<ImportacaoCriminal | null> {
    const entidade = await this.repository.findOneBy({
      id,
    });

    return entidade
      ? ImportacaoCriminalMapper.paraDominio(entidade)
      : null;
  }

  // Registra o início do processamento.
  async criar(
    dados: DadosCriacaoImportacaoCriminal,
  ): Promise<ImportacaoCriminal> {
    const entidade = this.repository.create({
      ...dados,
      status: 'EM_ANDAMENTO',
      registrosProcessados: 0,
      concluidoEm: null,
    });

    const salva = await this.repository.save(entidade);

    return ImportacaoCriminalMapper.paraDominio(salva);
  }

  // Marca a importação como concluída.
  async concluir(
    id: string,
    registrosProcessados: number,
  ): Promise<void> {
    const resultado = await this.repository.update(
      { id },
      {
        status: 'CONCLUIDA',
        registrosProcessados,
        concluidoEm: new Date(),
      },
    );

    if (resultado.affected === 0) {
      throw new NotFoundException(
        'Importação criminal não encontrada.',
      );
    }
  }

  // Registra uma falha no processamento.
  async registrarFalha(
    id: string,
  ): Promise<void> {
    const resultado = await this.repository.update(
      { id },
      {
        status: 'FALHOU',
        concluidoEm: null,
      },
    );

    if (resultado.affected === 0) {
      throw new NotFoundException(
        'Importação criminal não encontrada.',
      );
    }
  }


async buscarConcluidaPorPeriodoEFonte(
  anoReferencia: number,
  mesReferencia: number,
  fonte: string,
): Promise<ImportacaoCriminal | null> {
  const entidade = await this.repository.findOne({
    where: {
      anoReferencia,
      mesReferencia,
      fonte,
      status: 'CONCLUIDA',
    },
  });

  return entidade
    ? ImportacaoCriminalMapper.paraDominio(entidade)
    : null;
}


async listarPorAno(
  anoReferencia: number,
): Promise<ImportacaoCriminal[]> {
  const entidades = await this.repository.find({
    where: {
      anoReferencia,
    },
    order: {
      mesReferencia: 'ASC',
    },
  });

  return entidades.map((entidade) =>
    ImportacaoCriminalMapper.paraDominio(entidade),
  );
}



}
