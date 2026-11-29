
export interface RegistroPlanilhaCriminal {
  // Posição original na planilha, incluindo o cabeçalho.
  numeroLinha: number;

  // Valores preservados da planilha original.
  tipoCrime: string;
  descricao: string | null;
  bairroOriginal: string | null;

  // Coordenadas convertidas e validadas.
  latitude: number;
  longitude: number;
}

export interface ResultadoLeituraPlanilhaCriminal {
  anoReferencia: number;
  mesReferencia: number;

  totalRegistros: number;

  registros: RegistroPlanilhaCriminal[];
}
