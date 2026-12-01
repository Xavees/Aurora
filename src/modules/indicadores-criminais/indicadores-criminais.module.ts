import { CONCENTRACAO_REPOSITORY } from './domain/repositories/concentracao.repository.js';
import { ConsultarConcentracaoUseCase } from './application/use-cases/consultar-concentracao.use-case.js';
import { TypeOrmConcentracaoRepository } from './infrastructure/persistence/typeorm/repositories/typeorm-concentracao.repository.js';

import { Module } from '@nestjs/common';

import { IndicadoresCriminaisPersistenceModule } from './infrastructure/persistence/typeorm/indicadores-criminais-persistence.module.js';

import { TerritoriosPersistenceModule } from '../territorios/infrastructure/persistence/typeorm/territorios-persistence.module.js';

// Casos de uso.
import { ImportarCrimesUseCase } from './application/use-cases/importar-crimes.use-case.js';

import { AssociarOcorrenciasATerritoriosUseCase } from './application/use-cases/associar-ocorrencias-a-territorios.use-case.js';

import { ConsultarIndicadoresMunicipioUseCase } from './application/use-cases/consultar-indicadores-municipio.use-case.js';

import { ConsultarIndicadoresCoordenadasUseCase } from './application/use-cases/consultar-indicadores-coordenadas.use-case.js';

// Serviços de persistência.
import { TransacaoImportacaoCriminalService } from './infrastructure/persistence/typeorm/services/transacao-importacao-criminal.service.js';

import { PersistenciaImportacaoCriminalService } from './infrastructure/persistence/typeorm/services/persistencia-importacao-criminal.service.js';

import { PersistenciaOcorrenciasCriminaisService } from './infrastructure/persistence/typeorm/services/persistencia-ocorrencias-criminais.service.js';
import { BuscarDetalhesOcorrenciaUseCase } from './application/use-cases/buscar-detalhes-ocorrencia.use-case.js';
import { ListarOcorrenciasMapaUseCase } from './application/use-cases/listar-ocorrencias-mapa.use-case.js';
import { AuthModule } from '../auth/auth.module.js';
import { UsuariosPersistenceModule } from '../usuarios/infrastructure/persistence/typeorm/usuarios-persistence.module.js';
import { IndicadoresCriminaisController } from './presentation/indicadores-criminais.controller.js';

@Module({
  imports: [
    IndicadoresCriminaisPersistenceModule,
    TerritoriosPersistenceModule,
    AuthModule,
    UsuariosPersistenceModule,

  ],

  controllers: [
    IndicadoresCriminaisController
  ],



  providers: [
    ConsultarConcentracaoUseCase, { provide: CONCENTRACAO_REPOSITORY, useClass: TypeOrmConcentracaoRepository },
    ImportarCrimesUseCase,
    AssociarOcorrenciasATerritoriosUseCase,
    ConsultarIndicadoresMunicipioUseCase,
    ConsultarIndicadoresCoordenadasUseCase,
    TransacaoImportacaoCriminalService,
    PersistenciaImportacaoCriminalService,
    PersistenciaOcorrenciasCriminaisService,
    BuscarDetalhesOcorrenciaUseCase,
    ListarOcorrenciasMapaUseCase,
  ],

  exports: [
    ImportarCrimesUseCase,
    AssociarOcorrenciasATerritoriosUseCase,
    ConsultarIndicadoresMunicipioUseCase,
    ConsultarIndicadoresCoordenadasUseCase,
    BuscarDetalhesOcorrenciaUseCase,
    ListarOcorrenciasMapaUseCase,

  ],
})
export class IndicadoresCriminaisModule {}
