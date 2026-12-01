import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMemoryDb, migrate, type Db } from '../src/db/db.js';
import * as repo from '../src/db/repo.js';
import { createHubApp } from '../src/hub/app.js';
import { AGENTES } from '../src/agentes.js';
import type { Config } from '../src/config.js';
import { copiaAgentes } from './helpers/agentes.js';

const auth = { Authorization: 'Basic ' + Buffer.from('lauri:secreto').toString('base64') };
let db: Db;
let dir: string;
let app: ReturnType<typeof createHubApp>;

const form = (o: Record<string, string>) => ({
  method: 'POST',
  headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost' },
  body: new URLSearchParams(o).toString(),
});
const get = (path: string) => app.request(path, { headers: auth });
const leer = (agente: string, archivo: string) => readFileSync(join(dir, agente, archivo), 'utf8');
const historial = (agente: string) => (existsSync(join(dir, agente, 'historial')) ? readdirSync(join(dir, agente, 'historial')) : []);

beforeEach(async () => {
  dir = copiaAgentes();
  const config = { hubUser: 'lauri', hubPassword: 'secreto', dncMode: 'file', abMinPerVariant: 30, agentesDir: dir } as Config;
  db = await createMemoryDb();
  await migrate(db);
  await repo.kvSet(db, 'wa_status', { state: 'conectado' });
  app = createHubApp({ db, config, answerEscalation: (async () => {}) as any });
});

afterEach(async () => { await db.close(); });

describe('hub: Agentes', () => {
  it('GET /agentes lista los seis agentes', async () => {
    const res = await get('/agentes');
    expect(res.status).toBe(200);
    const html = await res.text();
    for (const a of AGENTES) expect(html).toContain(`href="/agentes/${a}"`);
  });

  it('GET /agentes muestra como resumen la primera línea que no es título ni comentario', async () => {
    const html = await (await get('/agentes')).text();
    expect(html).toContain('Es Lauri en piloto automático.');
    expect(html).not.toContain('<p>Vendedor</p>');
  });

  it('GET /agentes/vendedor muestra sus archivos y las variantes', async () => {
    await repo.addVariant(db, 'Hola {nombre}, apertura activa de prueba', 'activa');
    const html = await (await get('/agentes/vendedor')).text();
    expect(html).toContain('conversacion.md');
    expect(html).toContain('manual-ventas.md');
    expect(html).toContain('apertura activa de prueba');
    expect(html).toContain('action="/agentes/vendedor/estilo.md"');
  });

  it('GET /agentes/otro da 404', async () => {
    expect((await get('/agentes/otro')).status).toBe(404);
  });

  it('POST guarda, normaliza CRLF y redirige con aviso', async () => {
    const res = await app.request('/agentes/vendedor/estilo.md', form({ texto: 'a\r\nb' }));
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/agentes/vendedor?guardado=estilo.md');
    expect(leer('vendedor', 'estilo.md')).toBe('a\nb');
    const html = await (await get('/agentes/vendedor?guardado=estilo.md')).text();
    expect(html).toContain('Guardado: estilo.md');
  });

  it('POST con texto vacío o solo espacios no guarda, no deja historial y muestra error', async () => {
    const antes = leer('vendedor', 'estilo.md');
    for (const texto of ['', '  \r\n\t ']) {
      const res = await app.request('/agentes/vendedor/estilo.md', form({ texto }));
      expect(res.status).toBe(302);
      const loc = res.headers.get('location')!;
      expect(loc).toBe(`/agentes/vendedor?error=${encodeURIComponent('No se puede guardar un archivo vacío')}`);
      const html = await (await get(loc)).text();
      expect(html).toContain('No se puede guardar un archivo vacío');
    }
    expect(leer('vendedor', 'estilo.md')).toBe(antes);
    expect(historial('vendedor')).toEqual([]);
  });

  it('POST con nombres inválidos da 404 y no escribe', async () => {
    const pkg = readFileSync('package.json', 'utf8');
    for (const ruta of [
      '/agentes/vendedor/..%2F..%2Fpackage.json', '/agentes/vendedor/historial', '/agentes/vendedor/nuevo.md',
      '/agentes/vendedor/ESTILO.md', '/agentes/otro/ficha.md',
    ]) {
      const res = await app.request(ruta, form({ texto: 'pisado' }));
      expect(res.status, ruta).toBe(404);
    }
    expect(readFileSync('package.json', 'utf8')).toBe(pkg);
    expect(existsSync(join(dir, 'vendedor', 'nuevo.md'))).toBe(false);
    expect(existsSync(join(dir, 'vendedor', 'ESTILO.md'))).toBe(false);
    expect(historial('vendedor')).toEqual([]);
  });

  it('un *.md con nombre inválido en la carpeta no se muestra', async () => {
    writeFileSync(join(dir, 'vendedor', 'Raro.md'), 'x');
    const html = await (await get('/agentes/vendedor')).text();
    expect(html).not.toContain('Raro.md');
    expect(html).toContain('estilo.md');
  });

  it('POST sin origin (CSRF) es rechazado', async () => {
    const antes = leer('vendedor', 'estilo.md');
    const f = form({ texto: 'hackeado' });
    delete (f.headers as any).origin;
    const res = await app.request('/agentes/vendedor/estilo.md', f);
    expect(res.status).toBe(403);
    expect(leer('vendedor', 'estilo.md')).toBe(antes);
  });

  it('el contenido se muestra escapado', async () => {
    await app.request('/agentes/vendedor/estilo.md', form({ texto: '</textarea><script>x</script>' }));
    const html = await (await get('/agentes/vendedor')).text();
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;/textarea&gt;&lt;script&gt;x&lt;/script&gt;');
  });
});
