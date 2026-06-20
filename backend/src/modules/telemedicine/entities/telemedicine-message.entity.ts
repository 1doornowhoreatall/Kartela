export interface TelemedicineMessage {
  id: string;
  tenant_id: string;
  session_id: string;
  sender_id: string;
  content: string;
  file_url: string | null;
  created_at: Date;
}
