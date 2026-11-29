
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';

export async function calcularHashArquivo(
  caminhoArquivo: string,
): Promise<string> {
  const hash = createHash('sha256');

  const arquivo = createReadStream(caminhoArquivo);

  for await (const bloco of arquivo) {
    hash.update(bloco);
  }

  return hash.digest('hex');
}
