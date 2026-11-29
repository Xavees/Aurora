import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import type { FiltrosOcorrenciasMapa } from '../../../../domain/entities/ocorrencia-mapa.entity.js';
import { TypeOrmOcorrenciaMapaRepository } from './typeorm-ocorrencia-mapa.repository.js';

function criarCenario() {
  // Mock de transporte SQL: não inicializa DataSource nem abre conexão.
  const query = vi.fn().mockResolvedValue([]);
  const sut = new TypeOrmOcorrenciaMapaRepository({
    query,
  } as unknown as DataSource);
  const filtros: FiltrosOcorrenciasMapa = {
    latitudeMin: -24,
    latitudeMax: -23,
    longitudeMin: -47,
    longitudeMax: -46,
    anoReferencia: 2022,
    limite: 2,
  };
  return { query, sut, filtros };
}

function registro(id = '9007199254740993') {
  return {
    id,
    tipoCrime: 'Furto',
    latitude: '-23.55052000',
    longitude: '-46.63330800',
    anoReferencia: '2022',
    mesReferencia: '3',
    bairro: 'Centro',
    municipio: 'São Paulo',
    codigoOficial: '3550308',
    fonte: 'Fixture',
    descricao: 'TEXTO BRUTO QUE NÃO PODE SAIR',
  };
}

function esperado(id = '9007199254740993') {
  return {
    id,
    tipoCrime: 'Furto',
    latitude: -23.55052,
    longitude: -46.633308,
    anoReferencia: 2022,
    mesReferencia: 3,
  };
}

