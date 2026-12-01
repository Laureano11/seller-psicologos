import {
  existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync, copyFileSync,
} from 'node:fs';
import { join } from 'node:path';

// Única puerta a las instrucciones por agente: agentes/<agente>/*.md
export const AGENTES = ['buscador', 'vendedor', 'analista', 'agenda', 'orquestador', 'gateway'] as const;
export type Agente = typeof AGENTES[number];

export function esAgente(x: string): x is Agente {
  return (AGENTES as readonly string[]).includes(x);
}

export class ArchivoInvalidoError extends Error {}
export class ArchivoFaltanteError extends Error {}

const NOMBRE_VALIDO = /^[a-z0-9-]+\.md$/;

function validar(agente: string, archivo: string): void {
  if (!esAgente(agente)) throw new ArchivoInvalidoError(`Agente inválido: ${agente}`);
  if (!NOMBRE_VALIDO.test(archivo)) throw new ArchivoInvalidoError(`Nombre de archivo inválido: ${archivo}`);
}

function ruta(dir: string, agente: Agente, archivo: string): string {
  return join(dir, agente, archivo);
}

function esArchivo(p: string): boolean {
  return existsSync(p) && statSync(p).isFile();
}

export function leerCrudo(dir: string, agente: Agente, archivo: string): string {
  validar(agente, archivo);
  const p = ruta(dir, agente, archivo);
  if (!esArchivo(p)) throw new ArchivoFaltanteError(`Falta el archivo agentes/${agente}/${archivo}`);
  return readFileSync(p, 'utf8');
}

export function leerArchivo(dir: string, agente: Agente, archivo: string): string {
  return leerCrudo(dir, agente, archivo).replace(/<!--[\s\S]*?-->/g, '').trim();
}

export function listarArchivos(dir: string, agente: Agente): { archivo: string; modificado: Date; caracteres: number }[] {
  const carpeta = join(dir, agente);
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta, { withFileTypes: true })
    .filter(e => e.isFile() && e.name.endsWith('.md'))
    .map(e => {
      const p = join(carpeta, e.name);
      return { archivo: e.name, modificado: statSync(p).mtime, caracteres: readFileSync(p, 'utf8').length };
    })
    .sort((a, b) => {
      if (a.archivo === 'ficha.md') return -1;
      if (b.archivo === 'ficha.md') return 1;
      return a.archivo < b.archivo ? -1 : a.archivo > b.archivo ? 1 : 0;
    });
}

export function guardarArchivo(dir: string, agente: Agente, archivo: string, texto: string, now: Date = new Date()): void {
  validar(agente, archivo);
  const p = ruta(dir, agente, archivo);
  if (!esArchivo(p)) throw new ArchivoInvalidoError(`El archivo no existe: ${archivo}`);
  const limpio = texto.replace(/\r\n/g, '\n');
  if (!limpio.trim()) throw new ArchivoInvalidoError('No se puede guardar un archivo vacío');

  const carpetaHistorial = join(dir, agente, 'historial');
  mkdirSync(carpetaHistorial, { recursive: true });
  const marca = now.toISOString().replace(/[:.]/g, '-');
  copyFileSync(p, join(carpetaHistorial, `${archivo.slice(0, -3)}.${marca}.md`));

  const tmp = `${p}.tmp-${process.pid}`;
  writeFileSync(tmp, limpio);
  renameSync(tmp, p);
}

export function rellenar(plantilla: string, vars: Record<string, string>): string {
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => (Object.hasOwn(vars, k) ? vars[k] : m));
}
