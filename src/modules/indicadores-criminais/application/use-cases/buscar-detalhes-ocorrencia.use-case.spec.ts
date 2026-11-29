import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BuscarDetalhesOcorrenciaUseCase } from './buscar-detalhes-ocorrencia.use-case.js';
import type { OcorrenciaMapaRepository } from '../../domain/repositories/ocorrencia-mapa.repository.js';

function criarCenario(id = '9007199254740993') {
  const ocorrencia = {
    id,
    tipoCrime: 'Furto',
    latitude: -23.5,
    longitude: -46.5,
    anoReferencia: 2022,
    mesReferencia: 1,
    bairro: 'Centro',
    municipio: 'São Paulo',
    codigoOficial: '3550308',
    fonte: 'Fixture',
  };
  const repository = {
    listar: vi.fn(),
    buscarPorId: vi
      .fn<OcorrenciaMapaRepository['buscarPorId']>()
      .mockResolvedValue(ocorrencia),
  } satisfies OcorrenciaMapaRepository;
  return {
    ocorrencia,
    repository,
    sut: new BuscarDetalhesOcorrenciaUseCase(repository),
  };
}

describe('BuscarDetalhesOcorrenciaUseCase', () => {
  it.each(['1', '9007199254740993', '9223372036854775807'])(
    'retorna ocorrência e preserva o ID %s como string',
    async (id) => {
      const c = criarCenario(id);
      const resultado = await c.sut.executar(id);
      expect(resultado).toBe(c.ocorrencia);
      expect(resultado.id).toBe(id);
      expect(typeof resultado.id).toBe('string');
      expect(c.repository.buscarPorId).toHaveBeenCalledExactlyOnceWith(id);
    },
  );

  it('retorna NotFoundException quando não encontra a ocorrência', async () => {
    const c = criarCenario();
    c.repository.buscarPorId.mockResolvedValue(null);
    await expect(c.sut.executar('1')).rejects.toThrow(
      new NotFoundException('Ocorrência criminal não encontrada.'),
    );
  });

  it.each([
    '',
    '0',
    '-1',
    '01',
    '1.5',
    'abc',
    ' 1',
    '1e3',
    '9223372036854775808',
    '10000000000000000000',
  ])('rejeita identificador inválido %j sem consultar', async (id) => {
    const c = criarCenario();
    await expect(c.sut.executar(id)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(c.repository.buscarPorId).not.toHaveBeenCalled();
  });

  it('propaga falhas de leitura', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de consulta');
    c.repository.buscarPorId.mockRejectedValue(erro);
    await expect(c.sut.executar('1')).rejects.toBe(erro);
  });
});
