import type { Db } from '../../db/db.js';
import { listFaq } from '../../db/repo.js';
import { leerArchivo } from '../../agentes.js';

export type VendedorPrompts = { conversacion: string; mensajeLibre: string; aperturaPrompt: string; respuestaLauri: string; seguimiento: string };
export type Knowledge = {
  ventas: string; producto: string; estilo: string;
  faq: { question: string; answer: string }[];
  prompts: VendedorPrompts;
};

// Los manuales y prompts se leen de agentes/vendedor/ en cada llamada; solo el FAQ viene de la base.
export async function loadKnowledge(db: Db, agentesDir: string): Promise<Knowledge> {
  const f = (archivo: string) => leerArchivo(agentesDir, 'vendedor', archivo);
  const faq = await listFaq(db);
  return {
    ventas: f('manual-ventas.md'),
    producto: f('producto.md'),
    estilo: f('estilo.md'),
    faq: faq.map((x) => ({ question: x.question, answer: x.answer })),
    prompts: {
      conversacion: f('conversacion.md'),
      mensajeLibre: f('mensaje-libre.md'),
      aperturaPrompt: f('apertura-prompt.md'),
      respuestaLauri: f('respuesta-lauri.md'),
      seguimiento: f('seguimiento.md'),
    },
  };
}
