import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router';

import { AvailabilitySection } from '@/components/availability/AvailabilitySection';
import { FeatureChips } from '@/components/catalog/FeatureChips';
import { DetailList, type DetailItem } from '@/components/DetailList';
import { LoadError } from '@/components/LoadError';
import { PageHeader } from '@/components/PageHeader';
import { capacityLabel, resourceTypeLabels } from '@/domain/resource-types';
import { activeLimitFor } from '@/domain/rules';
import {
  intersectHours,
  weeklyHoursFrom,
  weeklyHoursSummary,
  type WeeklyHours,
} from '@/domain/schedule';
import { useAuth } from '@/hooks/useAuth';
import { useAvailabilityDate } from '@/hooks/useAvailabilityDay';
import { useAvailability, useResource } from '@/hooks/useCatalog';
import { useMyReservations } from '@/hooks/useReservations';
import { useRules } from '@/hooks/useRules';
import { ApiError } from '@/lib/api/api-error';
import type { SelectedInterval } from '@/domain/slot-selection';
import type { ResourceRead } from '@/lib/api/types';
import { loadFailure } from '@/lib/load-failure';
import { paths } from '@/router/paths';

// O diálogo traz o formulário (react-hook-form e zod): fica fora do carregamento da grade.
const loadReservationDialog = () => import('@/components/reservation/ReservationDialog');
const ReservationDialog = lazy(() =>
  loadReservationDialog().then((module) => ({ default: module.ReservationDialog })),
);

/** Aparece com o primeiro horário escolhido e já baixa o diálogo, que fica pronto para o clique. */
function ReserveButton({ onClick }: { onClick: () => void }) {
  useEffect(() => {
    void loadReservationDialog();
  }, []);
  return (
    <Button variant="contained" onClick={onClick}>
      Reservar este horário
    </Button>
  );
}

const panelSx = {
  border: 1,
  borderColor: 'divider',
  backgroundColor: 'background.paper',
  p: 3,
  maxWidth: 720,
} as const;

function details(resource: ResourceRead, campus: WeeklyHours): DetailItem[] {
  const capacity = capacityLabel(resource);
  const own = resource.horario_funcionamento;
  return [
    { label: 'Tipo', value: resourceTypeLabels[resource.tipo] },
    { label: 'Bloco', value: resource.bloco.nome },
    ...(resource.bloco.descricao
      ? [{ label: 'Sobre o bloco', value: resource.bloco.descricao }]
      : []),
    ...(resource.andar ? [{ label: 'Andar', value: resource.andar }] : []),
    ...(capacity ? [{ label: 'Capacidade', value: capacity }] : []),
    // Só aparece quando difere do campus: os demais espaços seguem o horário geral.
    ...(own
      ? [
          {
            label: 'Horário deste espaço',
            value: weeklyHoursSummary(intersectHours(campus, weeklyHoursFrom({ horarios: own }))),
          },
        ]
      : []),
    {
      label: 'Características',
      value:
        resource.caracteristicas.length > 0 ? (
          <FeatureChips features={resource.caracteristicas} label="Características" />
        ) : (
          'Nenhuma informada'
        ),
    },
  ];
}

function NotFound() {
  return (
    <>
      <PageHeader
        title="Recurso não encontrado"
        description="Este recurso não existe ou foi desativado pela administração."
        breadcrumbs={[{ label: 'Reservar', to: paths.reserve }, { label: 'Não encontrado' }]}
      />
      <Button component={RouterLink} to={paths.reserve} variant="contained">
        Ver todos os recursos
      </Button>
    </>
  );
}

function ResourceSkeleton() {
  return (
    <Stack spacing={1.5} aria-busy="true" aria-label="Carregando recurso">
      <Skeleton variant="rectangular" width={180} height={20} />
      <Skeleton variant="rectangular" width={320} height={40} />
      <Skeleton variant="rectangular" height={220} sx={{ mt: 2, maxWidth: 720 }} />
    </Stack>
  );
}

export default function ResourcePage() {
  const { id = '' } = useParams();
  const resourceId = Number(id);
  const query = useResource(resourceId);
  // A grade começa a carregar junto com o recurso, em vez de esperar o cabeçalho (RNF02).
  useAvailability(resourceId, useAvailabilityDate());
  const failure = loadFailure(query);
  const { user } = useAuth();
  const rules = useRules();
  const upcoming = useMyReservations({ escopo: 'proximas', page: 1, per_page: 1 });
  const limit = user ? activeLimitFor(rules, user.perfil) : null;
  const active = upcoming.data?.total ?? 0;
  // Avisa antes de chamar a API; o back continua sendo quem garante a regra (#28).
  const atLimit = limit !== null && active >= limit;
  const [pending, setPending] = useState<{
    interval: SelectedInterval;
    date: string;
    clearSelection: () => void;
  } | null>(null);

  const notFound =
    !Number.isInteger(resourceId) ||
    resourceId <= 0 ||
    (failure !== null && ApiError.from(failure).status === 404);
  if (notFound) return <NotFound />;

  if (failure) {
    return (
      <>
        <PageHeader
          title="Recurso"
          breadcrumbs={[{ label: 'Reservar', to: paths.reserve }, { label: 'Recurso' }]}
        />
        <LoadError error={failure} onRetry={() => void query.refetch()} />
      </>
    );
  }

  const resource = query.data;
  if (!resource) return <ResourceSkeleton />;

  return (
    <>
      <PageHeader
        title={resource.nome}
        overline={resourceTypeLabels[resource.tipo]}
        breadcrumbs={[
          { label: 'Reservar', to: paths.reserve },
          { label: resource.bloco.nome },
          { label: resource.nome },
        ]}
      />
      <Stack spacing={3}>
        <Box sx={panelSx}>
          <DetailList items={details(resource, rules.weeklyHours)} />
          {resource.descricao && (
            <Typography sx={{ mt: 2.5, maxWidth: '65ch' }}>{resource.descricao}</Typography>
          )}
        </Box>
        <AvailabilitySection
          resourceId={resource.id}
          resourceName={resource.nome}
          renderActions={(interval, date, clearSelection) =>
            atLimit ? (
              <Typography sx={{ maxWidth: '40ch' }}>
                Você já tem {active} reservas ativas, o limite do seu perfil.{' '}
                <Link component={RouterLink} to={paths.myReservations}>
                  Ver minhas reservas
                </Link>
              </Typography>
            ) : (
              <ReserveButton onClick={() => setPending({ interval, date, clearSelection })} />
            )
          }
        />
        <Suspense fallback={null}>
          {pending && (
            <ReservationDialog
              open
              resource={resource}
              date={pending.date}
              interval={pending.interval}
              onClose={() => setPending(null)}
              onConflict={pending.clearSelection}
            />
          )}
        </Suspense>
      </Stack>
    </>
  );
}
