
import {
  Transform,
  Type,
} from 'class-transformer';

import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';

import { ConsultarIndicadoresMunicipioDto } from './consultar-indicadores-municipio.dto.js';

export class ListarOcorrenciasMapaDto
  extends ConsultarIndicadoresMunicipioDto
{
  @ApiProperty({
    description: 'Limite sul da região visível.',
    example: -23.60,
    minimum: -90,
    maximum: 90,
  })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitudeMin!: number;

  @ApiProperty({
    description: 'Limite norte da região visível.',
    example: -23.50,
    minimum: -90,
    maximum: 90,
  })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitudeMax!: number;

  @ApiProperty({
    description: 'Limite oeste da região visível.',
    example: -46.70,
    minimum: -180,
    maximum: 180,
  })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitudeMin!: number;

  @ApiProperty({
    description: 'Limite leste da região visível.',
    example: -46.60,
    minimum: -180,
    maximum: 180,
  })
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : value,
  )
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitudeMax!: number;

  @ApiPropertyOptional({
    description: 'Filtrar pelo mês de referência.',
    example: 1,
    minimum: 1,
    maximum: 12,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  mes?: number;

  @ApiPropertyOptional({
    description: 'Filtrar pelo tipo de crime registrado.',
    example: 'Roubo',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  tipoCrime?: string;

  @ApiPropertyOptional({
    description: 'Cursor retornado pela consulta anterior.',
    example: '15000',
    type: String,
  })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d{0,18}$/)
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Quantidade máxima de ocorrências por consulta.',
    example: 500,
    default: 500,
    minimum: 1,
    maximum: 2000,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2000)
  limite: number = 500;
}
