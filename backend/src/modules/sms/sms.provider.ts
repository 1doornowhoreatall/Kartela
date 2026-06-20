export abstract class SmsProvider {
  abstract send(phone: string, message: string): Promise<{ success: boolean; external_id?: string; error?: string }>;
}
