
import type {
  DadosCriacaoTerritorio,
} from '../../domain/repositories/territorio.repository.js';

import {
  validarGeometriaTerritorio,
} from '../validators/validar-geometria-territorio.js';

function objeto(
  valor: unknown,
): valor is Record<string, unknown> {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

export function lerGeoJsonTerritorios(
  conteudo: unknown,
): DadosCriacaoTerritorio[] {
  if (
    !objeto(conteudo) ||
    conteudo.type !== 'FeatureCollection' ||
    !Array.isArray(conteudo.features)
  ) {
    throw new Error('FeatureCollection inválida.');
  }

  const territorios: DadosCriacaoTerritorio[] = [];
  const codigos = new Set<string>();

  for (const [indice, feature] of conteudo.features.entries()) {
    if (
      !objeto(feature) ||
      feature.type !== 'Feature' ||
      !objeto(feature.properties)
    ) {
      throw new Error(`Feature inválida no índice ${indice}.`);
    }

    const { id, name } = feature.properties;

    const codigo = String(id ?? '').trim();

    if (
      !codigo ||
      typeof name !== 'string' ||
      !name.trim()
    ) {
      throw new Error(
        `Município sem código ou nome no índice ${indice}.`,
      );
    }

    if (codigos.has(codigo)) {
      throw new Error(
        `Código territorial duplicado: ${codigo}.`,
      );
    }

    const geometria = validarGeometriaTerritorio(
      feature.geometry,
    );

    codigos.add(codigo);

    territorios.push({
      codigoOficial: codigo,
      nome: name.trim(),
      tipo: 'MUNICIPIO',
      geometria,
      fonte: 'GeoJSON original do aurora_connect',
    });
  }

  return territorios;
}
