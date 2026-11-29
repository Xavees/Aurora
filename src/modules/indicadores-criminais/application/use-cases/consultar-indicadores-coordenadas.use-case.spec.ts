import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConsultarIndicadoresCoordenadasUseCase } from './consultar-indicadores-coordenadas.use-case.js';
import { ConsultarIndicadoresMunicipioUseCase } from './consultar-indicadores-municipio.use-case.js';
import { IdentificarMunicipioPorCoordenadasService } from '../../../territorios/domain/services/identificar-municipio-por-coordenadas.service.js';
import type { Territorio } from '../../../territorios/domain/entities/territorio.entity.js';
import type { TerritorioRepository } from '../../../territorios/domain/repositories/territorio.repository.js';

function criarCenario() {
  // Polígono assimétrico: trocar latitude/longitude coloca o ponto fora dele.
  const municipio: Territorio = {
    id: '9007199254740993',
    codigoOficial: '3550308',
    nome: 'Município fictício',
    tipo: 'MUNICIPIO',
    fonte: 'Fixture',
    geometria: {
      type: 'Polygon',
      coordinates: [
        [
          [-47, -24],
          [-46, -24],
          [-46, -23],
          [-47, -23],
          [-47, -24],
        ],
      ],
    },
  };
  const territorios = {
    buscarPorCodigo: vi.fn(),
    salvar: vi.fn(),
    listarPaginado: vi.fn(),
    listar: vi
      .fn<TerritorioRepository['listar']>()
      .mockResolvedValue([municipio]),
  } satisfies TerritorioRepository;
  const resultado = {
    codigoOficial: '3550308',
    municipio: 'Município fictício',
    anoReferencia: 2022,
    totalOcorrencias: 0,
    porTipoCrime: [],
    porMes: [],
  };
  // Instância real para preservar a assinatura; a execução é substituída pelo mock.
  const consulta = new ConsultarIndicadoresMunicipioUseCase(
    { consultarPorMunicipio: vi.fn() },
    {
      buscarPorHash: vi.fn(),
      buscarPorId: vi.fn(),
      criar: vi.fn(),
      concluir: vi.fn(),
      registrarFalha: vi.fn(),
      buscarConcluidaPorPeriodoEFonte: vi.fn(),
      listarPorAno: vi.fn(),
    },
  );
  const executar = vi.spyOn(consulta, 'executar').mockResolvedValue(resultado);
  return {
    sut: new ConsultarIndicadoresCoordenadasUseCase(territorios, consulta),
    territorios,
    municipio,
    executar,
    resultado,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('ConsultarIndicadoresCoordenadasUseCase', () => {
  it('identifica município com geometria real e reutiliza a consulta por código', async () => {
    const c = criarCenario();
    expect(await c.sut.executar(-23.5, -46.5)).toBe(c.resultado);
    expect(c.territorios.listar).toHaveBeenCalledExactlyOnceWith();
    expect(c.executar).toHaveBeenCalledExactlyOnceWith('3550308', 2022);
  });

  it('envia longitude antes da latitude ao algoritmo geográfico', async () => {
    const c = criarCenario();
    const identificar = vi.spyOn(
      IdentificarMunicipioPorCoordenadasService.prototype,
      'identificar',
    );
    await c.sut.executar(-23.5, -46.5);
    expect(identificar).toHaveBeenCalledExactlyOnceWith(-46.5, -23.5);
  });

  it.each([
    [NaN, 0],
    [0, NaN],
    [Infinity, 0],
    [0, -Infinity],
    [-90.1, 0],
    [90.1, 0],
    [0, -180.1],
    [0, 180.1],
  ])(
    'rejeita coordenadas inválidas (%s, %s) antes de consultar territórios',
    async (latitude, longitude) => {
      const c = criarCenario();
      await expect(c.sut.executar(latitude, longitude)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(c.territorios.listar).not.toHaveBeenCalled();
      expect(c.executar).not.toHaveBeenCalled();
    },
  );

  it('retorna NotFoundException para ponto fora dos municípios', async () => {
    const c = criarCenario();
    await expect(c.sut.executar(0, 0)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(c.executar).not.toHaveBeenCalled();
  });

  it('retorna conflito quando o ponto pertence a dois municípios', async () => {
    const c = criarCenario();
    c.territorios.listar.mockResolvedValue([
      c.municipio,
      { ...c.municipio, id: '2', codigoOficial: '3509502' },
    ]);
    await expect(c.sut.executar(-23.5, -46.5)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(c.executar).not.toHaveBeenCalled();
  });

  it('encaminha o ano informado e propaga a validação do caso de uso por município', async () => {
    const c = criarCenario();
    const erro = new NotFoundException(
      'Indicadores indisponíveis para o ano solicitado.',
    );
    c.executar.mockRejectedValue(erro);
    await expect(c.sut.executar(-23.5, -46.5, 2023)).rejects.toBe(erro);
    expect(c.executar).toHaveBeenCalledExactlyOnceWith('3550308', 2023);
  });

  it('propaga falha na leitura dos territórios sem consultar indicadores', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de leitura');
    c.territorios.listar.mockRejectedValue(erro);
    await expect(c.sut.executar(-23.5, -46.5)).rejects.toBe(erro);
    expect(c.executar).not.toHaveBeenCalled();
  });
});
