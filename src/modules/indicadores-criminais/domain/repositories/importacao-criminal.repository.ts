
import type {
  ImportacaoCriminal,
  DadosCriacaoImportacaoCriminal,
} from '../entities/importacao-criminal.entity.js';

export interface ImportacaoCriminalRepository {
  // Verifica se um arquivo já foi importado.
  buscarPorHash(
    hashArquivo: string,
  ): Promise<ImportacaoCriminal | null>;

  // Consulta uma importação pelo identificador.
  buscarPorId(
    id: string,
  ): Promise<ImportacaoCriminal | null>;

  // Registra o início de uma nova importação.
  criar(
    dados: DadosCriacaoImportacaoCriminal,
  ): Promise<ImportacaoCriminal>;

  // Atualiza o resultado de uma importação concluída.
  concluir(
    id: string,
    registrosProcessados: number,
  ): Promise<void>;

  // Registra uma falha durante o processamento.
  registrarFalha(
    id: string,
  ): Promise<void>;


  // Verifica se já existe uma importação concluída
  // para o mesmo período e a mesma fonte.
  buscarConcluidaPorPeriodoEFonte(
    anoReferencia: number,
    mesReferencia: number,
    fonte: string,
  ): Promise<ImportacaoCriminal | null>;

// Lista as importações de determinado ano,
// permitindo validar seus estados antes do processamento.
listarPorAno(
  anoReferencia: number,
): Promise<ImportacaoCriminal[]>;



}
