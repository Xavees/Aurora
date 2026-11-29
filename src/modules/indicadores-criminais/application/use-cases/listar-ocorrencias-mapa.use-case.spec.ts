import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ListarOcorrenciasMapaUseCase } from './listar-ocorrencias-mapa.use-case.js';
import type {
  FiltrosOcorrenciasMapa,
  ResultadoOcorrenciasMapa,
} from '../../domain/entities/ocorrencia-mapa.entity.js';
import type { OcorrenciaMapaRepository } from '../../domain/repositories/ocorrencia-mapa.repository.js';

function criarCenario() {
  const filtros: FiltrosOcorrenciasMapa = {
    latitudeMin: -24,
    latitudeMax: -23,
    longitudeMin: -47,
    longitudeMax: -46,
    anoReferencia: 2022,
    limite: 100,
  };
  const resultado: ResultadoOcorrenciasMapa = {
    registros: [
      {
        id: '9007199254740993',
        tipoCrime: 'Furto',
        latitude: -23.5,
        longitude: -46.5,
        anoReferencia: 2022,
        mesReferencia: 1,
      },
    ],
    possuiMais: true,
    proximoCursor: '9007199254740993',
  };
  const repository = {
    listar: vi
      .fn<OcorrenciaMapaRepository['listar']>()
      .mockResolvedValue(resultado),
    buscarPorId: vi.fn(),
  } satisfies OcorrenciaMapaRepository;
  return {
    filtros,
    resultado,
    repository,
    sut: new ListarOcorrenciasMapaUseCase(repository),
  };
}

describe('ListarOcorrenciasMapaUseCase', () => {
  it('retorna a consulta e encaminha bounding box, filtros e cursor sem perder precisão', async () => {
    const c = criarCenario();
    const filtros = {
      ...c.filtros,
      mesReferencia: 12,
      tipoCrime: 'Furto',
      cursor: '9007199254740993',
    };
    expect(await c.sut.executar(filtros)).toBe(c.resultado);
    expect(c.repository.listar).toHaveBeenCalledExactlyOnceWith(filtros);
  });

  it.each([1, 2000])(
    'aceita limites geográficos extremos e limite de registros %s',
    async (limite) => {
      const c = criarCenario();
      const filtros = {
        ...c.filtros,
        latitudeMin: -90,
        latitudeMax: 90,
        longitudeMin: -180,
        longitudeMax: 180,
        limite,
      };
      expect(await c.sut.executar(filtros)).toBe(c.resultado);
      expect(c.repository.listar).toHaveBeenCalledExactlyOnceWith(filtros);
    },
  );

  it.each([
    { latitudeMin: -90.1 },
    { latitudeMax: 90.1 },
    { longitudeMin: -180.1 },
    { longitudeMax: 180.1 },
    { latitudeMin: NaN },
    { latitudeMax: Infinity },
    { longitudeMin: -Infinity },
    { longitudeMax: NaN },
    { latitudeMin: -23 },
    { latitudeMin: -22 },
    { longitudeMin: -46 },
    { longitudeMin: -45 },
  ])('rejeita bounding box inválida: %j', async (alteracao) => {
    const c = criarCenario();
    await expect(
      c.sut.executar({ ...c.filtros, ...alteracao }),
    ).rejects.toThrow(
      new BadRequestException('Limites geográficos inválidos.'),
    );
    expect(c.repository.listar).not.toHaveBeenCalled();
  });

  it.each([0, -1, 2022.5, NaN, Infinity])(
    'rejeita ano inválido %s',
    async (anoReferencia) => {
      const c = criarCenario();
      await expect(
        c.sut.executar({ ...c.filtros, anoReferencia }),
      ).rejects.toThrow(new BadRequestException('Ano de referência inválido.'));
      expect(c.repository.listar).not.toHaveBeenCalled();
    },
  );

  it('rejeita ano válido mas indisponível', async () => {
    const c = criarCenario();
    await expect(
      c.sut.executar({ ...c.filtros, anoReferencia: 2023 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(c.repository.listar).not.toHaveBeenCalled();
  });

  it.each([0, -1, 13, 1.5, NaN, Infinity])(
    'rejeita mês inválido %s',
    async (mesReferencia) => {
      const c = criarCenario();
      await expect(
        c.sut.executar({ ...c.filtros, mesReferencia }),
      ).rejects.toThrow(new BadRequestException('Mês de referência inválido.'));
      expect(c.repository.listar).not.toHaveBeenCalled();
    },
  );

  it.each([0, -1, 2001, 1.5, NaN, Infinity])(
    'rejeita limite inválido %s',
    async (limite) => {
      const c = criarCenario();
      await expect(
        c.sut.executar({ ...c.filtros, limite }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(c.repository.listar).not.toHaveBeenCalled();
    },
  );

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
  ])('rejeita cursor inválido %j', async (cursor) => {
    const c = criarCenario();
    await expect(c.sut.executar({ ...c.filtros, cursor })).rejects.toThrow(
      new BadRequestException('Cursor de paginação inválido.'),
    );
    expect(c.repository.listar).not.toHaveBeenCalled();
  });

  it('aceita o maior BIGINT SIGNED como string', async () => {
    const c = criarCenario();
    const filtros = {
      ...c.filtros,
      cursor: '9223372036854775807',
      mesReferencia: 1,
    };
    await c.sut.executar(filtros);
    expect(c.repository.listar).toHaveBeenCalledExactlyOnceWith(filtros);
  });

  it.each(['', '   ', 'x'.repeat(256)])(
    'rejeita tipo de crime inválido (caso %#)',
    async (tipoCrime) => {
      const c = criarCenario();
      await expect(c.sut.executar({ ...c.filtros, tipoCrime })).rejects.toThrow(
        new BadRequestException('Tipo de crime inválido.'),
      );
      expect(c.repository.listar).not.toHaveBeenCalled();
    },
  );

  it('aceita filtro de crime com 255 caracteres', async () => {
    const c = criarCenario();
    const filtros = { ...c.filtros, tipoCrime: 'x'.repeat(255) };
    await c.sut.executar(filtros);
    expect(c.repository.listar).toHaveBeenCalledExactlyOnceWith(filtros);
  });

  it('propaga falhas do repositório sem simular resultado vazio', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de consulta');
    c.repository.listar.mockRejectedValue(erro);
    await expect(c.sut.executar(c.filtros)).rejects.toBe(erro);
  });
});
