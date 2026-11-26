import { z } from 'zod';

import type { WeeklyHours } from '@/domain/schedule';
import type { ResourceAdminRead } from '@/lib/api/types';

/** Mesmas regras do backend (app/schemas/catalog_admin.py), para o erro aparecer antes do envio. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((value) => value || null);

export const resourceSchema = z
  .object({
    bloco_id: z
      .string()
      .min(1, 'Escolha o bloco.')
      .transform((value) => Number(value)),
    tipo: z.enum(['SALA_ESTUDO', 'LABORATORIO', 'AUDITORIO', 'EQUIPAMENTO']),
    nome: z
      .string()
      .trim()
      .min(2, 'Informe o nome, com pelo menos 2 caracteres.')
      .max(80, 'Use no máximo 80 caracteres.'),
    capacidade: z
      .string()
      .trim()
      .regex(/^\d*$/, 'Use só números.')
      .transform((value) => (value ? Number(value) : null))
      .refine((value) => value === null || (value >= 1 && value <= 1000), {
        message: 'A capacidade vai de 1 a 1000 pessoas.',
      }),
    andar: optionalText(20),
    descricao: optionalText(1000),
    caracteristica_ids: z.array(z.number()),
    /** `false`: segue o horário do campus (`horario_funcionamento: null` na API). */
    horario_proprio: z.boolean(),
    dias: z.array(z.object({ aberto: z.boolean(), abertura: z.string(), fechamento: z.string() })),
  })
  .superRefine((data, context) => {
    if (data.tipo !== 'EQUIPAMENTO' && data.capacidade === null) {
      context.addIssue({
        code: 'custom',
        path: ['capacidade'],
        message: 'Informe a capacidade. Só equipamentos ficam sem lotação.',
      });
    }
    if (!data.horario_proprio) return;
    if (!data.dias.some((day) => day.aberto)) {
      context.addIssue({
        code: 'custom',
        path: ['dias'],
        message: 'Deixe o espaço aberto em pelo menos um dia, ou volte para o horário do campus.',
      });
    }
    data.dias.forEach((day, index) => {
      if (day.aberto && day.fechamento <= day.abertura) {
        context.addIssue({
          code: 'custom',
          path: ['dias', index, 'fechamento'],
          message: 'O fechamento precisa ser depois da abertura.',
        });
      }
    });
  })
  .transform(({ horario_proprio, dias, ...resource }) => ({
    ...resource,
    horario_funcionamento: horario_proprio
      ? dias.flatMap((day, index) =>
          day.aberto
            ? [{ dia_semana: index + 1, abertura: day.abertura, fechamento: day.fechamento }]
            : [],
        )
      : null,
  }));

export const buildingSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, 'Informe o nome do bloco.')
    .max(60, 'Use no máximo 60 caracteres.'),
  descricao: optionalText(1000),
});

export const featureSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'Informe o nome, com pelo menos 2 caracteres.')
    .max(60, 'Use no máximo 60 caracteres.'),
});

export type ResourceFormInput = z.input<typeof resourceSchema>;
export type ResourceFormOutput = z.output<typeof resourceSchema>;
export type BuildingFormInput = z.input<typeof buildingSchema>;
export type BuildingFormOutput = z.output<typeof buildingSchema>;
export type FeatureForm = z.output<typeof featureSchema>;

/** Os 7 dias do formulário: o horário próprio salvo ou, para começar, o do campus. */
export function hoursFormDays(
  resource: ResourceAdminRead | null,
  campus: WeeklyHours,
): ResourceFormInput['dias'] {
  const own = resource?.horario_funcionamento;
  return Array.from({ length: 7 }, (_, index) => {
    const weekday = index + 1;
    if (own) {
      const day = own.find((item) => item.dia_semana === weekday);
      return day
        ? {
            aberto: true,
            abertura: day.abertura.slice(0, 5),
            fechamento: day.fechamento.slice(0, 5),
          }
        : { aberto: false, abertura: '08:00', fechamento: '18:00' };
    }
    const day = campus.get(weekday);
    return day
      ? { aberto: true, abertura: day.opening, fechamento: day.closing }
      : { aberto: false, abertura: '08:00', fechamento: '18:00' };
  });
}
