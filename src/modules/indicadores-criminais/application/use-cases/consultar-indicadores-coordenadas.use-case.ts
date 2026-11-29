
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  IndicadoresMunicipio,
} from '../../domain/entities/indicador-criminal.entity.js';

import type {
  TerritorioRepository,
} from '../../../territorios/domain/repositories/territorio.repository.js';

import { TERRITORIO_REPOSITORY } from '../../../territorios/infrastructure/persistence/typeorm/repositories/territorio.repository.token.js';

import { IdentificarMunicipioPorCoordenadasService } from '../../../territorios/domain/services/identificar-municipio-por-coordenadas.service.js';

import { ConsultarIndicadoresMunicipioUseCase } from './consultar-indicadores-municipio.use-case.js';

@Injectable()
export class ConsultarIndicadoresCoordenadasUseCase {
  constructor(
    @Inject(TERRITORIO_REPOSITORY)
    private readonly territorios: TerritorioRepository,

    private readonly consultarMunicipio:
      ConsultarIndicadoresMunicipioUseCase,
  ) {}

  async executar(
    latitude: number,
    longitude: number,
    anoReferencia: number = 2022,
  ): Promise<IndicadoresMunicipio> {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new BadRequestException(
        'Coordenadas geográficas inválidas.',
      );
    }

    const territorios =
      await this.territorios.listar();

    const identificador =
      new IdentificarMunicipioPorCoordenadasService(
        territorios,
      );

    // O algoritmo recebe longitude primeiro,
    // seguindo a convenção utilizada pelo GeoJSON.
    const identificacao = identificador.identificar(
      longitude,
      latitude,
    );

    if (
      identificacao.status === 'SEM_CORRESPONDENCIA'
    ) {
      throw new NotFoundException(
        'Nenhum município identificado para essas coordenadas.',
      );
    }

    if (identificacao.status === 'AMBIGUO') {
      throw new ConflictException(
        'Não foi possível identificar um único município para essas coordenadas.',
      );
    }

    // Reutiliza o caso de uso existente para evitar
    // duplicação das regras de consulta dos indicadores.
    return this.consultarMunicipio.executar(
      identificacao.municipio.codigoOficial,
      anoReferencia,
    );
  }
}
