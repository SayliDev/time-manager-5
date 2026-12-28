export interface AbsenceDay {
  date: string;
  validated: boolean;
}

export interface AbsenceOverview {
  hasContract: boolean;
  homeOfficeEnabled: boolean;
  dayWeek: number;
  holidayByYear: number;
  homeOfficeDays: AbsenceDay[];
  holidayDays: AbsenceDay[];
}

export type AbsenceKind = 'home' | 'holiday';

export interface HomeOfficeRequest {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  date: string;
  validatedBy: number | null;
  validateDate: string | null;
}

export interface HolidayRequest {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  startDate: string;
  endDate: string;
  validatedBy: number | null;
  validateDate: string | null;
}
