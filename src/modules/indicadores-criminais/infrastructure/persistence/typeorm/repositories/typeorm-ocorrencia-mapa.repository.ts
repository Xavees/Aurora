
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import type {
  OcorrenciaMapa,
  DetalhesOcorrenciaMapa,
  FiltrosOcorrenciasMapa,
  ResultadoOcorrenciasMapa,
} from '../../../../domain/entities/ocorrencia-mapa.entity.js';

import type {
  OcorrenciaMapaRepository,
} from '../../../../domain/repositories/ocorrencia-mapa.repository.js';

interface OcorrenciaConsulta {
  id: string;
  tipoCrime: string;
  latitude: string | number;
  longitude: string | number;
  anoReferencia: string | number;
  mesReferencia: string | number;
}

interface DetalhesOcorrenciaConsulta
  extends OcorrenciaConsulta {
  bairro: string | null;
  municipio: string | null;
  codigoOficial: string | null;
  fonte: string;
}

@Injectable()
export class TypeOrmOcorrenciaMapaRepository
  implements OcorrenciaMapaRepository
{
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async listar(
    filtros: FiltrosOcorrenciasMapa,
  ): Promise<ResultadoOcorrenciasMapa> {
    const condicoes = [
      'oc.latitude BETWEEN ? AND ?',
      'oc.longitude BETWEEN ? AND ?',
      'ic.ano_referencia = ?',
      "ic.status = 'CONCLUIDA'",
    ];

    const parametros: Array<string | number> = [
      filtros.latitudeMin,
      filtros.latitudeMax,
      filtros.longitudeMin,
      filtros.longitudeMax,
      filtros.anoReferencia,
    ];

    // Adiciona somente os filtros opcionais informados.
    if (filtros.mesReferencia !== undefined) {
      condicoes.push('ic.mes_referencia = ?');
      parametros.push(filtros.mesReferencia);
    }

    if (filtros.tipoCrime !== undefined) {
      condicoes.push('oc.tipo_crime = ?');
      parametros.push(filtros.tipoCrime);
    }

    // Paginação por cursor, evitando o custo
    // crescente da paginação com OFFSET.
    if (filtros.cursor !== undefined) {
      condicoes.push('oc.id_ocorrencia > ?');
      parametros.push(filtros.cursor);
    }

    // Busca um registro adicional para descobrir
    // se ainda existem ocorrências disponíveis.
    parametros.push(filtros.limite + 1);

    const registros: OcorrenciaConsulta[] =
      await this.dataSource.query(
        `
        SELECT
          oc.id_ocorrencia AS id,
          oc.tipo_crime AS tipoCrime,
          oc.latitude AS latitude,
          oc.longitude AS longitude,
          ic.ano_referencia AS anoReferencia,
          ic.mes_referencia AS mesReferencia

        FROM ocorrencia_criminal oc

        INNER JOIN importacao_criminal ic
          ON ic.id_importacao = oc.id_importacao

        WHERE ${condicoes.join(' AND ')}

        ORDER BY oc.id_ocorrencia ASC

        LIMIT ?
        `,
        parametros,
      );

    const possuiMais =
      registros.length > filtros.limite;

    const ocorrencias = registros
      .slice(0, filtros.limite)
      .map((registro) =>
        this.paraDominio(registro),
      );

    const ultimoRegistro =
      ocorrencias[ocorrencias.length - 1];

    return {
      registros: ocorrencias,
      possuiMais,
      proximoCursor:
        possuiMais && ultimoRegistro
          ? ultimoRegistro.id
          : null,
    };
  }

  async buscarPorId(
    id: string,
  ): Promise<DetalhesOcorrenciaMapa | null> {
    const registros: DetalhesOcorrenciaConsulta[] =
      await this.dataSource.query(
        `
        SELECT
          oc.id_ocorrencia AS id,
          oc.tipo_crime AS tipoCrime,
          oc.latitude AS latitude,
          oc.longitude AS longitude,
          oc.bairro_original AS bairro,
          ic.ano_referencia AS anoReferencia,
          ic.mes_referencia AS mesReferencia,
          ic.fonte AS fonte,
          tp.nome AS municipio,
          tp.codigo_oficial AS codigoOficial

        FROM ocorrencia_criminal oc

        INNER JOIN importacao_criminal ic
          ON ic.id_importacao = oc.id_importacao

        LEFT JOIN ocorrencia_territorio ot
          ON ot.id_ocorrencia = oc.id_ocorrencia
          AND ot.status_associacao = 'IDENTIFICADO'

        LEFT JOIN territorio_poligono tp
          ON tp.id_territorio = ot.id_territorio

        WHERE oc.id_ocorrencia = ?
          AND ic.ano_referencia = 2022
          AND ic.status = 'CONCLUIDA'

        LIMIT 1
        `,
        [id],
      );

    const registro = registros[0];

    if (!registro) {
      return null;
    }

    return {
      ...this.paraDominio(registro),
      bairro: registro.bairro,
      municipio: registro.municipio,
      codigoOficial: registro.codigoOficial,
      fonte: registro.fonte,
    };
  }

  private paraDominio(
    registro: OcorrenciaConsulta,
  ): OcorrenciaMapa {
    return {
      id: String(registro.id),
      tipoCrime: registro.tipoCrime,
      latitude: Number(registro.latitude),
      longitude: Number(registro.longitude),
      anoReferencia: Number(registro.anoReferencia),
      mesReferencia: Number(registro.mesReferencia),
    };
  }
}
