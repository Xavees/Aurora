
import { describe, expect, it } from 'vitest';

import { IdentificarMunicipioPorCoordenadasService } from './identificar-municipio-por-coordenadas.service.js';

import type {
  Territorio,
  GeometriaTerritorio,
} from '../entities/territorio.entity.js';

// Cria geometrias quadradas para nossos cenários controlados.
function criarQuadrado(
  longitudeMinima: number,
  latitudeMinima: number,
  longitudeMaxima: number,
  latitudeMaxima: number,
): GeometriaTerritorio {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [longitudeMinima, latitudeMinima],
        [longitudeMaxima, latitudeMinima],
        [longitudeMaxima, latitudeMaxima],
        [longitudeMinima, latitudeMaxima],
        [longitudeMinima, latitudeMinima],
      ],
    ],
  };
}

// Criamos municípios fictícios sem depender do banco.
// Partial permite definir apenas as propriedades
// necessárias aos testes deste serviço.
function criarMunicipio(
  codigo: string,
  geometria: GeometriaTerritorio,
): Territorio {
  return {
    codigoOficial: codigo,
    tipo: 'MUNICIPIO',
    geometria,
  } as Territorio;
}

describe('IdentificarMunicipioPorCoordenadasService', () => {
  const municipioA = criarMunicipio(
    '1000001',
    criarQuadrado(0, 0, 10, 10),
  );

  const municipioB = criarMunicipio(
    '1000002',
    criarQuadrado(10, 0, 20, 10),
  );

  const municipioDistante = criarMunicipio(
    '1000003',
    criarQuadrado(30, 30, 40, 40),
  );

  it('identifica corretamente o primeiro município', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioB,
    ]);

    const resultado = service.identificar(5, 5);

    expect(resultado.status).toBe('IDENTIFICADO');

    if (resultado.status === 'IDENTIFICADO') {
      expect(resultado.municipio.codigoOficial).toBe('1000001');
    }
  });

  it('identifica corretamente o segundo município', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioB,
    ]);

    const resultado = service.identificar(15, 5);

    expect(resultado.status).toBe('IDENTIFICADO');

    if (resultado.status === 'IDENTIFICADO') {
      expect(resultado.municipio.codigoOficial).toBe('1000002');
    }
  });

  it('retorna sem correspondência quando está fora de todos', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioB,
    ]);

    expect(service.identificar(25, 5)).toEqual({
      status: 'SEM_CORRESPONDENCIA',
      municipio: null,
    });
  });

  it('identifica ambiguidade em fronteira compartilhada', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioB,
    ]);

    expect(service.identificar(10, 5)).toEqual({
      status: 'AMBIGUO',
      municipio: null,
      codigosCandidatos: ['1000001', '1000002'],
    });
  });

  it('identifica ambiguidade na borda de um único município', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
    ]);

    const resultado = service.identificar(0, 5);

    expect(resultado.status).toBe('AMBIGUO');
  });

  it('detecta municípios com polígonos sobrepostos', () => {
    const municipioSobreposto = criarMunicipio(
      '1000004',
      criarQuadrado(5, 5, 15, 15),
    );

    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioSobreposto,
    ]);

    expect(service.identificar(7, 7)).toEqual({
      status: 'AMBIGUO',
      municipio: null,
      codigosCandidatos: ['1000001', '1000004'],
    });
  });

  it('identifica municípios espacialmente separados', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
      municipioDistante,
    ]);

    const resultado = service.identificar(35, 35);

    expect(resultado.status).toBe('IDENTIFICADO');

    if (resultado.status === 'IDENTIFICADO') {
      expect(resultado.municipio.codigoOficial).toBe('1000003');
    }
  });

  it('retorna sem correspondência quando não existem municípios', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([]);

    expect(service.identificar(5, 5).status)
      .toBe('SEM_CORRESPONDENCIA');
  });

  it('ignora territórios que não são municípios', () => {
    const bairro = {
      ...municipioA,
      tipo: 'BAIRRO',
    } as unknown as Territorio;

    const service = new IdentificarMunicipioPorCoordenadasService([
      bairro,
    ]);

    expect(service.identificar(5, 5).status)
      .toBe('SEM_CORRESPONDENCIA');
  });

  it('rejeita coordenadas inválidas', () => {
    const service = new IdentificarMunicipioPorCoordenadasService([
      municipioA,
    ]);

    expect(() => service.identificar(-200, 5))
      .toThrow('Coordenadas geográficas inválidas.');

    expect(() => service.identificar(5, 95))
      .toThrow('Coordenadas geográficas inválidas.');
  });

  it('não modifica a lista original de municípios', () => {
    const municipios = [municipioA, municipioB];

    const service = new IdentificarMunicipioPorCoordenadasService(
      municipios,
    );

    service.identificar(5, 5);

    expect(municipios).toEqual([municipioA, municipioB]);
    expect(municipios).toHaveLength(2);
  });
});
