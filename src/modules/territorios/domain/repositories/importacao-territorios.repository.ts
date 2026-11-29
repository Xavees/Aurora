import type {
  DadosCriacaoTerritorio,
} from './territorio.repository.js';

export interface ImportacaoTerritoriosRepository {
  salvarEmLote(
    territorios: DadosCriacaoTerritorio[],
  ): Promise<number>;
}
