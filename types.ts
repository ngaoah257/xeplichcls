
export enum TestType {
  CT = 'CLVT (CT-Scan)',
  MRI = 'Cộng hưởng từ (MRI)',
  ENDOSCOPY = 'Nội soi tiêu hóa',
  SCINTIGRAPHY = 'Xạ hình',
  BRONCHOSCOPY = 'Nội soi phế quản',
  BIOPSY = 'Sinh thiết'
}

export enum OrderStatus {
  PENDING = 'Chờ tiếp nhận',
  SCHEDULED = 'Đã xếp lịch',
  COMPLETED = 'Đã thực hiện',
  CANCELLED = 'Đã hủy'
}

export enum UrgencyLevel {
  NORMAL = 'Thường',
  URGENT = 'Cấp cứu',
  VERY_URGENT = 'Tối khẩn'
}

export type Role = 'admin' | 'doctor' | 'radiology' | 'yhhn' | 'settings' | 'nspq';

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  email?: string;
  department?: string;
  cchn?: string;
  phone?: string;
  isApproved?: boolean;
}

export interface OrderLog {
  id: string;
  order_id: string;
  action: string;
  changed_by: string;
  created_at: string;
  details: string;
}

export interface CLSOrder {
  id: string;
  patientName: string;
  patientId: string;
  doctorId: string; // ID của bác sĩ tạo chỉ định
  doctorName: string;
  testType: TestType;
  clinicalDiagnosis: string;
  urgency: UrgencyLevel;
  createdAt: string;
  status: OrderStatus;
  scheduledTime?: string;
  roomNumber?: string;
  departmentName?: string;
  notes?: string;
  logs?: OrderLog[];
}

export interface RoomConfig {
  id: string;
  name: string;
  department: string;
  testType: TestType;
  maxCapacityPerHour: number;
}

export interface SystemSettings {
  maxCapacityPerHour: number; // Global fallback
  rooms: RoomConfig[];
  enabledAI: boolean;
  autoTriage: boolean;
  hospitalName: string;
  allowedTestTypes: TestType[];
}
