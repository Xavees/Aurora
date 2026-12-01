import { OmitType } from '@nestjs/swagger';
import { ListarOcorrenciasMapaDto } from './listar-ocorrencias-mapa.dto.js';
export class ConsultarConcentracaoDto extends OmitType(ListarOcorrenciasMapaDto, ['cursor', 'limite'] as const) {}
