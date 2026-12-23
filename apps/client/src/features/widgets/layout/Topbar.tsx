import {
  Bars,
  Bell,
  Calendar,
  CircleCheck,
  Clock,
  Magnifier,
  TriangleExclamation,
} from '@gravity-ui/icons';
import {
  Badge,
  Breadcrumbs,
  Button,
  Description,
  Dropdown,
  Header,
  Kbd,
  Label,
} from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  absenceQueryKeys,
  fetchAbsences,
} from '@/features/absence/api/absenceApi';
import {
  useValidationRequests,
  validationRows,
} from '@/features/absence/hooks/useValidations';
import {
  nextWeekStart,
  weekdayCount,
  weekStart,
} from '@/features/absence/lib/dates';
import type { AbsenceOverview } from '@/features/absence/types';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { SearchModal } from '@/features/search/components/SearchDialog';
import { isManagerRole } from '@/features/users/lib/names';
import { ThemeToggle } from '@/theme/ThemeToggle';
import { appPath, pageTitles } from './nav';

const STATIC_UNREAD = 3;

function homeOfficeToChoose(
  overview: AbsenceOverview | undefined,
  week: string,
): number {
  if (
    !overview?.has_contract ||
    overview.home_office !== 'Y' ||
    overview.day_week <= 0
  ) {
    return 0;
  }
  const selected = weekdayCount(
    overview.home_office_days.map((day) => day.date),
    (iso) => weekStart(iso) === week,
  );
  return Math.max(0, overview.day_week - selected);
}

interface TopbarProps {
  onOpenMenu: () => void;
}

export function Topbar({ onOpenMenu }: TopbarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const title = pageTitles[pathname] ?? 'Page';
  const [isOpen, setIsOpen] = useState(false);
  const session = useCurrentUser();
  const manager = Boolean(session.data && isManagerRole(session.data.role));
  const year = new Date().getFullYear();
  const validationQueries = useValidationRequests([year, year + 1], manager);
  const pendingRequests = validationRows(validationQueries);
  const pendingCount =
    pendingRequests.homeOffice.filter((row) => row.validated_by == null).length +
    pendingRequests.holidays.filter((row) => row.validated_by == null).length;
  const nextWeek = nextWeekStart();
  const nextWeekYear = Number(nextWeek.slice(0, 4));
  const nextWeekAbsences = useQuery({
    queryKey: absenceQueryKeys.year(nextWeekYear),
    queryFn: () => fetchAbsences(nextWeekYear),
    enabled: Boolean(session.data),
  });
  const homeToChoose = homeOfficeToChoose(nextWeekAbsences.data, nextWeek);
  const unread =
    STATIC_UNREAD + (pendingCount > 0 ? 1 : 0) + (homeToChoose > 0 ? 1 : 0);
  const homeLabel =
    homeToChoose === 1
      ? '1 jour de télétravail à choisir'
      : `${homeToChoose} jours de télétravail à choisir`;
  const validationLabel =
    pendingCount === 1
      ? '1 demande à valider'
      : `${pendingCount} demandes à valider`;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <header className='sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-separator bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8'>
        <Button
          isIconOnly
          aria-label='Ouvrir le menu'
          className='lg:hidden'
          size='sm'
          variant='ghost'
          onPress={onOpenMenu}
        >
          <Bars />
        </Button>

        <Breadcrumbs className='hidden sm:flex'>
          <Breadcrumbs.Item href='/'>Time Manager</Breadcrumbs.Item>
          <Breadcrumbs.Item>{title}</Breadcrumbs.Item>
        </Breadcrumbs>
        <p className='truncate text-sm font-semibold sm:hidden'>{title}</p>

        <div className='ml-auto flex items-center gap-1.5'>
          <button
            aria-label='Ouvrir la recherche'
            className='hidden h-9 w-72 cursor-pointer items-center gap-2 rounded-lg border border-transparent bg-default px-3 text-left text-sm text-muted transition-colors hover:bg-default/80 md:flex'
            type='button'
            onClick={() => setIsOpen(true)}
          >
            <Magnifier className='size-4 shrink-0' />
            <span className='min-w-0 flex-1 truncate'>
              Rechercher un employé, une équipe…
            </span>
            <Kbd className='shrink-0' variant='light'>
              <Kbd.Abbr keyValue='command' />
              <Kbd.Content>K</Kbd.Content>
            </Kbd>
          </button>

          <ThemeToggle />

          <Dropdown>
            <Badge.Anchor>
              <Button
                isIconOnly
                aria-label={`Notifications (${unread} non lues)`}
                size='sm'
                variant='ghost'
              >
                <Bell />
              </Button>
              <Badge color='danger' size='sm'>
                {unread}
              </Badge>
            </Badge.Anchor>
            <Dropdown.Popover className='min-w-[320px]'>
              <Dropdown.Menu
                aria-label='Notifications'
                onAction={(key) => {
                  if (key === 'validation' || key === 'home-next-week') {
                    navigate(appPath('/absence'));
                  }
                }}
              >
                <Dropdown.Section>
                  <Header>Notifications</Header>
                  {pendingCount > 0 ? (
                    <Dropdown.Item id='validation' textValue={validationLabel}>
                      <CircleCheck className='mt-0.5 size-4 shrink-0 text-accent' />
                      <div className='flex flex-col'>
                        <Label>{validationLabel}</Label>
                        <Description>Télétravail et congés de l'équipe</Description>
                      </div>
                    </Dropdown.Item>
                  ) : null}
                  {homeToChoose > 0 ? (
                    <Dropdown.Item id='home-next-week' textValue={homeLabel}>
                      <Calendar className='mt-0.5 size-4 shrink-0 text-accent' />
                      <div className='flex flex-col'>
                        <Label>{homeLabel}</Label>
                        <Description>Semaine prochaine</Description>
                      </div>
                    </Dropdown.Item>
                  ) : null}
                  <Dropdown.Item id='n1' textValue='Retard détecté'>
                    <TriangleExclamation className='mt-0.5 size-4 shrink-0 text-warning' />
                    <div className='flex flex-col'>
                      <Label>Retard détecté</Label>
                      <Description>Sara Moreau — arrivée à 09:41</Description>
                    </div>
                  </Dropdown.Item>
                  <Dropdown.Item id='n2' textValue='Pointage manquant'>
                    <Clock className='mt-0.5 size-4 shrink-0 text-danger' />
                    <div className='flex flex-col'>
                      <Label>Pointage manquant</Label>
                      <Description>
                        Hugo Lefèvre — aucun pointage depuis 2 jours
                      </Description>
                    </div>
                  </Dropdown.Item>
                  <Dropdown.Item id='n3' textValue='Rapport prêt'>
                    <CircleCheck className='mt-0.5 size-4 shrink-0 text-success' />
                    <div className='flex flex-col'>
                      <Label>Rapport hebdomadaire prêt</Label>
                      <Description>
                        Les KPIs de la semaine sont disponibles
                      </Description>
                    </div>
                  </Dropdown.Item>
                </Dropdown.Section>
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>
      </header>
      <SearchModal isOpen={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
