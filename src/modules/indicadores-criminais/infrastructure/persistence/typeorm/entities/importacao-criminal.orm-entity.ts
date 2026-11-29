
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

import type {
  StatusImportacaoCriminal,
} from '../../../../domain/entities/importacao-criminal.entity.js';

@Entity({ name: 'importacao_criminal' })
@Index('uq_importacao_criminal_hash', ['hashArquivo'], {
  unique: true,
})

@Index(
  'uq_importacao_criminal_periodo_fonte',
  ['anoReferencia', 'mesReferencia', 'fonte'],
  { unique: true },
)

export class ImportacaoCriminalOrmEntity {
  @PrimaryGeneratedColumn({
    name: 'id_importacao',
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'nome_arquivo',
    type: 'varchar',
    length: 255,
  })
  nomeArquivo!: string;

  @Column({
    name: 'hash_arquivo',
    type: 'char',
    length: 64,
  })
  hashArquivo!: string;

  @Column({
    name: 'ano_referencia',
    type: 'smallint',
  })
  anoReferencia!: number;

  @Column({
    name: 'mes_referencia',
    type: 'tinyint',
  })
  mesReferencia!: number;

  @Column({
    name: 'fonte',
    type: 'varchar',
    length: 255,
  })
  fonte!: string;

  @Column({
    name: 'status',
    type: 'enum',
    enum: ['EM_ANDAMENTO', 'CONCLUIDA', 'FALHOU'],
    default: 'EM_ANDAMENTO',
  })
  status!: StatusImportacaoCriminal;

  @Column({
    name: 'total_registros',
    type: 'int',
    unsigned: true,
  })
  totalRegistros!: number;

  @Column({
    name: 'registros_processados',
    type: 'int',
    unsigned: true,
    default: 0,
  })
  registrosProcessados!: number;

  @CreateDateColumn({
    name: 'criado_em',
    type: 'datetime',
  })
  criadoEm!: Date;

  @Column({
    name: 'concluido_em',
    type: 'datetime',
    nullable: true,
  })
  concluidoEm!: Date | null;
}
