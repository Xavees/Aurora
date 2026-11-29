import { Inject, Injectable } from '@nestjs/common';
import type {
 TerritorioRepository, ResultadoTerritoriosPaginados,
} from '../../domain/repositories/territorio.repository.js';
import { TERRITORIO_REPOSITORY } from '../../infrastructure/persistence/typeorm/repositories/territorio.repository.token.js';

@Injectable()
export class ListarTerritoriosUseCase {
  constructor(
    @Inject(TERRITORIO_REPOSITORY)
    private readonly repository: TerritorioRepository,
  ) {}

  async executar(
    pagina = 1,
    limite = 20,
  ): Promise<ResultadoTerritoriosPaginados> {
    return this.repository.listarPaginado(
      pagina,
      limite,
    );
  }
}
