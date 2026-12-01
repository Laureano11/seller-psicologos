import { cpSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Copia `agentes/` del repo a un temporal para que los tests nunca escriban en la carpeta real.
// Si todavía no existe el origen, devuelve un temporal vacío.
export function copiaAgentes(): string {
  const tmp = mkdtempSync(join(tmpdir(), 'agentes-'));
  if (existsSync('agentes')) cpSync('agentes', tmp, { recursive: true });
  return tmp;
}
