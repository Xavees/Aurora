
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';




import { TerritorioOrmEntity } from './entities/territorio.orm-entity.js';
import { TypeOrmTerritorioRepository } from './repositories/typeorm-territorio.repository.js';
import { TypeOrmImportacaoTerritoriosRepository } from './repositories/typeorm-importacao-territorios.repository.js';
import { IMPORTACAO_TERRITORIOS_REPOSITORY } from './repositories/importacao-territorios.repository.token.js';
import { TERRITORIO_REPOSITORY } from './repositories/territorio.repository.token.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([TerritorioOrmEntity]),
  ],

  providers: [
    {
      provide: TERRITORIO_REPOSITORY,
      useClass: TypeOrmTerritorioRepository,
    },
    {
      provide: IMPORTACAO_TERRITORIOS_REPOSITORY,
      useClass: TypeOrmImportacaoTerritoriosRepository,
    },
  ],

  exports: [
    TERRITORIO_REPOSITORY,
    IMPORTACAO_TERRITORIOS_REPOSITORY,
  ],
})
export class TerritoriosPersistenceModule {}
