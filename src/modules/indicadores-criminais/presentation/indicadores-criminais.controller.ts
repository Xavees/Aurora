import { ConsultarConcentracaoDto } from './dto/consultar-concentracao.dto.js';
import { ConsultarConcentracaoUseCase } from '../application/use-cases/consultar-concentracao.use-case.js';

import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../auth/infrastructure/security/guards/jwt-auth.guard.js';

// Casos de uso.
import { ConsultarIndicadoresMunicipioUseCase } from '../application/use-cases/consultar-indicadores-municipio.use-case.js';

import { ConsultarIndicadoresCoordenadasUseCase } from '../application/use-cases/consultar-indicadores-coordenadas.use-case.js';

import { ListarOcorrenciasMapaUseCase } from '../application/use-cases/listar-ocorrencias-mapa.use-case.js';

import { BuscarDetalhesOcorrenciaUseCase } from '../application/use-cases/buscar-detalhes-ocorrencia.use-case.js';

// DTOs de entrada.
import { ConsultarIndicadoresMunicipioDto } from './dto/consultar-indicadores-municipio.dto.js';

import { ConsultarIndicadoresCoordenadasDto } from './dto/consultar-indicadores-coordenadas.dto.js';

import { ListarOcorrenciasMapaDto } from './dto/listar-ocorrencias-mapa.dto.js';

import { BuscarOcorrenciaParamsDto } from './dto/buscar-ocorrencia-params.dto.js';

// DTOs de resposta.
import { IndicadoresMunicipioResponseDto } from './dto/responses/indicadores-municipio-response.dto.js';

import {
  ResultadoOcorrenciasMapaResponseDto,
  DetalhesOcorrenciaMapaResponseDto,
} from './dto/responses/ocorrencia-mapa-response.dto.js';

@ApiTags('Indicadores Criminais')


@Controller('indicadores-criminais')

export class IndicadoresCriminaisController {
  constructor(
    private readonly concentracao: ConsultarConcentracaoUseCase,
    private readonly consultarMunicipio:
      ConsultarIndicadoresMunicipioUseCase,

    private readonly consultarCoordenadas:
      ConsultarIndicadoresCoordenadasUseCase,

    private readonly listarOcorrencias:
      ListarOcorrenciasMapaUseCase,

    private readonly buscarOcorrencia:
      BuscarDetalhesOcorrenciaUseCase,
  ) {}

  // Consulta os indicadores pelo código IBGE.
  @UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Token ausente ou inválido." })
@Get('municipios/:codigoOficial')
  @ApiOperation({
    summary: 'Consultar indicadores criminais por município',
    description:
      'Retorna o total de ocorrências e as distribuições por mês e tipo de crime.',
  })
  @ApiParam({
    name: 'codigoOficial',
    description: 'Código IBGE de sete dígitos.',
    example: '3534401',
  })
  @ApiOkResponse({
    type: IndicadoresMunicipioResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Código IBGE ou ano inválido.',
  })
  @ApiNotFoundResponse({
    description: 'Município ou indicadores indisponíveis.',
  })
  async buscarIndicadoresMunicipio(
    @Param('codigoOficial') codigoOficial: string,
    @Query() filtros: ConsultarIndicadoresMunicipioDto,
  ): Promise<IndicadoresMunicipioResponseDto> {
    return this.consultarMunicipio.executar(
      codigoOficial,
      filtros.ano,
    );
  }

  // Identifica o município pelas coordenadas.
  @UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: "Token ausente ou inválido." })
@Get('coordenadas')
  @ApiOperation({
    summary: 'Consultar indicadores por coordenadas',
    description:
      'Identifica o município correspondente à localização informada e retorna seus indicadores históricos.',
  })
  @ApiOkResponse({
    type: IndicadoresMunicipioResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Coordenadas ou ano inválido.',
  })
  @ApiNotFoundResponse({
    description: 'Município ou indicadores indisponíveis.',
  })
  @ApiConflictResponse({
    description: 'Identificação territorial ambígua.',
  })
  async buscarIndicadoresCoordenadas(
    @Query() filtros: ConsultarIndicadoresCoordenadasDto,
  ): Promise<IndicadoresMunicipioResponseDto> {
    return this.consultarCoordenadas.executar(
      filtros.latitude,
      filtros.longitude,
      filtros.ano,
    );
  }

  // Retorna os pontos da região visível do mapa.
  @Get('concentracao')
  @ApiOperation({ summary: 'Concentração histórica em grade: todos os registros da região, sem paginação' })
  consultarConcentracao(@Query() filtros: ConsultarConcentracaoDto) {
    return this.concentracao.executar({ latitudeMin: filtros.latitudeMin, latitudeMax: filtros.latitudeMax, longitudeMin: filtros.longitudeMin, longitudeMax: filtros.longitudeMax, anoReferencia: filtros.ano, mesReferencia: filtros.mes, tipoCrime: filtros.tipoCrime });
  }

  @Get('ocorrencias')
  @ApiOperation({
    summary: 'Listar ocorrências criminais no mapa',
    description:
      'Consulta ocorrências históricas dentro de uma região geográfica, com filtros e paginação por cursor.',
  })
  @ApiOkResponse({
    type: ResultadoOcorrenciasMapaResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Filtros ou limites geográficos inválidos.',
  })
  @ApiNotFoundResponse({
    description: 'Ano de referência indisponível.',
  })
  async listarOcorrenciasMapa(
    @Query() filtros: ListarOcorrenciasMapaDto,
  ): Promise<ResultadoOcorrenciasMapaResponseDto> {
    return this.listarOcorrencias.executar({
      latitudeMin: filtros.latitudeMin,
      latitudeMax: filtros.latitudeMax,
      longitudeMin: filtros.longitudeMin,
      longitudeMax: filtros.longitudeMax,
      anoReferencia: filtros.ano,
      limite: filtros.limite,

      // Encaminha apenas os filtros opcionais informados.
      ...(filtros.mes !== undefined
        ? { mesReferencia: filtros.mes }
        : {}),

      ...(filtros.tipoCrime !== undefined
        ? { tipoCrime: filtros.tipoCrime }
        : {}),

      ...(filtros.cursor !== undefined
        ? { cursor: filtros.cursor }
        : {}),
    });
  }

  // Retorna informações adicionais ao selecionar
  // uma ocorrência individual no mapa.
  @Get('ocorrencias/:id')
  @ApiOperation({
    summary: 'Consultar detalhes de uma ocorrência criminal',
  })
  @ApiParam({
    name: 'id',
    description: 'Identificador da ocorrência.',
    example: '25511',
    type: String,
  })
  @ApiOkResponse({
    type: DetalhesOcorrenciaMapaResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Identificador inválido.',
  })
  @ApiNotFoundResponse({
    description: 'Ocorrência não encontrada.',
  })
  async buscarDetalhesOcorrencia(
    @Param() parametros: BuscarOcorrenciaParamsDto,
  ): Promise<DetalhesOcorrenciaMapaResponseDto> {
    return this.buscarOcorrencia.executar(
      parametros.id,
    );
  }
}
