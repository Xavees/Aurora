import type { FiltrosOcorrenciasMapa } from '../entities/ocorrencia-mapa.entity.js';
export type FiltrosConcentracao = Omit<FiltrosOcorrenciasMapa, 'limite' | 'cursor'>;
export interface ResultadoConcentracao { celulas: { latitudeMin: number; latitudeMax: number; longitudeMin: number; longitudeMax: number; quantidade: number }[]; total: number; maximo: number; ano: number; }
export interface ConcentracaoRepository { consultar(filtros: FiltrosConcentracao): Promise<ResultadoConcentracao>; }
export const CONCENTRACAO_REPOSITORY = Symbol('CONCENTRACAO_REPOSITORY');
