
import type {
  AssociacaoTerritorial,
  DadosAssociacaoTerritorial,
} from '../entities/associacao-territorial.entity.js';

/**
 * Contrato de persistência das associações geográficas.
 *
 * Define as operações necessárias sem depender
 * do TypeORM ou do MariaDB.
 */
export interface AssociacaoTerritorialRepository {
  /**
   * Busca a associação de uma ocorrência.
   *
   * Retorna null quando a ocorrência ainda
   * não possui classificação persistida.
   */
  buscarPorOcorrenciaId(
    ocorrenciaId: string,
  ): Promise<AssociacaoTerritorial | null>;

  /**
   * Persiste um lote de classificações.
   *
   * Deve permitir reprocessamento idempotente,
   * sem duplicar associações.
   *
   * A implementação será responsável por
   * preservar a integridade transacional.
   */
  salvarEmLote(
    associacoes: DadosAssociacaoTerritorial[],
  ): Promise<number>;

  /**
   * Conta as associações por status.
   *
   * Utilizado na auditoria posterior
   * ao processamento geográfico.
   */
  contarPorStatus(): Promise<{
    identificadas: number;
    semCorrespondencia: number;
    ambiguas: number;
  }>;

  /**
   * Retorna a quantidade total de
   * associações persistidas.
   */
  contarTotal(): Promise<number>;
}
