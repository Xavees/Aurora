import type { AssociacaoTerritorial } from '../../../../domain/entities/associacao-territorial.entity.js';

import type { AssociacaoTerritorialOrmEntity } from '../entities/associacao-territorial.orm-entity.js';

export class AssociacaoTerritorialMapper {
  static paraDominio(
    entidade: AssociacaoTerritorialOrmEntity,
  ): AssociacaoTerritorial {
    return {
      ocorrenciaId: String(entidade.ocorrenciaId),
      territorioId:
        entidade.territorioId === null
          ? null
          : String(entidade.territorioId),
      status: entidade.status,
      metodo: entidade.metodo,
      versaoAlgoritmo: entidade.versaoAlgoritmo,
      dataAssociacao: entidade.dataAssociacao,
    };
  }
}