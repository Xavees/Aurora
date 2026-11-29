
export type StatusImportacaoCriminal =
  | 'EM_ANDAMENTO'
  | 'CONCLUIDA'
  | 'FALHOU';

export interface ImportacaoCriminal {
  id: string;

  // Identificação do arquivo original.
  nomeArquivo: string;
  hashArquivo: string;

  // Período ao qual os registros pertencem.
  anoReferencia: number;
  mesReferencia: number;

  // Origem dos dados importados.
  fonte: string;

  // Controle do processamento.
  status: StatusImportacaoCriminal;
  totalRegistros: number;
  registrosProcessados: number;

  // Auditoria.
  criadoEm: Date;
  concluidoEm: Date | null;
}

export interface DadosCriacaoImportacaoCriminal {
  nomeArquivo: string;
  hashArquivo: string;
  anoReferencia: number;
  mesReferencia: number;
  fonte: string;
  totalRegistros: number;
}
