
export type TipoTerritorio =
  | 'MUNICIPIO'
  | 'DISTRITO'
  | 'BAIRRO';

export type GeometriaTerritorio = {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
};

export interface Territorio {
  id: string;
  codigoOficial: string;
  nome: string;
  tipo: TipoTerritorio;
  geometria: GeometriaTerritorio;
  fonte: string;
}
