import type { DadosCriacaoOcorrenciaCriminal } from '../entities/ocorrencia-criminal.entity.js';

/** Projeção de leitura usada pela associação territorial, sem dependência do ORM. */
export interface OcorrenciaParaAssociacaoTerritorial {
  id: string;
  latitude: string | number | null;
  longitude: string | number | null;
}

export interface OcorrenciaCriminalRepository {
  salvarEmLote(ocorrencias: DadosCriacaoOcorrenciaCriminal[]): Promise<number>;

  contarPorImportacao(idImportacao: string): Promise<number>;

  /** Lê o próximo lote por cursor, sem persistir associações territoriais. */
  buscarLoteParaAssociacao(
    idImportacao: string,
    ultimoId: string,
    limite: number,
  ): Promise<OcorrenciaParaAssociacaoTerritorial[]>;
}
