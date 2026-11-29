export interface IndicadorPorTipoCrime {
  tipoCrime: string;
  total: number;
}

export interface IndicadorMensal {
  mes: number;
  total: number;
}

export interface IndicadoresMunicipio {
  codigoOficial: string;
  municipio: string;
  anoReferencia: number;
  totalOcorrencias: number;
  porTipoCrime: IndicadorPorTipoCrime[];
  porMes: IndicadorMensal[];
}