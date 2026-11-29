
import type {
  Territorio,
} from '../entities/territorio.entity.js';

import {
  calcularBoundingBox,
  pontoDentroBoundingBox,
} from './calcular-bounding-box.js';

import type {
  BoundingBox,
} from './calcular-bounding-box.js';

import {
  verificarPontoPoligono,
} from './verificar-ponto-poligono.js';

interface MunicipioPreparado {
  territorio: Territorio;
  boundingBox: BoundingBox;
}

export type ResultadoIdentificacaoMunicipio =
  | {
      status: 'IDENTIFICADO';
      municipio: Territorio;
    }
  | {
      status: 'SEM_CORRESPONDENCIA';
      municipio: null;
    }
  | {
      status: 'AMBIGUO';
      municipio: null;
      codigosCandidatos: string[];
    };

export class IdentificarMunicipioPorCoordenadasService {
  private readonly municipios: MunicipioPreparado[];

  constructor(territorios: Territorio[]) {
    // Preparamos os municípios apenas uma vez.
    // Não recalculamos os bounding boxes para
    // cada uma das ocorrências criminais.
    this.municipios = territorios
      .filter((territorio) => territorio.tipo === 'MUNICIPIO')
      .map((territorio) => ({
        territorio,
        boundingBox: calcularBoundingBox(
          territorio.geometria,
        ),
      }));
  }

  identificar(
    longitude: number,
    latitude: number,
  ): ResultadoIdentificacaoMunicipio {
    if (
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      longitude < -180 ||
      longitude > 180 ||
      latitude < -90 ||
      latitude > 90
    ) {
      throw new Error(
        'Coordenadas geográficas inválidas.',
      );
    }

    const identificados: Territorio[] = [];
    const fronteiras: Territorio[] = [];

    for (const municipio of this.municipios) {
      // Primeiro filtro: verificação rápida.
      if (
        !pontoDentroBoundingBox(
          longitude,
          latitude,
          municipio.boundingBox,
        )
      ) {
        continue;
      }

      // Segundo filtro: geometria completa.
      const resultado = verificarPontoPoligono(
        longitude,
        latitude,
        municipio.territorio.geometria,
      );

      if (resultado === 'DENTRO') {
        identificados.push(municipio.territorio);
      }

      if (resultado === 'FRONTEIRA') {
        fronteiras.push(municipio.territorio);
      }
    }

    // Um único interior, sem fronteiras conflitantes.
    if (
      identificados.length === 1 &&
      fronteiras.length === 0
    ) {
      return {
        status: 'IDENTIFICADO',
        municipio: identificados[0]!,
      };
    }

    // Nenhuma geometria corresponde ao ponto.
    if (
      identificados.length === 0 &&
      fronteiras.length === 0
    ) {
      return {
        status: 'SEM_CORRESPONDENCIA',
        municipio: null,
      };
    }

    // Fronteiras ou sobreposição de municípios:
    // não escolhemos arbitrariamente um candidato.
    const candidatos = [
      ...identificados,
      ...fronteiras,
    ];

    return {
      status: 'AMBIGUO',
      municipio: null,
      codigosCandidatos: [
        ...new Set(
          candidatos.map(
            (territorio) => territorio.codigoOficial,
          ),
        ),
      ].sort(),
    };
  }
}
