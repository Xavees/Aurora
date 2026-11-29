import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { TypeOrmIndicadorCriminalRepository } from './typeorm-indicador-criminal.repository.js';

function criarCenario() {
  const municipio = {
    id: '9007199254740993',
    codigoOficial: '3550308',
    municipio: 'São Paulo',
  };
  const query = vi
    .fn()
    .mockResolvedValueOnce([municipio])
    .mockResolvedValueOnce([
      { tipoCrime: 'Furto', total: '7' },
      { tipoCrime: 'Roubo', total: 5 },
    ])
    .mockResolvedValueOnce([
      { mes: '1', total: '4' },
      { mes: 3, total: 8 },
    ]);
  // Somente query é utilizado pelo repositório. Nenhum DataSource é inicializado.
  const sut = new TypeOrmIndicadorCriminalRepository({
    query,
  } as unknown as DataSource);
  return { sut, query, municipio };
}

describe('TypeOrmIndicadorCriminalRepository', () => {
  it('retorna agregações por crime e mês convertendo strings numéricas do MariaDB', async () => {
    const c = criarCenario();
    const resultado = await c.sut.consultarPorMunicipio('3550308', 2022);
    expect(resultado).toEqual({
      codigoOficial: '3550308',
      municipio: 'São Paulo',
      anoReferencia: 2022,
      totalOcorrencias: 12,
      porTipoCrime: [
        { tipoCrime: 'Furto', total: 7 },
        { tipoCrime: 'Roubo', total: 5 },
      ],
      porMes: Array.from({ length: 12 }, (_, i) => ({
        mes: i + 1,
        total: i === 0 ? 4 : i === 2 ? 8 : 0,
      })),
    });
    expect(c.query).toHaveBeenCalledTimes(3);
  });

  it('preenche os meses ausentes com zero e mantém os 12 meses em ordem', async () => {
    const c = criarCenario();
    c.query
      .mockReset()
      .mockResolvedValueOnce([c.municipio])
      .mockResolvedValueOnce([{ tipoCrime: 'Furto', total: '9' }])
      .mockResolvedValueOnce([{ mes: '12', total: '9' }]);
    const resultado = await c.sut.consultarPorMunicipio('3550308', 2022);
    expect(resultado!.porMes).toEqual(
      Array.from({ length: 12 }, (_, i) => ({
        mes: i + 1,
        total: i === 11 ? 9 : 0,
      })),
    );
    expect(resultado!.totalOcorrencias).toBe(9);
  });

  it('retorna total zero e 12 meses zerados quando o município não tem ocorrências', async () => {
    const c = criarCenario();
    c.query
      .mockReset()
      .mockResolvedValueOnce([c.municipio])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const resultado = await c.sut.consultarPorMunicipio('3550308', 2022);
    expect(resultado!.totalOcorrencias).toBe(0);
    expect(resultado!.porTipoCrime).toEqual([]);
    expect(resultado!.porMes).toEqual(
      Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, total: 0 })),
    );
  });

  it('retorna null sem agregar quando o município não existe', async () => {
    const c = criarCenario();
    c.query.mockReset().mockResolvedValueOnce([]);
    expect(await c.sut.consultarPorMunicipio('9999999', 2022)).toBeNull();
    expect(c.query).toHaveBeenCalledTimes(1);
  });

  it('parametriza código, BIGINT territorial e ano sem interpolar valores no SQL', async () => {
    const c = criarCenario();
    const codigo = "3550308' OR 1=1 --";
    await c.sut.consultarPorMunicipio(codigo, 2022);
    const [sqlMunicipio, parametrosMunicipio] = c.query.mock.calls[0]!;
    expect(sqlMunicipio).toContain('codigo_oficial = ?');
    expect(sqlMunicipio).toContain("tipo_territorio = 'MUNICIPIO'");
    expect(sqlMunicipio).not.toContain(codigo);
    expect(parametrosMunicipio).toEqual([codigo]);
    for (const [sql, parametros] of c.query.mock.calls.slice(1)) {
      expect(parametros).toEqual(['9007199254740993', 2022]);
      expect(sql).toContain('ot.id_territorio = ?');
      expect(sql).toContain('ic.ano_referencia = ?');
      expect(sql).toContain("ot.status_associacao = 'IDENTIFICADO'");
      expect(sql).toContain("ic.status = 'CONCLUIDA'");
      expect(sql).not.toContain(c.municipio.id);
      expect(sql).not.toContain('2022');
    }
    expect(c.query.mock.calls[1]![0]).toContain('GROUP BY oc.tipo_crime');
    expect(c.query.mock.calls[1]![0]).toContain(
      'ORDER BY total DESC, tipoCrime ASC',
    );
    expect(c.query.mock.calls[2]![0]).toContain('GROUP BY ic.mes_referencia');
    expect(c.query.mock.calls[2]![0]).toContain(
      'ORDER BY ic.mes_referencia ASC',
    );
  });

  it('propaga falhas de consulta sem retornar indicadores vazios', async () => {
    const c = criarCenario();
    const erro = new Error('Falha de agregação');
    c.query
      .mockReset()
      .mockResolvedValueOnce([c.municipio])
      .mockRejectedValueOnce(erro)
      .mockResolvedValueOnce([]);
    await expect(c.sut.consultarPorMunicipio('3550308', 2022)).rejects.toBe(
      erro,
    );
  });
});
