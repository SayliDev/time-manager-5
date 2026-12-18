import type { Team } from '@/features/teams/types';
import { request } from '@/shared/api/client';

interface TeamDto {
  id_team: number;
  name: string;
  description: string | null;
  id_manager: number;
  member_ids: number[];
  avg_weekly_hours: number;
  attendance_rate: number;
}

export const teamsQueryKeys = {
  all: ['teams'] as const,
  list: () => [...teamsQueryKeys.all, 'list'] as const,
};

export async function fetchTeams(): Promise<Team[]> {
  const teams = await request<TeamDto[]>('/api/teams');
  return teams.map((team) => ({
    id: String(team.id_team),
    name: team.name,
    description: team.description ?? '',
    managerId: String(team.id_manager),
    memberIds: team.member_ids.map(String),
    avgWeeklyHours: team.avg_weekly_hours,
    attendanceRate: team.attendance_rate,
  }));
}
