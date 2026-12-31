export interface Team {
  id: string;
  name: string;
  description: string;
  managerIds: string[];
  departmentId: string;
  departmentName: string;
  memberIds: string[];
  avgWeeklyHours: number;
  attendanceRate: number;
}
