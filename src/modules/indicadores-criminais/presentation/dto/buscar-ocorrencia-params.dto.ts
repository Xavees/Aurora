import { IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BuscarOcorrenciaParamsDto {
  @ApiProperty({
    description: 'Identificador da ocorrência criminal.',
    example: '25511',
    type: String,
  })
  @IsString()
  @Matches(/^[1-9]\d{0,18}$/)
  id!: string;
}