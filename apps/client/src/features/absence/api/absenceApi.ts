import { request } from '@/shared/api/client';
import type {
  AbsenceOverview,
  HolidayRequest,
  HomeOfficeRequest,
} from '@/features/absence/types';

export const absenceQueryKeys = {
  all: ['absences'] as const,
  year: (year: number) => [...absenceQueryKeys.all, year] as const,
};

export const validationQueryKeys = {
  all: ['absence-validation'] as const,
  year: (year: number) => [...validationQueryKeys.all, year] as const,
};

export function fetchAbsences(year: number): Promise<AbsenceOverview> {
  return request<AbsenceOverview>(`/api/me/absences?year=${year}`);
}

export function addHomeOffice(date: string): Promise<{ date: string }> {
  return request('/api/me/home-office', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
}

export function removeHomeOffice(date: string): Promise<void> {
  return request(`/api/me/home-office/${date}`, { method: 'DELETE' });
}

export function addHoliday(date: string): Promise<{ date: string }> {
  return request('/api/me/holidays', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date }),
  });
}

export function removeHoliday(date: string): Promise<void> {
  return request(`/api/me/holidays/${date}`, { method: 'DELETE' });
}

export interface ValidationRequests {
  year: number;
  homeOffice: HomeOfficeRequest[];
  holidays: HolidayRequest[];
}

export function fetchValidationRequests(year: number): Promise<ValidationRequests> {
  return Promise.all([
    request<HomeOfficeRequest[]>(`/api/home-office/requests?year=${year}`),
    request<HolidayRequest[]>(`/api/holidays/requests?year=${year}`),
  ]).then(([homeOffice, holidays]) => ({ year, homeOffice, holidays }));
}

export function validateHomeOffice(id: number): Promise<HomeOfficeRequest> {
  return request(`/api/home-office/${id}/validate`, { method: 'POST' });
}

export function validateHoliday(id: number): Promise<HolidayRequest> {
  return request(`/api/holidays/${id}/validate`, { method: 'POST' });
}
