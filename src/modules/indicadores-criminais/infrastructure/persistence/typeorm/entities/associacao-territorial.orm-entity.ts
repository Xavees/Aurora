
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

import type {
  MetodoAssociacaoTerritorial,
  StatusAssociacaoTerritorial,
} from '../../../../domain/entities/associacao-territorial.entity.js';

/**
 * Representação da tabela ocorrencia_territorio.
 *
 * Armazena a classificação geográfica de cada
 * ocorrência criminal, preservando os dados originais.
 */
@Entity({ name: 'ocorrencia_territorio' })
@Index(
  'idx_ocorrencia_territorio_municipio',
  ['territorioId', 'status'],
)
@Index(
  'idx_ocorrencia_territorio_status',
  ['status'],
)
export class AssociacaoTerritorialOrmEntity {
  /**
   * Cada ocorrência possui no máximo uma
   * classificação territorial vigente.
   *
   * A chave estrangeira será garantida pelo MariaDB.
   */
  @PrimaryColumn({
    name: 'id_ocorrencia',
    type: 'bigint',
  })
  ocorrenciaId!: string;

  /**
   * Pode ser NULL quando nenhuma correspondência
   * for encontrada ou quando houver ambiguidade.
   */
  @Column({
    name: 'id_territorio',
    type: 'bigint',
    nullable: true,
  })
  territorioId!: string | null;

  @Column({
    name: 'status_associacao',
    type: 'enum',
    enum: [
      'IDENTIFICADO',
      'SEM_CORRESPONDENCIA',
      'AMBIGUO',
    ],
  })
  status!: StatusAssociacaoTerritorial;

  @Column({
    name: 'metodo_associacao',
    type: 'varchar',
    length: 40,
    default: 'PONTO_NO_POLIGONO',
  })
  metodo!: MetodoAssociacaoTerritorial;

  @Column({
    name: 'versao_algoritmo',
    type: 'varchar',
    length: 20,
    default: '1.0.0',
  })
  versaoAlgoritmo!: string;

  @CreateDateColumn({
    name: 'data_associacao',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  dataAssociacao!: Date;
}