describe('TypeOrmOcorrenciaMapaRepository', () => {
  it('parametriza bounding box, ano e limite adicional sem filtros opcionais', async () => {
    const c = criarCenario();
    await c.sut.listar(c.filtros);
    expect(c.query).toHaveBeenCalledTimes(1);
    const [sql, parametros] = c.query.mock.calls[0]!;
    expect(parametros).toEqual([-24, -23, -47, -46, 2022, 3]);
    expect(sql).toContain('oc.latitude BETWEEN ? AND ?');
    expect(sql).toContain('oc.longitude BETWEEN ? AND ?');
    expect(sql).toContain('ic.ano_referencia = ?');
    expect(sql).toContain("ic.status = 'CONCLUIDA'");
    expect(sql).toContain('ORDER BY oc.id_ocorrencia ASC');
    expect(sql).toContain('LIMIT ?');
    expect(sql).not.toContain('OFFSET');
    expect(sql).not.toContain('ic.mes_referencia = ?');
    expect(sql).not.toContain('oc.tipo_crime = ?');
    expect(sql).not.toContain('oc.id_ocorrencia > ?');
  });

  it.each([
    {
      filtro: { mesReferencia: 3 },
      clausulas: ['ic.mes_referencia = ?'],
      valores: [3],
    },
    {
      filtro: { tipoCrime: "Furto' OR 1=1 --" },
      clausulas: ['oc.tipo_crime = ?'],
      valores: ["Furto' OR 1=1 --"],
    },
    {
      filtro: { cursor: '9007199254740993' },
      clausulas: ['oc.id_ocorrencia > ?'],
      valores: ['9007199254740993'],
    },
    {
      filtro: {
        mesReferencia: 3,
        tipoCrime: 'Roubo',
        cursor: '9007199254740993',
      },
      clausulas: [
        'ic.mes_referencia = ?',
        'oc.tipo_crime = ?',
        'oc.id_ocorrencia > ?',
      ],
      valores: [3, 'Roubo', '9007199254740993'],
    },
  ])(
    'aplica filtros opcionais como parâmetros (caso %#)',
    async ({ filtro, clausulas, valores }) => {
      const c = criarCenario();
      await c.sut.listar({ ...c.filtros, ...filtro });
      const [sql, parametros] = c.query.mock.calls[0]!;
      expect(parametros).toEqual([-24, -23, -47, -46, 2022, ...valores, 3]);
      for (const clausula of clausulas) expect(sql).toContain(clausula);
      for (const valor of valores)
        if (typeof valor === 'string') expect(sql).not.toContain(valor);
    },
  );

  it('remove o registro extra e usa o último ID entregue como próximo cursor', async () => {
    const c = criarCenario();
    c.query.mockResolvedValue([
      registro('9007199254740993'),
      registro('9007199254740994'),
      registro('9007199254740995'),
    ]);
    expect(await c.sut.listar(c.filtros)).toEqual({
      registros: [esperado('9007199254740993'), esperado('9007199254740994')],
      possuiMais: true,
      proximoCursor: '9007199254740994',
    });
  });

  it.each([1, 2])(
    'não indica próxima página com %s registros sem excedente',
    async (quantidade) => {
      const c = criarCenario();
      c.query.mockResolvedValue(
        Array.from({ length: quantidade }, (_, i) => registro(String(i + 1))),
      );
      const resultado = await c.sut.listar(c.filtros);
      expect(resultado.registros).toEqual(
        Array.from({ length: quantidade }, (_, i) => esperado(String(i + 1))),
      );
      expect(resultado.possuiMais).toBe(false);
      expect(resultado.proximoCursor).toBeNull();
    },
  );

  it('retorna resultado vazio sem próximo cursor', async () => {
    const c = criarCenario();
    expect(await c.sut.listar(c.filtros)).toEqual({
      registros: [],
      possuiMais: false,
      proximoCursor: null,
    });
  });

  it('converte coordenadas e período numéricos, preserva BIGINT e omite descrição na listagem', async () => {
    const c = criarCenario();
    c.query.mockResolvedValue([registro()]);
    const resultado = await c.sut.listar(c.filtros);
    expect(resultado.registros).toEqual([esperado()]);
    expect(resultado.registros[0]).not.toHaveProperty('descricao');
    expect(c.query.mock.calls[0]![0]).not.toMatch(
      /descricao|SELECT\s+(?:oc\.)?\*/i,
    );
  });

  it('consulta detalhes por ID parametrizado sem interpolar entrada no SQL', async () => {
    const c = criarCenario();
    const entrada = "1' OR 1=1 --";
    await c.sut.buscarPorId(entrada);
    const [sql, parametros] = c.query.mock.calls[0]!;
    expect(parametros).toEqual([entrada]);
    expect(sql).toContain('WHERE oc.id_ocorrencia = ?');
    expect(sql).not.toContain(entrada);
    expect(sql).toContain('ic.ano_referencia = 2022');
    expect(sql).toContain("ic.status = 'CONCLUIDA'");
    expect(sql).toContain('LEFT JOIN ocorrencia_territorio');
    expect(sql).toContain("ot.status_associacao = 'IDENTIFICADO'");
    expect(sql).toContain('LEFT JOIN territorio_poligono');
  });

  it('retorna detalhes convertidos sem expor descrição bruta mesmo se presente no resultado SQL', async () => {
    const c = criarCenario();
    c.query.mockResolvedValue([registro('9223372036854775807')]);
    const resultado = await c.sut.buscarPorId('9223372036854775807');
    expect(resultado).toEqual({
      ...esperado('9223372036854775807'),
      bairro: 'Centro',
      municipio: 'São Paulo',
      codigoOficial: '3550308',
      fonte: 'Fixture',
    });
    expect(resultado).not.toHaveProperty('descricao');
    expect(c.query.mock.calls[0]![0]).not.toMatch(
      /descricao|SELECT\s+(?:oc\.)?\*/i,
    );
  });

  it('preserva ocorrência sem município identificado e campos nulos', async () => {
    const c = criarCenario();
    c.query.mockResolvedValue([
      {
        ...registro(),
        latitude: -23.55052,
        longitude: -46.633308,
        municipio: null,
        codigoOficial: null,
        bairro: null,
      },
    ]);
    expect(await c.sut.buscarPorId('9007199254740993')).toEqual({
      ...esperado(),
      municipio: null,
      codigoOficial: null,
      bairro: null,
      fonte: 'Fixture',
    });
  });

  it('retorna null quando não existem detalhes', async () => {
    const c = criarCenario();
    expect(await c.sut.buscarPorId('1')).toBeNull();
    expect(c.query).toHaveBeenCalledTimes(1);
  });

  it('propaga erro SQL na listagem', async () => {
    const c = criarCenario();
    const erro = new Error('Falha SQL');
    c.query.mockRejectedValue(erro);
    await expect(c.sut.listar(c.filtros)).rejects.toBe(erro);
  });

  it('propaga erro SQL na busca de detalhes', async () => {
    const c = criarCenario();
    const erro = new Error('Falha SQL');
    c.query.mockRejectedValue(erro);
    await expect(c.sut.buscarPorId('1')).rejects.toBe(erro);
  });
});
