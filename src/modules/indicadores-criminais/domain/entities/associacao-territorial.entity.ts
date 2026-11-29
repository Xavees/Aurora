
export type StatusAssociacaoTerritorial =
  | 'IDENTIFICADO'
  | 'SEM_CORRESPONDENCIA'
  | 'AMBIGUO';

export type MetodoAssociacaoTerritorial =
  | 'PONTO_NO_POLIGONO';

/**
 * Representa o resultado da associação geográfica
 * de uma ocorrência criminal a um território.
 *
 * Esta entidade pertence ao domínio e não depende
 * do TypeORM nem do MariaDB.
 */
export interface AssociacaoTerritorial {
  ocorrenciaId: string;

  // Nulo quando não existe município identificado
  // ou quando a classificação é ambígua.
  territorioId: string | null;

  status: StatusAssociacaoTerritorial;

  metodo: MetodoAssociacaoTerritorial;

  versaoAlgoritmo: string;

  dataAssociacao: Date;
}

/**
 * Dados utilizados para criar ou atualizar uma
 * classificação territorial.
 *
 * A data será atribuída pela camada de persistência.
 */
export type DadosAssociacaoTerritorial =
  | {
      ocorrenciaId: string;
      territorioId: string;
      status: 'IDENTIFICADO';
      metodo: MetodoAssociacaoTerritorial;
      versaoAlgoritmo: string;
    }
  | {
      ocorrenciaId: string;
      territorioId: null;
      status: 'SEM_CORRESPONDENCIA' | 'AMBIGUO';
      metodo: MetodoAssociacaoTerritorial;
      versaoAlgoritmo: string;
    };
