export const CONTRACT_HOURS = [35, 20, 30, 25] as const;
export type ContractHours = (typeof CONTRACT_HOURS)[number];

export type Role = 'admin' | 'manager' | 'employee';
export type PresenceStatus =
  | 'present'
  | 'remote'
  | 'late'
  | 'pending'
  | 'absent'
  | 'off';
export type EntryStatus = 'ok' | 'late' | 'overtime' | 'missing' | 'ongoing';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: string | null;
  passwordSetAt?: string | null;
  deactivatedAt: string | null;
  // renseignés uniquement dans les données de démo.
  teamId: string | null;
  presence: PresenceStatus | null;
  weeklyHours: number | null;
  contractHours: number | null;
  teamName?: string | null;
  lastClock: string | null;
}

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  contractHours?: ContractHours;
  role: Role;
  phone: string | null;
}
