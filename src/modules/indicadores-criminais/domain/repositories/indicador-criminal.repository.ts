import type {
  IndicadoresMunicipio,
} from '../entities/indicador-criminal.entity.js';

export interface IndicadorCriminalRepository {
  consultarPorMunicipio(
    codigoOficial: string,
    anoReferencia: number,
  ): Promise<IndicadoresMunicipio | null>;
}