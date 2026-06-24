import { IsNotEmpty, IsEnum, IsOptional, IsString, IsEmail } from 'class-validator';

export enum DocumentType {
  INVOICE = 'invoice',
  SOAP_NOTE = 'soap_note',
  PRESCRIPTION = 'prescription',
}

export enum DeliveryChannel {
  EMAIL = 'email',
  SMS = 'sms',
  WHATSAPP = 'whatsapp',
}

export class ShareDocumentDto {
  @IsNotEmpty({ message: 'Document type is required' })
  @IsEnum(DocumentType, { message: 'Invalid document type' })
  document_type!: DocumentType;

  @IsNotEmpty({ message: 'Document ID is required' })
  @IsString()
  document_id!: string;

  @IsNotEmpty({ message: 'Delivery channel is required' })
  @IsEnum(DeliveryChannel, { message: 'Invalid delivery channel' })
  channel!: DeliveryChannel;

  @IsNotEmpty({ message: 'Recipient is required' })
  @IsString()
  recipient!: string;

  @IsOptional()
  @IsString()
  message?: string;
}
