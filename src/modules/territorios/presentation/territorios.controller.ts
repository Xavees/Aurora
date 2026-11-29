import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../auth/infrastructure/security/guards/jwt-auth.guard.js';

import { BuscarTerritorioUseCase } from '../application/use-cases/buscar-territorio.use-case.js';
import { ListarTerritoriosUseCase } from '../application/use-cases/listar-territorios.use-case.js';

import { ConsultarTerritoriosDto } from './dto/consultar-territorios.dto.js';

import type {
  ResultadoTerritoriosPaginados,
} from '../domain/repositories/territorio.repository.js';

import type {
  Territorio,
} from '../domain/entities/territorio.entity.js';

@ApiTags('Territórios')
@ApiBearerAuth()
@Controller('territorios')
@UseGuards(JwtAuthGuard)
export class TerritoriosController {
  constructor(
    private readonly buscarTerritorioUseCase: BuscarTerritorioUseCase,
    private readonly listarTerritoriosUseCase: ListarTerritoriosUseCase,
  ) {}

  // Lista municípios sem carregar as geometrias completas.
  @Get('municipios')
  @ApiOperation({
    summary: 'Listar municípios com paginação',
  })
  async listarMunicipios(
    @Query() filtros: ConsultarTerritoriosDto,
  ): Promise<ResultadoTerritoriosPaginados> {
    return this.listarTerritoriosUseCase.executar(
      filtros.pagina,
      filtros.limite,
    );
  }

  // Consulta um município e retorna sua geometria completa.
  @Get('municipios/:codigo')
  @ApiOperation({
    summary: 'Consultar município por código IBGE',
  })
  @ApiParam({
    name: 'codigo',
    description: 'Código IBGE de sete dígitos.',
    example: '3550308',
  })
  async buscarMunicipio(
    @Param('codigo') codigo: string,
  ): Promise<Territorio> {
    if (!/^\d{7}$/.test(codigo)) {
      throw new BadRequestException(
        'Informe um código IBGE válido de sete dígitos.',
      );
    }

    return this.buscarTerritorioUseCase.executar(
      codigo,
      'MUNICIPIO',
    );
  }
}
