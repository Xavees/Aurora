
import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { UsuariosPersistenceModule } from '../usuarios/infrastructure/persistence/typeorm/usuarios-persistence.module.js';

import { TerritoriosPersistenceModule } from './infrastructure/persistence/typeorm/territorios-persistence.module.js';

import { ImportarTerritoriosUseCase } from './application/use-cases/importar-territorios.use-case.js';
import { BuscarTerritorioUseCase } from './application/use-cases/buscar-territorio.use-case.js';
import { ListarTerritoriosUseCase } from './application/use-cases/listar-territorios.use-case.js';

import { TerritoriosController } from './presentation/territorios.controller.js';

@Module({
  imports: [
    AuthModule,
    UsuariosPersistenceModule,
    TerritoriosPersistenceModule,
  ],

  controllers: [
    TerritoriosController,
  ],

  providers: [
    ImportarTerritoriosUseCase,
    BuscarTerritorioUseCase,
    ListarTerritoriosUseCase,
  ],

  exports: [
    ImportarTerritoriosUseCase,
  ],
})
export class TerritoriosModule {}
