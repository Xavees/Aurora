
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

// Tokens dos repositórios.
import { IMPORTACAO_CRIMINAL_REPOSITORY } from '../../../domain/repositories/importacao-criminal.repository.token.js';
import { OCORRENCIA_CRIMINAL_REPOSITORY } from '../../../domain/repositories/ocorrencia-criminal.repository.token.js';
import { ASSOCIACAO_TERRITORIAL_REPOSITORY } from '../../../domain/repositories/associacao-territorial.repository.token.js';
import { INDICADOR_CRIMINAL_REPOSITORY } from '../../../domain/repositories/indicador-criminal.repository.token.js';

// Entidades TypeORM.
import { ImportacaoCriminalOrmEntity } from './entities/importacao-criminal.orm-entity.js';
import { OcorrenciaCriminalOrmEntity } from './entities/ocorrencia-criminal.orm-entity.js';
import { AssociacaoTerritorialOrmEntity } from './entities/associacao-territorial.orm-entity.js';

// Implementações dos repositórios.
import { TypeOrmImportacaoCriminalRepository } from './repositories/typeorm-importacao-criminal.repository.js';
import { TypeOrmOcorrenciaCriminalRepository } from './repositories/typeorm-ocorrencia-criminal.repository.js';
import { TypeOrmAssociacaoTerritorialRepository } from './repositories/typeorm-associacao-territorial.repository.js';
import { TypeOrmIndicadorCriminalRepository } from './repositories/typeorm-indicador-criminal.repository.js';
import { OCORRENCIA_MAPA_REPOSITORY } from '../../../domain/repositories/ocorrencia-mapa.repository.token.js';
import { TypeOrmOcorrenciaMapaRepository } from './repositories/typeorm-ocorrencia-mapa.repository.js';


@Module({
  imports: [
    TypeOrmModule.forFeature([
      ImportacaoCriminalOrmEntity,
      OcorrenciaCriminalOrmEntity,
      AssociacaoTerritorialOrmEntity,
    ]),
  ],

  providers: [
    {
      provide: IMPORTACAO_CRIMINAL_REPOSITORY,
      useClass: TypeOrmImportacaoCriminalRepository,
    },
    {
      provide: OCORRENCIA_CRIMINAL_REPOSITORY,
      useClass: TypeOrmOcorrenciaCriminalRepository,
    },
    {
      provide: ASSOCIACAO_TERRITORIAL_REPOSITORY,
      useClass: TypeOrmAssociacaoTerritorialRepository,
    },
    {
      provide: INDICADOR_CRIMINAL_REPOSITORY,
      useClass: TypeOrmIndicadorCriminalRepository,

    },
    {
      provide: OCORRENCIA_MAPA_REPOSITORY,
      useClass:TypeOrmOcorrenciaMapaRepository,

    },
    
  ],

  exports: [
    IMPORTACAO_CRIMINAL_REPOSITORY,
    OCORRENCIA_CRIMINAL_REPOSITORY,
    ASSOCIACAO_TERRITORIAL_REPOSITORY,
    INDICADOR_CRIMINAL_REPOSITORY,
    OCORRENCIA_MAPA_REPOSITORY,

  ],
})
export class IndicadoresCriminaisPersistenceModule {}
