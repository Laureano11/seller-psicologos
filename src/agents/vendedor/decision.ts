import { z } from 'zod';
import type { Prospect } from '../../db/repo.js';
import type { Knowledge } from './knowledge.js';
import { formatSlot } from '../agenda/slots.js';
import { DateTime } from 'luxon';
import { rellenar } from '../../agentes.js';

export const VendedorDecision = z.object({
  action: z.enum(['responder', 'escalar_pregunta', 'listo_para_cerrar', 'sospecha_bot', 'ofrecer_reunion', 'agendar_reunion', 'baja', 'rechazo']),
  message: z.string().nullable(),
  question: z.string().nullable(),
  meeting: z.object({ slotIso: z.string(), email: z.string() }).nullable(),
  evaluation: z.object({
    stage: z.enum(['iniciando', 'interesado', 'dudando', 'convencido', 'frio']),
    summary: z.string(),
  }),
  objections: z.array(z.string()),
});
export type VendedorDecision = z.infer<typeof VendedorDecision>;

export function prospectCard(p: Prospect): string {
  return [
    `Nombre: ${p.name}`,
    p.practiceType && `Tipo de práctica: ${p.practiceType}`,
    p.city && `Ciudad: ${p.city}`,
    p.toolsSignals && `Herramientas que usa: ${p.toolsSignals}`,
    p.fitNotes && `Notas: ${p.fitNotes}`,
  ].filter(Boolean).join('\n');
}

function formatFaq(k: Knowledge): string {
  return k.faq.length ? k.faq.map((f) => `P: ${f.question}\nR: ${f.answer}`).join('\n\n') : '(todavía no hay)';
}

export function buildTextPrompt(k: Knowledge, prospect: Prospect, ownerName: string): string {
  return rellenar(k.prompts.mensajeLibre, {
    ownerName, estilo: k.estilo, producto: k.producto, faq: formatFaq(k), ficha: prospectCard(prospect),
  });
}

export function buildSystemPrompt(k: Knowledge, prospect: Prospect, ownerName: string, ctx?: { now: Date; tz: string }): string {
  const offered = (Array.isArray(prospect.attributes.offered_slots) ? prospect.attributes.offered_slots : []) as string[];
  const tz = ctx?.tz ?? 'America/Argentina/Buenos_Aires';
  const hoy = ctx ? `Hoy es ${DateTime.fromJSDate(ctx.now, { zone: tz }).setLocale('es').toFormat('cccc d/M/yyyy')} (zona ${tz}).\n` : '';
  const slots = offered.length
    ? `Horarios ya ofrecidos (ISO exacto -> etiqueta):\n${offered.map((iso) => `- ${iso} -> ${formatSlot(new Date(iso), tz)}`).join('\n')}\nPara "agendar_reunion" copiá EXACTAMENTE el ISO elegido en meeting.slotIso.\n`
    : '';
  return rellenar(k.prompts.conversacion, {
    ownerName, estilo: k.estilo, manual: k.ventas, producto: k.producto, faq: formatFaq(k),
    ficha: prospectCard(prospect), hoy, horarios: slots,
  });
}
