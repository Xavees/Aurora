
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { ImportacaoCriminalOrmEntity } from './importacao-criminal.orm-entity.js';

@Entity({ name: 'ocorrencia_criminal' })
@Index('uq_ocorrencia_importacao_linha', [
  'idImportacao',
  'numeroLinha',
], {
  unique: true,
})
@Index('idx_ocorrencia_coordenadas', [
  'latitude',
  'longitude',
])
export class OcorrenciaCriminalOrmEntity {
  @PrimaryGeneratedColumn({
    name: 'id_ocorrencia',
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'id_importacao',
    type: 'bigint',
  })
  idImportacao!: string;

  @ManyToOne(
    () => ImportacaoCriminalOrmEntity,
    { nullable: false, onDelete: 'RESTRICT' },
  )
  @JoinColumn({
    name: 'id_importacao',
    referencedColumnName: 'id',
  })
  importacao!: ImportacaoCriminalOrmEntity;

  @Column({
    name: 'numero_linha',
    type: 'int',
    unsigned: true,
  })
  numeroLinha!: number;

  @Column({
    name: 'tipo_crime',
    type: 'varchar',
    length: 255,
  })
  tipoCrime!: string;

  @Column({
    name: 'descricao',
    type: 'text',
    nullable: true,
  })
  descricao!: string | null;

  @Column({
    name: 'bairro_original',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  bairroOriginal!: string | null;

  @Column({
    name: 'latitude',
    type: 'decimal',
    precision: 10,
    scale: 8,
  })
  latitude!: number;

  @Column({
    name: 'longitude',
    type: 'decimal',
    precision: 11,
    scale: 8,
  })
  longitude!: number;
}
