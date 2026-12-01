import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  leerArchivo, listarArchivos, guardarArchivo, rellenar, ArchivoInvalidoError, ArchivoFaltanteError,
} from '../src/agentes.js';
import { copiaAgentes } from './helpers/agentes.js';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentes-test-'));
  mkdirSync(join(dir, 'vendedor'));
  writeFileSync(join(dir, 'vendedor', 'ficha.md'), 'Ficha');
  writeFileSync(join(dir, 'vendedor', 'estilo.md'), 'viejo');
});

describe('agentes', () => {
  it('leerArchivo quita comentarios y espacios', () => {
    writeFileSync(join(dir, 'vendedor', 'estilo.md'), '<!-- x -->\nHola\n');
    expect(leerArchivo(dir, 'vendedor', 'estilo.md')).toBe('Hola');
  });

  it('leerArchivo de un archivo que no existe lanza ArchivoFaltanteError con la ruta', () => {
    expect(() => leerArchivo(dir, 'vendedor', 'nada.md')).toThrow('agentes/vendedor/nada.md');
    expect(() => leerArchivo(dir, 'vendedor', 'nada.md')).toThrow(ArchivoFaltanteError);
  });

  it('listarArchivos pone ficha.md primero e ignora historial/', () => {
    mkdirSync(join(dir, 'vendedor', 'historial'));
    writeFileSync(join(dir, 'vendedor', 'historial', 'estilo.2026-12-01T10-00-00-000Z.md'), 'x');
    const lista = listarArchivos(dir, 'vendedor');
    expect(lista.map(a => a.archivo)).toEqual(['ficha.md', 'estilo.md']);
    expect(lista[0].caracteres).toBe(5);
    expect(listarArchivos(dir, 'buscador')).toEqual([]);
  });

  it('guardarArchivo guarda, normaliza CRLF y copia la versión anterior', () => {
    guardarArchivo(dir, 'vendedor', 'estilo.md', 'a\r\nb', new Date('2026-12-01T10:00:00.000Z'));
    expect(readFileSync(join(dir, 'vendedor', 'estilo.md'), 'utf8')).toBe('a\nb');
    const hist = readdirSync(join(dir, 'vendedor', 'historial'));
    expect(hist).toHaveLength(1);
    expect(hist[0].startsWith('estilo.2026-12-01T')).toBe(true);
    expect(readFileSync(join(dir, 'vendedor', 'historial', hist[0]), 'utf8')).toBe('viejo');
  });

  it('guardarArchivo rechaza vacío sin tocar nada', () => {
    expect(() => guardarArchivo(dir, 'vendedor', 'estilo.md', '  \n')).toThrow(ArchivoInvalidoError);
    expect(readFileSync(join(dir, 'vendedor', 'estilo.md'), 'utf8')).toBe('viejo');
    expect(existsSync(join(dir, 'vendedor', 'historial'))).toBe(false);
  });

  it('guardarArchivo rechaza nombres inválidos', () => {
    for (const nombre of ['../x.md', 'historial', 'ficha.MD', 'nuevo.md']) {
      expect(() => guardarArchivo(dir, 'vendedor', nombre, 'hola')).toThrow(ArchivoInvalidoError);
    }
    expect(() => guardarArchivo(dir, 'otro' as never, 'ficha.md', 'hola')).toThrow(ArchivoInvalidoError);
    expect(readdirSync(join(dir, 'vendedor')).sort()).toEqual(['estilo.md', 'ficha.md']);
    expect(readFileSync(join(dir, 'vendedor', 'ficha.md'), 'utf8')).toBe('Ficha');
  });

  it('rellenar reemplaza solo claves conocidas y no reescanea valores', () => {
    expect(rellenar('{a} {nombre}', { a: '{nombre}' })).toBe('{nombre} {nombre}');
    expect(rellenar('{a}{b}', { a: '{b}', b: 'X' })).toBe('{b}X');
  });

  it('copiaAgentes devuelve un temporal aunque no exista agentes/', () => {
    expect(existsSync(copiaAgentes())).toBe(true);
  });
});
