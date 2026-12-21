import { request } from '@/shared/api/client';
import type { Team } from '@/features/teams/types';

interface TeamDto {
  id_team: number;
  name: string;
  description: string | null;
  id_manager: number;
  manager_ids?: number[];
  member_ids: number[];
  department_name: string | null;
  avg_weekly_hours: number;
  attendance_rate: number;
}

export interface CreateTeamInput {
  name: string;
  description: string;
  managerId: string;
  managerIds: string[];
  memberIds: string[];
  departmentId: string;
}

export interface Department {
  id: string;
  name: string;
}

export const teamQueryKeys = { all: ['teams'] as const };

interface DepartmentDto {
  id_departement: number;
  name: string | null;
}

export async function fetchDepartments(): Promise<Department[]> {
  const departments = await request<DepartmentDto[]>('/api/departments');
  return departments.map((department) => ({
    id: String(department.id_departement),
    name: department.name ?? '',
  }));
}

function toTeam(dto: TeamDto): Team {
  return {
    id: String(dto.id_team),
    name: dto.name,
    description: dto.description ?? '',
    managerId: String(dto.id_manager),
    managerIds: (dto.manager_ids?.length ? dto.manager_ids : [dto.id_manager]).map(
      String,
    ),
    memberIds: dto.member_ids.map(String),
    departmentName: dto.department_name ?? '',
    avgWeeklyHours: dto.avg_weekly_hours,
    attendanceRate: dto.attendance_rate,
  };
}

export async function fetchTeams(): Promise<Team[]> {
  return (await request<TeamDto[]>('/api/teams')).map(toTeam);
}

export async function createTeam(input: CreateTeamInput): Promise<Team> {
  const dto = await request<TeamDto>('/api/teams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      description: input.description || null,
      id_manager: Number(input.managerId),
      manager_ids: input.managerIds.map(Number),
      id_departement: Number(input.departmentId),
      member_ids: input.memberIds.map(Number),
    }),
  });
  return toTeam(dto);
}

export async function updateTeam(
  teamId: string,
  input: CreateTeamInput,
): Promise<void> {
  await request<void>(`/api/teams/${encodeURIComponent(teamId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: input.name,
      description: input.description || null,
      id_departement: Number(input.departmentId),
      member_ids: input.memberIds.map(Number),
    }),
  });
}

export async function archiveTeam(teamId: string): Promise<void> {
  await request<void>(`/api/teams/${encodeURIComponent(teamId)}`, {
    method: 'DELETE',
  });
}
