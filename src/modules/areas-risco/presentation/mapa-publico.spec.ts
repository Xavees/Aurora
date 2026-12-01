import 'reflect-metadata';
import { describe, it, expect } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AreasRiscoController } from './areas-risco.controller.js';
import { IndicadoresCriminaisController } from '../../indicadores-criminais/presentation/indicadores-criminais.controller.js';
import { JwtAuthGuard } from '../../auth/infrastructure/security/guards/jwt-auth.guard.js';

describe('acesso público ao mapa', () => {
  it('permite as quatro consultas públicas sem guard JWT', () => {
    for (const controller of [AreasRiscoController, IndicadoresCriminaisController]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []).not.toContain(JwtAuthGuard);
    }
    for (const metodo of [AreasRiscoController.prototype.listar, AreasRiscoController.prototype.buscarPorId, IndicadoresCriminaisController.prototype.listarOcorrenciasMapa, IndicadoresCriminaisController.prototype.buscarDetalhesOcorrencia]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, metodo) ?? []).not.toContain(JwtAuthGuard);
    }
  });
  it('preserva autenticação nas mutações e nas demais consultas', () => {
    for (const metodo of [AreasRiscoController.prototype.criar, AreasRiscoController.prototype.atualizar, AreasRiscoController.prototype.excluir, IndicadoresCriminaisController.prototype.buscarIndicadoresMunicipio, IndicadoresCriminaisController.prototype.buscarIndicadoresCoordenadas]) {
      expect(metodo).toBeDefined();
      expect(Reflect.getMetadata(GUARDS_METADATA, metodo)).toContain(JwtAuthGuard);
    }
  });
});
