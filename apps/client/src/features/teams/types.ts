export interface Team {
  id: string;
  name: string;
  description: string;
  managerId: string;
  managerIds: string[];
  memberIds: string[];
  departmentName: string;
  avgWeeklyHours: number;
  attendanceRate: number;
}
