
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import type {
  IndicadoresMunicipio,
} from '../../../../domain/entities/indicador-criminal.entity.js';

import type {
  IndicadorCriminalRepository,
} from '../../../../domain/repositories/indicador-criminal.repository.js';

interface MunicipioConsulta {
  id: string;
  codigoOficial: string;
  municipio: string;
}

interface TipoCrimeConsulta {
  tipoCrime: string;
  total: string | number;
}

interface MesConsulta {
  mes: string | number;
  total: string | number;
}

@Injectable()
export class TypeOrmIndicadorCriminalRepository
  implements IndicadorCriminalRepository
{
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async consultarPorMunicipio(
    codigoOficial: string,
    anoReferencia: number,
  ): Promise<IndicadoresMunicipio | null> {
    const municipio =
      await this.buscarMunicipio(codigoOficial);

    if (!municipio) {
      return null;
    }

    const [porTipoCrime, registrosMensais] =
      await Promise.all([
        this.consultarPorTipoCrime(
          municipio.id,
          anoReferencia,
        ),

        this.consultarPorMes(
          municipio.id,
          anoReferencia,
        ),
      ]);

    // Garante que todos os meses estejam presentes,
    // inclusive aqueles sem ocorrências registradas.
    const meses = new Map(
      registrosMensais.map((registro) => [
        registro.mes,
        registro.total,
      ]),
    );

    const porMes = Array.from(
      { length: 12 },
      (_, indice) => ({
        mes: indice + 1,
        total: meses.get(indice + 1) ?? 0,
      }),
    );

    // O total pode ser obtido pela soma dos meses,
    // evitando uma terceira consulta de agregação.
    const totalOcorrencias = porMes.reduce(
      (total, registro) => total + registro.total,
      0,
    );

    return {
      codigoOficial: municipio.codigoOficial,
      municipio: municipio.municipio,
      anoReferencia,
      totalOcorrencias,
      porTipoCrime,
      porMes,
    };
  }

  private async buscarMunicipio(
    codigoOficial: string,
  ): Promise<MunicipioConsulta | null> {
    const registros: MunicipioConsulta[] =
      await this.dataSource.query(
        `
        SELECT
          id_territorio AS id,
          codigo_oficial AS codigoOficial,
          nome AS municipio
        FROM territorio_poligono
        WHERE codigo_oficial = ?
          AND tipo_territorio = 'MUNICIPIO'
        LIMIT 1
        `,
        [codigoOficial],
      );

    return registros[0] ?? null;
  }

  // Centraliza os relacionamentos e filtros utilizados
  // pelas consultas estatísticas.
  private readonly consultaBase = `
    FROM ocorrencia_territorio ot

    INNER JOIN ocorrencia_criminal oc
      ON oc.id_ocorrencia = ot.id_ocorrencia

    INNER JOIN importacao_criminal ic
      ON ic.id_importacao = oc.id_importacao

    WHERE ot.id_territorio = ?
      AND ot.status_associacao = 'IDENTIFICADO'
      AND ic.ano_referencia = ?
      AND ic.status = 'CONCLUIDA'
  `;

  private async consultarPorTipoCrime(
    territorioId: string,
    anoReferencia: number,
  ) {
    const registros: TipoCrimeConsulta[] =
      await this.dataSource.query(
        `
        SELECT
          oc.tipo_crime AS tipoCrime,
          COUNT(*) AS total

        ${this.consultaBase}

        GROUP BY oc.tipo_crime
        ORDER BY total DESC, tipoCrime ASC
        `,
        [territorioId, anoReferencia],
      );

    return registros.map((registro) => ({
      tipoCrime: registro.tipoCrime,
      total: Number(registro.total),
    }));
  }

  private async consultarPorMes(
    territorioId: string,
    anoReferencia: number,
  ) {
    const registros: MesConsulta[] =
      await this.dataSource.query(
        `
        SELECT
          ic.mes_referencia AS mes,
          COUNT(*) AS total

        ${this.consultaBase}

        GROUP BY ic.mes_referencia
        ORDER BY ic.mes_referencia ASC
        `,
        [territorioId, anoReferencia],
      );

    return registros.map((registro) => ({
      mes: Number(registro.mes),
      total: Number(registro.total),
    }));
  }
}
