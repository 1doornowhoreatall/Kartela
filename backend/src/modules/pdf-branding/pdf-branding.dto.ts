import { IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdatePdfBrandingDto {
  @ApiPropertyOptional({ description: 'URL of the clinic logo for PDF documents' })
  @IsOptional()
  @IsString()
  logo_url?: string | null;

  @ApiPropertyOptional({ description: 'URL of the clinic stamp/seal for PDF documents' })
  @IsOptional()
  @IsString()
  clinic_stamp_url?: string | null;

  @ApiPropertyOptional({ description: 'Primary color for PDF branding (hex)', default: '#2563eb' })
  @IsOptional()
  @IsString()
  primary_color?: string;

  @ApiPropertyOptional({ description: 'Secondary color for PDF branding (hex)', default: '#ffffff' })
  @IsOptional()
  @IsString()
  secondary_color?: string;

  @ApiPropertyOptional({ description: 'Custom header text for PDF documents' })
  @IsOptional()
  @IsString()
  pdf_header_text?: string | null;

  @ApiPropertyOptional({ description: 'Custom footer text for PDF documents' })
  @IsOptional()
  @IsString()
  pdf_footer_text?: string | null;
}

export class PdfBrandingResponseDto {
  @ApiPropertyOptional()
  logo_url!: string | null;

  @ApiPropertyOptional()
  clinic_stamp_url!: string | null;

  @ApiProperty({ default: '#2563eb' })
  primary_color!: string;

  @ApiProperty({ default: '#ffffff' })
  secondary_color!: string;

  @ApiPropertyOptional()
  pdf_header_text!: string | null;

  @ApiPropertyOptional()
  pdf_footer_text!: string | null;
}

export class UploadBrandingFileDto {
  @ApiProperty({ enum: ['logo', 'stamp'], description: 'Type of branding file' })
  @IsString()
  file_type!: 'logo' | 'stamp';
}
