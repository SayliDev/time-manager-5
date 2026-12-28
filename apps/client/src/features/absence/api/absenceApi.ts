import { request } from '@/shared/api/client';
import type {
  AbsenceOverview,
  HolidayRequest,
  HomeOfficeRequest,
} from '@/features/absence/types';

/* ------------------------------------------------------------------ */
/*  Contrat de l'API (snake_case)                                      */
/* ------------------------------------------------------------------ */

interface AbsenceOverviewDto {
  has_contract: boolean;
  home_office: string;
  day_week: number;
  holiday_by_year: number;
  home_office_days: { date: string; validated: boolean }[];
  holiday_days: { date: string; validated: boolean }[];
}

interface HomeOfficeRequestDto {
  id_leave: number;
  id_user: number;
  first_name: string;
  last_name: string;
  date: string;
  validated_by: number | null;
  validate_date: string | null;
}

interface HolidayRequestDto {
  id_holiday: number;
  id_user: number;
  first_name: string;
  last_name: string;
  start_date: string;
  end_date: string;
  validated_by: number | null;
  validate_date: string | null;
}

/* ------------------------------------------------------------------ */
/*  Mapping API → domaine                                              */
/* ------------------------------------------------------------------ */

function toAbsenceOverview(dto: AbsenceOverviewDto): AbsenceOverview {
  return {
    hasContract: dto.has_contract,
    homeOfficeEnabled: (dto.home_office ?? 'N').trim().toUpperCase() === 'Y',
    dayWeek: dto.day_week,
    holidayByYear: dto.holiday_by_year,
    homeOfficeDays: dto.home_office_days,
    holidayDays: dto.holiday_days,
  };
}

function toHomeOfficeRequest(dto: HomeOfficeRequestDto): HomeOfficeRequest {
  return {
    id: dto.id_leave,
    userId: dto.id_user,
    firstName: dto.first_name,
    lastName: dto.last_name,
    date: dto.date,
    validatedBy: dto.validated_by,
    validateDate: dto.validate_date,
  };
}

function toHolidayRequest(dto: HolidayRequestDto): HolidayRequest {
  return {
    id: dto.id_holiday,
    userId: dto.id_user,
    firstName: dto.first_name,
    lastName: dto.last_name,
    startDate: dto.start_date,
    endDate: dto.end_date,
    validatedBy: dto.validated_by,
    validateDate: dto.validate_date,
  };
}

/* ------------------------------------------------------------------ */
/*  Query keys                                                         */
/* ------------------------------------------------------------------ */

export const absenceQueryKeys = {
  all: ['absences'] as const,
  year: (year: number) => [...absenceQueryKeys.all, year] as const,
};

export const validationQueryKeys = {
  all: ['absence-validation'] as const,
  year: (year: number) => [...validationQueryKeys.all, year] as const,
};

/* ------------------------------------------------------------------ */
/*  Requêtes                                                           */
/* ------------------------------------------------------------------ */

export async function fetchAbsences(year: number): Promise<AbsenceOverview> {
  const dto = await request<AbsenceOverviewDto>(`/api/me/absences?year=${year}`);
  return toAbsenceOverview(dto);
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

export async function fetchValidationRequests(year: number): Promise<ValidationRequests> {
  const [homeOfficeDtos, holidayDtos] = await Promise.all([
    request<HomeOfficeRequestDto[]>(`/api/home-office/requests?year=${year}`),
    request<HolidayRequestDto[]>(`/api/holidays/requests?year=${year}`),
  ]);
  return {
    year,
    homeOffice: homeOfficeDtos.map(toHomeOfficeRequest),
    holidays: holidayDtos.map(toHolidayRequest),
  };
}

export function validateHomeOffice(id: number): Promise<HomeOfficeRequest> {
  return request<HomeOfficeRequestDto>(`/api/home-office/${id}/validate`, {
    method: 'POST',
  }).then(toHomeOfficeRequest);
}

export function validateHoliday(id: number): Promise<HolidayRequest> {
  return request<HolidayRequestDto>(`/api/holidays/${id}/validate`, {
    method: 'POST',
  }).then(toHolidayRequest);
}

export function rejectHomeOffice(id: number): Promise<void> {
  return request(`/api/home-office/${id}/reject`, { method: 'DELETE' });
}

export function rejectHoliday(id: number): Promise<void> {
  return request(`/api/holidays/${id}/reject`, { method: 'DELETE' });
}
