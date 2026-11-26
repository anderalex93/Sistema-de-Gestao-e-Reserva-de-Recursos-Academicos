/**
 * Seleção de um intervalo contínuo na grade: o primeiro clique marca meia hora; os seguintes,
 * fora da seleção, estendem até ali para baixo ou para cima, inclusive quando a seleção já veio
 * pronta da URL. Clicar dentro dela volta para aquele bloco (e, de novo, limpa). Nunca
 * atravessa um horário ocupado: nesse caso recomeça no bloco clicado.
 */
import { campusTime } from '@/domain/schedule';
import type { SlotRead } from '@/lib/api/types';

/** Índices inclusivos na lista de slots do dia. */
export interface SlotRange {
  start: number;
  end: number;
}

function allFree(slots: readonly SlotRead[], start: number, end: number): boolean {
  return slots.slice(start, end + 1).every((slot) => slot.status === 'LIVRE');
}

export function selectSlot(
  slots: readonly SlotRead[],
  current: SlotRange | null,
  index: number,
): SlotRange | null {
  if (slots[index]?.status !== 'LIVRE') return current;
  if (current && isSelected(current, index)) {
    return current.start === current.end ? null : { start: index, end: index };
  }
  const extended = current && extendTo(current, index);
  if (extended && allFree(slots, extended.start, extended.end)) return extended;
  return { start: index, end: index };
}

/** A seleção esticada até `index`, para baixo ou para cima. */
function extendTo(current: SlotRange, index: number): SlotRange {
  return index > current.end
    ? { start: current.start, end: index }
    : { start: index, end: current.end };
}

/** O clique estenderia a seleção além da duração máxima (em blocos de 30 min). */
export function wouldExceed(current: SlotRange | null, index: number, maxSlots: number): boolean {
  if (current === null || isSelected(current, index)) return false;
  const { start, end } = extendTo(current, index);
  return end - start + 1 > maxSlots;
}

export function isSelected(range: SlotRange | null, index: number): boolean {
  return range !== null && index >= range.start && index <= range.end;
}

/** Intervalo vindo da URL (`inicio`/`fim` em `HH:mm`), só se continuar livre. */
export function rangeFromTimes(
  slots: readonly SlotRead[],
  inicio: string | null,
  fim: string | null,
): SlotRange | null {
  if (!inicio || !fim) return null;
  const start = slots.findIndex((slot) => campusTime(slot.inicio) === inicio);
  const end = slots.findIndex((slot) => campusTime(slot.fim) === fim);
  if (start < 0 || end < start || !allFree(slots, start, end)) return null;
  return { start, end };
}

export interface SelectedInterval {
  /** ISO UTC, como a API devolve. */
  inicio: string;
  fim: string;
  minutes: number;
}

export function selectedInterval(
  slots: readonly SlotRead[],
  range: SlotRange | null,
): SelectedInterval | null {
  const first = range ? slots[range.start] : undefined;
  const last = range ? slots[range.end] : undefined;
  if (!first || !last) return null;
  const minutes = (Date.parse(last.fim) - Date.parse(first.inicio)) / 60_000;
  return { inicio: first.inicio, fim: last.fim, minutes };
}

/** "30 min", "1h", "1h30". */
export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
}
