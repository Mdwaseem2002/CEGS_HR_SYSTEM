// src/types/index.ts (or wherever your types are defined)
// Update the Employee interface to include phone field

export interface Employee {
  id: string;
  name: string;
  email: string;
  username: string;
  password: string;
  phone?: string; // Optional field
  department: string;
  position: string;
  salary: number;
  joinDate: string;
  role?: 'admin' | 'employee';
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  loginTime: string;
  logoutTime?: string;
  status: 'present' | 'absent' | 'late' | 'half-day';
  location: string;
  isLate: boolean;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  type: 'sick' | 'casual' | 'vacation' | 'other';
  appliedDate: string;
}