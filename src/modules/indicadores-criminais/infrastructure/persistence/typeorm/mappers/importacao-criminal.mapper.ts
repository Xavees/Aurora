
import type { ImportacaoCriminal } from '../../../../domain/entities/importacao-criminal.entity.js';

import type { ImportacaoCriminalOrmEntity } from '../entities/importacao-criminal.orm-entity.js';

export class ImportacaoCriminalMapper {
  static paraDominio(
    entidade: ImportacaoCriminalOrmEntity,
  ): ImportacaoCriminal {
    return {
      id: String(entidade.id),
      nomeArquivo: entidade.nomeArquivo,
      hashArquivo: entidade.hashArquivo,
      anoReferencia: entidade.anoReferencia,
      mesReferencia: entidade.mesReferencia,
      fonte: entidade.fonte,
      status: entidade.status,
      totalRegistros: entidade.totalRegistros,
      registrosProcessados: entidade.registrosProcessados,
      criadoEm: entidade.criadoEm,
      concluidoEm: entidade.concluidoEm,
    };
  }
}
