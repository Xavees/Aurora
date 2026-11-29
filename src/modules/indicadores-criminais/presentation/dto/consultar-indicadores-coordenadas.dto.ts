import { Transform } from 'class-transformer';
import { IsNumber, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

import { ConsultarIndicadoresMunicipioDto } from './consultar-indicadores-municipio.dto.js';

export class ConsultarIndicadoresCoordenadasDto
  extends ConsultarIndicadoresMunicipioDto
{
  @ApiProperty({
    description: 'Latitude da localização consultada.',
    example: -23.5505,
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
  latitude!: number;

  @ApiProperty({
    description: 'Longitude da localização consultada.',
    example: -46.6333,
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
  longitude!: number;
}