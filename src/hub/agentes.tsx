import { leerArchivo, leerCrudo, listarArchivos, type Agente } from '../agentes.js';
import type { Variant } from '../db/repo.js';

const NOMBRE_VALIDO = /^[a-z0-9-]+\.md$/;

// Archivos que el hub puede mostrar y guardar (la carpeta puede traer *.md con otro nombre)
export function archivosEditables(dir: string, agente: Agente) {
  return listarArchivos(dir, agente).filter((f) => NOMBRE_VALIDO.test(f.archivo));
}

// Primera línea no vacía de la ficha que no sea un título (los comentarios no cuentan)
function resumen(dir: string, agente: Agente): string {
  try {
    return leerArchivo(dir, agente, 'ficha.md').split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';
  } catch {
    return '';
  }
}

const TEXTAREA_CSS = '.agente-texto{width:100%;min-height:calc(16 * 1.6em);font:400 12px/1.6 var(--mono);white-space:pre-wrap;overflow:auto}';

export function AgentesLista({ dir, agentes }: { dir: string; agentes: readonly Agente[] }) {
  return (
    <div class="page">
      {agentes.map((a) => {
        const n = archivosEditables(dir, a).length;
        return (
          <div class="card">
            <h2><a href={`/agentes/${a}`}>{a}</a></h2>
            <p>{resumen(dir, a)}</p>
            <span class="tag" style="margin:0">{n} {n === 1 ? 'archivo' : 'archivos'}</span>
          </div>
        );
      })}
    </div>
  );
}

export function AgentePagina(p: {
  dir: string; agente: Agente; variantes: Variant[]; fmt: (d: Date) => string;
}) {
  const archivos = archivosEditables(p.dir, p.agente);
  const variantes = p.variantes.filter((v) => v.status === 'activa' || v.status === 'candidata');
  return (
    <div class="page">
      <style dangerouslySetInnerHTML={{ __html: TEXTAREA_CSS }} />
      <p><a href="/agentes">← Todos los agentes</a></p>
      {archivos.map((f) => (
        <div class="card">
          <h2>{f.archivo}</h2>
          {f.archivo === 'apertura.md' ? <p>Es solo la plantilla inicial: se usa para crear la primera variante. Las aperturas en uso se cambian en «Aperturas en uso» / <a href="/mejoras">Mejoras</a>.</p> : null}
          <p class="mono">Modificado {p.fmt(f.modificado)} · {f.caracteres} caracteres</p>
          <form method="post" action={`/agentes/${p.agente}/${f.archivo}`}>
            <textarea class="agente-texto" name="texto" rows={16} required>{leerCrudo(p.dir, p.agente, f.archivo)}</textarea>
            <button type="submit">Guardar</button>
          </form>
        </div>
      ))}
      {p.agente === 'vendedor' ? (
        <div class="card">
          <h2>Aperturas en uso</h2>
          <p>Solo lectura. Se proponen y se aprueban desde <a href="/mejoras">Mejoras</a>.</p>
          {variantes.length === 0 ? <div style="color:var(--muted)">No hay aperturas activas ni candidatas.</div> : null}
          {variantes.map((v) => (
            <div class="card">
              <span class="tag" style="margin:0 0 8px">{v.status}</span>
              <pre>{v.template}</pre>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
