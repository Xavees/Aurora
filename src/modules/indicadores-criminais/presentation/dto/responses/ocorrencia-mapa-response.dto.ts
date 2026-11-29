import { ApiProperty } from '@nestjs/swagger';

export class OcorrenciaMapaResponseDto {
  @ApiProperty({ example: '10042' })
  id!: string;

  @ApiProperty({ example: 'Roubo' })
  tipoCrime!: string;

  @ApiProperty({ example: -23.55 })
  latitude!: number;

  @ApiProperty({ example: -46.63 })
  longitude!: number;

  @ApiProperty({ example: 2022 })
  anoReferencia!: number;

  @ApiProperty({ example: 1 })
  mesReferencia!: number;
}

export class ResultadoOcorrenciasMapaResponseDto {
  @ApiProperty({
    type: [OcorrenciaMapaResponseDto],
  })
  registros!: OcorrenciaMapaResponseDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    example: '10542',
  })
  proximoCursor!: string | null;

  @ApiProperty({ example: true })
  possuiMais!: boolean;
}

export class DetalhesOcorrenciaMapaResponseDto
  extends OcorrenciaMapaResponseDto
{
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Centro',
  })
  bairro!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'São Paulo',
  })
  municipio!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '3550308',
  })
  codigoOficial!: string | null;

  @ApiProperty({
    example: 'Base criminal importada',
  })
  fonte!: string;
}