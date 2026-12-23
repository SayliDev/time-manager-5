import type { Team } from '@/features/teams/types';
import { request } from '@/shared/api/client';

interface TeamDto {
  id_team: number;
  name: string;
  description: string | null;
  manager_ids?: number[];
  id_departement: number;
  department_name?: string | null;
  member_ids: number[];
  avg_weekly_hours: number;
  attendance_rate: number;
}

export interface CreateTeamInput {
  name: string;
  description: string;
  managerIds: string[];
  memberIds: string[];
  departmentId: string;
}

interface DepartmentDto {
  id_departement: number;
  name: string | null;
}

export const teamQueryKeys = {
  all: ['teams'] as const,
  list: () => ['teams', 'list'] as const,
};

function toTeam(team: TeamDto): Team {
  return {
    id: String(team.id_team),
    name: team.name,
    description: team.description ?? '',
    managerIds: (team.manager_ids ?? []).map(String),
    departmentId: String(team.id_departement),
    departmentName: team.department_name ?? '',
    memberIds: team.member_ids.map(String),
    avgWeeklyHours: team.avg_weekly_hours,
    attendanceRate: team.attendance_rate,
  };
}

export async function fetchTeams(): Promise<Team[]> {
  const teams = await request<TeamDto[]>('/api/teams');
  return teams.map(toTeam);
}

export async function fetchDepartments(): Promise<{ id: string; name: string }[]> {
  const departments = await request<DepartmentDto[]>('/api/departments');
  return departments.map((department) => ({
    id: String(department.id_departement),
    name: department.name ?? '',
  }));
}

function teamBody(input: CreateTeamInput) {
  return JSON.stringify({
    name: input.name,
    description: input.description,
    manager_ids: input.managerIds.map(Number),
    member_ids: input.memberIds.map(Number),
    department_id: Number(input.departmentId),
  });
}

export async function createTeam(input: CreateTeamInput): Promise<Team> {
  return toTeam(await request<TeamDto>('/api/teams', {
    method: 'POST',
    body: teamBody(input),
    headers: { 'Content-Type': 'application/json' },
  }));
}

export async function updateTeam(teamId: string, input: CreateTeamInput): Promise<Team> {
  return toTeam(await request<TeamDto>(`/api/teams/${teamId}`, {
    method: 'PUT',
    body: teamBody(input),
    headers: { 'Content-Type': 'application/json' },
  }));
}

export async function archiveTeam(teamId: string): Promise<void> {
  await request<void>(`/api/teams/${teamId}`, { method: 'DELETE' });
}
