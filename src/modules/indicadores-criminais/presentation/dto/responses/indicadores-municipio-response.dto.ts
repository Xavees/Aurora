import { ApiProperty } from '@nestjs/swagger';

export class IndicadorPorTipoCrimeResponseDto {
  @ApiProperty({ example: 'Roubo' })
  tipoCrime!: string;

  @ApiProperty({ example: 120 })
  total!: number;
}

export class IndicadorMensalResponseDto {
  @ApiProperty({ example: 1 })
  mes!: number;

  @ApiProperty({ example: 250 })
  total!: number;
}

export class IndicadoresMunicipioResponseDto {
  @ApiProperty({ example: '3534401' })
  codigoOficial!: string;

  @ApiProperty({ example: 'Osasco' })
  municipio!: string;

  @ApiProperty({ example: 2022 })
  anoReferencia!: number;

  @ApiProperty({ example: 6278 })
  totalOcorrencias!: number;

  @ApiProperty({
    type: [IndicadorPorTipoCrimeResponseDto],
  })
  porTipoCrime!: IndicadorPorTipoCrimeResponseDto[];

  @ApiProperty({
    type: [IndicadorMensalResponseDto],
  })
  porMes!: IndicadorMensalResponseDto[];
}