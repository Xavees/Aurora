export interface OcorrenciaMapa {
  id: string;
  tipoCrime: string;
  latitude: number;
  longitude: number;
  anoReferencia: number;
  mesReferencia: number;
}

export interface DetalhesOcorrenciaMapa
  extends OcorrenciaMapa {
  bairro: string | null;
  municipio: string | null;
  codigoOficial: string | null;
  fonte: string;
}

export interface FiltrosOcorrenciasMapa {
  latitudeMin: number;
  latitudeMax: number;
  longitudeMin: number;
  longitudeMax: number;
  anoReferencia: number;
  mesReferencia?: number;
  tipoCrime?: string;
  cursor?: string;
  limite: number;
}

export interface ResultadoOcorrenciasMapa {
  registros: OcorrenciaMapa[];
  proximoCursor: string | null;
  possuiMais: boolean;
}