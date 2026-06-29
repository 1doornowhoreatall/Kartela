export class DocumentResponseDto {
  id!: string;
  file_name!: string;
  mime_type!: string;
  file_size!: number;
  category!: string;
  patient_id!: string;
  uploaded_at!: Date;
  url!: string;
}
