export interface AbsenceDay {
  date: string;
  validated: boolean;
}

export interface AbsenceOverview {
  has_contract: boolean;
  home_office: 'Y' | 'N';
  day_week: number;
  holiday_by_year: number;
  home_office_days: AbsenceDay[];
  holiday_days: AbsenceDay[];
}

export type AbsenceKind = 'home' | 'holiday';

export interface HomeOfficeRequest {
  id_leave: number;
  id_user: number;
  first_name: string;
  last_name: string;
  date: string;
  validated_by: number | null;
  validate_date: string | null;
}

export interface HolidayRequest {
  id_holiday: number;
  id_user: number;
  first_name: string;
  last_name: string;
  start_date: string;
  end_date: string;
  validated_by: number | null;
  validate_date: string | null;
}
