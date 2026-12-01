import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { FiltrosOcorrenciasMapa } from '../../../../domain/entities/ocorrencia-mapa.entity.js';

@Injectable()
export class TypeOrmConcentracaoRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}
  async consultar(f: Omit<FiltrosOcorrenciasMapa, 'limite' | 'cursor'>) {
    const passoLat = (f.latitudeMax - f.latitudeMin) / 32;
    const passoLng = (f.longitudeMax - f.longitudeMin) / 32;
    const condicoes = ['oc.latitude BETWEEN ? AND ?', 'oc.longitude BETWEEN ? AND ?', 'ic.ano_referencia = ?', "ic.status = 'CONCLUIDA'"];
    const parametros: (string | number)[] = [f.latitudeMin, passoLat, f.longitudeMin, passoLng, f.latitudeMin, f.latitudeMax, f.longitudeMin, f.longitudeMax, f.anoReferencia];
    if (f.mesReferencia !== undefined) { condicoes.push('ic.mes_referencia = ?'); parametros.push(f.mesReferencia); }
    if (f.tipoCrime !== undefined) { condicoes.push('oc.tipo_crime = ?'); parametros.push(f.tipoCrime); }
    // Agrega toda a região no banco; não utiliza LIMIT nem cursor de ocorrências.
    const linhas: { linha: number | string; coluna: number | string; quantidade: number | string }[] = await this.dataSource.query(
      'SELECT LEAST(31, FLOOR((oc.latitude - ?) / ?)) AS linha, LEAST(31, FLOOR((oc.longitude - ?) / ?)) AS coluna, COUNT(*) AS quantidade FROM ocorrencia_criminal oc INNER JOIN importacao_criminal ic ON ic.id_importacao = oc.id_importacao WHERE ' + condicoes.join(' AND ') + ' GROUP BY linha, coluna', parametros,
    );
    const celulas = linhas.map((item) => {
      const latitudeMin = f.latitudeMin + Number(item.linha) * passoLat;
      const longitudeMin = f.longitudeMin + Number(item.coluna) * passoLng;
      return { latitudeMin, latitudeMax: latitudeMin + passoLat, longitudeMin, longitudeMax: longitudeMin + passoLng, quantidade: Number(item.quantidade) };
    });
    return { celulas, total: celulas.reduce((soma, c) => soma + c.quantidade, 0), maximo: Math.max(0, ...celulas.map(c => c.quantidade)), ano: f.anoReferencia };
  }
}
