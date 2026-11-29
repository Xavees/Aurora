
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import type {
  TipoTerritorio,
} from '../../../../domain/entities/territorio.entity.js';

/**
 * Representação dos territórios geográficos no MariaDB.
 *
 * Os polígonos são independentes das áreas circulares
 * já existentes no Aurora.
 */
@Entity({ name: 'territorio_poligono' })
@Index('uq_territorio_tipo_codigo', ['tipo', 'codigoOficial'], {
  unique: true,



})

@Index('idx_territorio_nome_id', ['nome', 'id'])

export class TerritorioOrmEntity {
  @PrimaryGeneratedColumn({
    name: 'id_territorio',
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'codigo_oficial',
    type: 'varchar',
    length: 32,
  })
  codigoOficial!: string;

  @Column({
    name: 'nome',
    type: 'varchar',
    length: 150,
  })
  nome!: string;

  @Column({
    name: 'tipo_territorio',
    type: 'enum',
    enum: ['MUNICIPIO', 'DISTRITO', 'BAIRRO'],
  })
  tipo!: TipoTerritorio;

  /**
   * Armazena a geometria GeoJSON completa.
   * O repositório fará a conversão entre JSON e string.
   */
  @Column({
    name: 'geometria',
    type: 'longtext',
  })
  geometria!: string;

  @Column({
    name: 'fonte',
    type: 'varchar',
    length: 255,
  })
  fonte!: string;

  @CreateDateColumn({
    name: 'data_criacao',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  dataCriacao!: Date;

  @UpdateDateColumn({
    name: 'data_atualizacao',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  dataAtualizacao!: Date;
}
