import { expect, it, vi } from 'vitest';
import { ConsultarConcentracaoUseCase } from './consultar-concentracao.use-case.js';
import { TypeOrmConcentracaoRepository } from '../../infrastructure/persistence/typeorm/repositories/typeorm-concentracao.repository.js';
import type { DataSource } from 'typeorm';
const filtro = { latitudeMin: -24, latitudeMax: -23, longitudeMin: -47, longitudeMax: -46, anoReferencia: 2022 };
it('agrega contagens sem LIMIT e mantém filtros parametrizados', async () => {
 const query = vi.fn().mockResolvedValue([{linha: 0, coluna: 0, quantidade: '1200'}, {linha: 31, coluna: 31, quantidade: '5'}]);
 const repository = new TypeOrmConcentracaoRepository({ query } as unknown as DataSource);
 const resultado = await repository.consultar({...filtro, mesReferencia: 2, tipoCrime: 'Roubo'});
 expect(resultado.total).toBe(1205);
 expect(resultado.maximo).toBe(1200);
 expect(resultado.celulas[1].latitudeMax).toBe(-23);
 expect(resultado.celulas[1].longitudeMax).toBe(-46);
 expect(query.mock.calls[0][0]).not.toMatch(/LIMIT|cursor/i);
 expect(query.mock.calls[0][0]).toContain('GROUP BY');
 expect(query.mock.calls[0][1].slice(-2)).toEqual([2, 'Roubo']);
});
it('rejeita região invertida e ano indisponível antes da consulta', () => {
 const consultar = vi.fn(); const useCase = new ConsultarConcentracaoUseCase({consultar});
 expect(() => useCase.executar({...filtro, latitudeMax: -25})).toThrow();
 expect(() => useCase.executar({...filtro, anoReferencia: 2026})).toThrow();
 expect(consultar).not.toHaveBeenCalled();
});
it('retorna contagem zero para região sem dados', async () => {
 const repository = new TypeOrmConcentracaoRepository({query: vi.fn().mockResolvedValue([])} as unknown as DataSource);
 expect(await repository.consultar(filtro)).toEqual({celulas: [], total: 0, maximo: 0, ano: 2022});
});
