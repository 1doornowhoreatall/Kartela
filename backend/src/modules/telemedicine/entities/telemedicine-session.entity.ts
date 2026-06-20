export interface TelemedicineSession {
  id: string;
  tenant_id: string;
  appointment_id: string;
  room_name: string;
  token: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
