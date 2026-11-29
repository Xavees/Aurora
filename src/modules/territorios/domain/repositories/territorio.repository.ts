
import type {
  Territorio,
} from '../entities/territorio.entity.js';

export interface DadosCriacaoTerritorio {
  codigoOficial: string;
  nome: string;
  tipo: Territorio['tipo'];
  geometria: Territorio['geometria'];
  fonte: string;
}

export interface TerritorioRepository {
  buscarPorCodigo(
    tipo: Territorio['tipo'],
    codigoOficial: string,
  ): Promise<Territorio | null>;

  listar(): Promise<Territorio[]>;

  salvar(
    dados: DadosCriacaoTerritorio,
  ): Promise<Territorio>;

listarPaginado(
  pagina: number,
  limite: number,
): Promise<ResultadoTerritoriosPaginados>;


}


export interface ResumoTerritorio {
  codigoOficial: string;
  nome: string;
  tipo: Territorio['tipo'];
}

export interface ResultadoTerritoriosPaginados {
  registros: ResumoTerritorio[];
  total: number;
  pagina: number;
  limite: number;
}

