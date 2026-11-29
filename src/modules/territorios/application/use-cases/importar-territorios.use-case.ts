
import { Inject, Injectable } from '@nestjs/common';



import type { ImportacaoTerritoriosRepository } from '../../domain/repositories/importacao-territorios.repository.js';

import { lerGeoJsonTerritorios } from '../parsers/ler-geojson-territorios.js';
import { IMPORTACAO_TERRITORIOS_REPOSITORY } from '../../infrastructure/persistence/typeorm/repositories/importacao-territorios.repository.token.js';

export interface ResultadoImportacaoTerritorios {
  totalValidado: number;
  totalProcessado: number;
  simulacao: boolean;
}

@Injectable()
export class ImportarTerritoriosUseCase {
  constructor(
    @Inject(IMPORTACAO_TERRITORIOS_REPOSITORY)
    private readonly repository: ImportacaoTerritoriosRepository,
  ) {}

  async executar(
    conteudo: unknown,
    confirmarImportacao = false,
  ): Promise<ResultadoImportacaoTerritorios> {
    // Valida todos os territórios antes de iniciar a gravação.
    const territorios = lerGeoJsonTerritorios(conteudo);

    // Por padrão, executa apenas uma simulação.
    if (!confirmarImportacao) {
      return {
        totalValidado: territorios.length,
        totalProcessado: 0,
        simulacao: true,
      };
    }

    // Grava todos os territórios em uma transação.
    const totalProcessado =
      await this.repository.salvarEmLote(territorios);

    return {
      totalValidado: territorios.length,
      totalProcessado,
      simulacao: false,
    };
  }
}
