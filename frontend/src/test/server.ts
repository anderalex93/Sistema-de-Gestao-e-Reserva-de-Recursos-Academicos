import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { config } from '@/config';

export const API_URL = 'http://api.test/api/v1';

/**
 * Respostas padrão que sobrevivem ao `resetHandlers`: uma conta sem reservas.
 * O início chama `/reservas/minhas` em toda tela logada que abre em `/`.
 */
const emptyPage = { items: [], total: 0, page: 1, per_page: 10, total_pages: 0 };

const defaults = [
  http.get(`${config.apiUrl}/reservas/minhas`, () => HttpResponse.json(emptyPage)),
  // Regras do campus (formulário de recurso, painel da administração) e os números do painel.
  http.get(`${config.apiUrl}/config/regras`, () =>
    HttpResponse.json({
      fuso: 'America/Maceio',
      intervalo_minutos: 30,
      horarios: [1, 2, 3, 4, 5]
        .map((dia_semana) => ({ dia_semana, abertura: '08:00:00', fechamento: '21:00:00' }))
        .concat([{ dia_semana: 6, abertura: '08:00:00', fechamento: '12:00:00' }]),
      duracao_max_minutos: 240,
      antecedencia_max_dias: 14,
      limite_reservas_ativas: { ALUNO: 3, PROFESSOR: 10, ADMIN: null },
      checkin_tolerancia_min: 15,
      checkin_antecedencia_min: 15,
    }),
  ),
  http.get(`${config.apiUrl}/admin/reservas`, () => HttpResponse.json(emptyPage)),
  http.get(`${config.apiUrl}/admin/recursos`, () => HttpResponse.json(emptyPage)),
];

/** Servidor MSW compartilhado. Cada teste registra seus handlers com `server.use(...)`. */
export const server = setupServer(...defaults);
