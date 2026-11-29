
import {
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';



import type { TerritorioRepository } from '../../domain/repositories/territorio.repository.js';

import type {
  Territorio,
  TipoTerritorio,
} from '../../domain/entities/territorio.entity.js';
import { TERRITORIO_REPOSITORY } from '../../infrastructure/persistence/typeorm/repositories/territorio.repository.token.js';

@Injectable()
export class BuscarTerritorioUseCase {
  constructor(
    @Inject(TERRITORIO_REPOSITORY)
    private readonly repository: TerritorioRepository,
  ) {}

  async executar(
    codigoOficial: string,
    tipo: TipoTerritorio = 'MUNICIPIO',
  ): Promise<Territorio> {
    const territorio = await this.repository.buscarPorCodigo(
      tipo,
      codigoOficial,
    );

    if (!territorio) {
      throw new NotFoundException(
        'Território não encontrado.',
      );
    }

    return territorio;
  }
}
