import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CONCENTRACAO_REPOSITORY } from '../../domain/repositories/concentracao.repository.js';
import type { ConcentracaoRepository } from '../../domain/repositories/concentracao.repository.js';
import type { FiltrosOcorrenciasMapa } from '../../domain/entities/ocorrencia-mapa.entity.js';
@Injectable()
export class ConsultarConcentracaoUseCase {
  constructor(@Inject(CONCENTRACAO_REPOSITORY) private readonly repository: ConcentracaoRepository) {}
  executar(f: Omit<FiltrosOcorrenciasMapa, 'limite' | 'cursor'>) {
    if (![f.latitudeMin, f.latitudeMax, f.longitudeMin, f.longitudeMax].every(Number.isFinite) || f.latitudeMin < -90 || f.latitudeMax > 90 || f.longitudeMin < -180 || f.longitudeMax > 180 || f.latitudeMax <= f.latitudeMin || f.longitudeMax <= f.longitudeMin) throw new BadRequestException('Limites geográficos inválidos.');
    if (f.anoReferencia !== 2022) throw new NotFoundException('Dados criminais indisponíveis para o ano solicitado.');
    if (f.mesReferencia !== undefined && (!Number.isInteger(f.mesReferencia) || f.mesReferencia < 1 || f.mesReferencia > 12)) throw new BadRequestException('Mês inválido.');
    return this.repository.consultar(f);
  }
}
