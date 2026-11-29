import type {
  DetalhesOcorrenciaMapa,
  FiltrosOcorrenciasMapa,
  ResultadoOcorrenciasMapa,
} from '../entities/ocorrencia-mapa.entity.js';

export interface OcorrenciaMapaRepository {
  listar(
    filtros: FiltrosOcorrenciasMapa,
  ): Promise<ResultadoOcorrenciasMapa>;

  buscarPorId(
    id: string,
  ): Promise<DetalhesOcorrenciaMapa | null>;
}