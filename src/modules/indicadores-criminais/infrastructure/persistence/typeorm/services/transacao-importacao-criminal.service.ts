
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

@Injectable()
export class TransacaoImportacaoCriminalService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async executar<T>(
    operacao: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(
      async (manager) => {
        return operacao(manager);
      },
    );
  }
}
