export type EntryStatus = 'ok' | 'late' | 'overtime' | 'missing' | 'ongoing';
export type WorkMode = 'onsite' | 'remote';

export interface TimeEntry {
  id: string;
  date: string;
  arrival: string | null;
  departure: string | null;
  hours: number;
  status: EntryStatus;
  lateMinutes?: number | null;
  mode: WorkMode;
}

export interface DayHours {
  lateMinutes?: number | null;
  sessionTime?: string;
  date?: string;
  status?: EntryStatus;
  day: string;
  hours: number;
  onsite?: number;
  remote?: number;
}
