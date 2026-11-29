
export interface OcorrenciaCriminal {
  id: string;

  // Referência à importação que originou o registro.
  idImportacao: string;

  // Posição original da linha na planilha.
  numeroLinha: number;

  // Informações originais da ocorrência.
  tipoCrime: string;
  descricao: string | null;
  bairroOriginal: string | null;

  // Coordenadas geográficas.
  latitude: number;
  longitude: number;
}

export interface DadosCriacaoOcorrenciaCriminal {
  idImportacao: string;
  numeroLinha: number;

  tipoCrime: string;
  descricao: string | null;
  bairroOriginal: string | null;

  latitude: number;
  longitude: number;
}
