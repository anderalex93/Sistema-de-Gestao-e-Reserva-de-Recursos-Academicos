import AddSharp from '@mui/icons-material/AddSharp';
import ApartmentSharp from '@mui/icons-material/ApartmentSharp';
import ChevronRightSharp from '@mui/icons-material/ChevronRightSharp';
import EventNoteSharp from '@mui/icons-material/EventNoteSharp';
import InsightsSharp from '@mui/icons-material/InsightsSharp';
import MeetingRoomSharp from '@mui/icons-material/MeetingRoomSharp';
import PeopleSharp from '@mui/icons-material/PeopleSharp';
import ScheduleSharp from '@mui/icons-material/ScheduleSharp';
import type { SvgIconComponent } from '@mui/icons-material';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';

import { PageHeader } from '@/components/PageHeader';
import { campusToday, hoursOn } from '@/domain/schedule';
import { durationLabel } from '@/domain/slot-selection';
import { useAdminAgenda } from '@/hooks/useAdminAgenda';
import { useAdminResources } from '@/hooks/useAdminCatalog';
import { useRules } from '@/hooks/useRules';
import { paths } from '@/router/paths';
import { colors, fonts } from '@/theme/tokens';

interface Section {
  title: string;
  description: string;
  to: string;
  icon: SvgIconComponent;
  /** Situação atual, em uma linha ("12 reservas hoje"). */
  status?: string | undefined;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Números do painel: cada um é uma consulta de uma linha, e a página funciona sem eles. */
function useHubStatus() {
  const today = campusToday();
  const rules = useRules();
  const agenda = useAdminAgenda({ data: today, page: 1, per_page: 1 });
  const resources = useAdminResources({ page: 1, per_page: 1, ativo: true });
  const hours = hoursOn(today, rules.weeklyHours);
  return {
    agenda: agenda.data && plural(agenda.data.total, 'reserva hoje', 'reservas hoje'),
    resources: resources.data && plural(resources.data.total, 'espaço ativo', 'espaços ativos'),
    hours: `Hoje: ${hours ? `${hours.opening} às ${hours.closing}` : 'fechado'} · até ${durationLabel(rules.maxMinutes)} por reserva`,
  };
}

function SectionLink({ section }: { section: Section }) {
  const Icon = section.icon;
  return (
    <Box component="li" sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Box
        component={RouterLink}
        to={section.to}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr) auto',
          alignItems: 'center',
          columnGap: 2,
          px: { xs: 1.5, md: 2 },
          py: 2,
          color: 'text.primary',
          textDecoration: 'none',
          '&:hover': { backgroundColor: colors.primaryTint },
          '&:hover .titulo': { color: colors.primary, textDecoration: 'underline' },
        }}
      >
        <Icon aria-hidden sx={{ color: colors.primary, fontSize: 28 }} />
        <Box>
          <Typography className="titulo" variant="h3" component="h3">
            {section.title}
          </Typography>
          <Typography color="text.secondary">{section.description}</Typography>
          {section.status && (
            <Typography
              sx={{ mt: 0.5, fontFamily: fonts.data, fontSize: '0.875rem', fontWeight: 500 }}
            >
              {section.status}
            </Typography>
          )}
        </Box>
        <ChevronRightSharp aria-hidden />
      </Box>
    </Box>
  );
}

function Group({
  number,
  title,
  sections,
}: {
  number: string;
  title: string;
  sections: Section[];
}) {
  const id = `grupo-${number}`;
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 4 }}>
      <Typography
        id={id}
        variant="h2"
        sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, fontSize: '1.25rem', mb: 1 }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{ fontFamily: fonts.data, fontSize: '0.875rem', color: colors.inkMuted }}
        >
          {number}
        </Box>
        {title}
      </Typography>
      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          borderTop: 1,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        }}
      >
        {sections.map((section) => (
          <SectionLink key={section.to} section={section} />
        ))}
      </Box>
    </Box>
  );
}

export default function AdminPage() {
  const status = useHubStatus();

  return (
    <>
      <PageHeader
        title="Administração"
        description="Escolha o que você quer fazer. Os atalhos levam direto às tarefas mais comuns."
      />

      <Box component="nav" aria-label="Atalhos" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button
          component={RouterLink}
          to={paths.adminAgenda}
          variant="contained"
          startIcon={<EventNoteSharp />}
        >
          Ver a agenda de hoje
        </Button>
        <Button
          component={RouterLink}
          to={`${paths.adminResources}?novo=1`}
          variant="outlined"
          startIcon={<AddSharp />}
        >
          Cadastrar sala ou equipamento
        </Button>
        <Button
          component={RouterLink}
          to={paths.adminSettings}
          variant="outlined"
          startIcon={<ScheduleSharp />}
        >
          Mudar horário de funcionamento
        </Button>
      </Box>

      <Group
        number="01"
        title="Hoje no campus"
        sections={[
          {
            title: 'Agenda do dia',
            description: 'Quem reservou cada sala hoje. Cancele com um motivo quando precisar.',
            to: paths.adminAgenda,
            icon: EventNoteSharp,
            status: status.agenda,
          },
          {
            title: 'Ocupação',
            description:
              'Quanto cada espaço é usado, comparecimento pelo check-in e relatório em CSV.',
            to: paths.adminOccupancy,
            icon: InsightsSharp,
          },
        ]}
      />

      <Group
        number="02"
        title="Espaços e horários"
        sections={[
          {
            title: 'Salas e equipamentos',
            description:
              'Cadastre, edite ou desative salas, laboratórios, auditórios e equipamentos. Defina um horário próprio e imprima o QR da porta.',
            to: paths.adminResources,
            icon: MeetingRoomSharp,
            status: status.resources,
          },
          {
            title: 'Horários e regras',
            description:
              'Quando o campus abre em cada dia, duração máxima, antecedência e prazo do check-in. Vale para todos os espaços sem horário próprio.',
            to: paths.adminSettings,
            icon: ScheduleSharp,
            status: status.hours,
          },
          {
            title: 'Blocos e características',
            description:
              'Prédios do campus e itens como projetor e ar-condicionado, usados nos filtros da busca.',
            to: paths.adminBuildings,
            icon: ApartmentSharp,
          },
        ]}
      />

      <Group
        number="03"
        title="Pessoas"
        sections={[
          {
            title: 'Usuários',
            description:
              'Crie contas, mude o perfil entre aluno, professor e administração e desative acessos.',
            to: paths.adminUsers,
            icon: PeopleSharp,
          },
        ]}
      />
    </>
  );
}
