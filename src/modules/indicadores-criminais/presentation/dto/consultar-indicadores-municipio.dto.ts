import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ConsultarIndicadoresMunicipioDto {
  @ApiPropertyOptional({
    description: 'Ano de referência dos indicadores. Atualmente, somente 2022 está disponível.',
    example: 2022,
    default: 2022,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ano: number = 2022;
}