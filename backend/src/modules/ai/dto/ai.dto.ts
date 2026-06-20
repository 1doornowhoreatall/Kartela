import { IsString, IsOptional, IsIn, IsArray, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TranslateDto {
  @ApiProperty({ description: 'Text to translate' })
  @IsString()
  @MinLength(1)
  text!: string;

  @ApiProperty({ enum: ['sq', 'en'], description: 'Target language' })
  @IsString()
  @IsIn(['sq', 'en'])
  target_lang!: 'sq' | 'en';

  @ApiPropertyOptional({ description: 'Patient name for de-identification' })
  @IsOptional()
  @IsString()
  patient_name?: string;

  @ApiPropertyOptional({ description: 'National ID for de-identification' })
  @IsOptional()
  @IsString()
  national_id?: string;

  @ApiPropertyOptional({ description: 'Phone for de-identification' })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class GenerateSoapDto {
  @ApiProperty({ description: 'Bullet points to generate SOAP note from' })
  @IsString()
  @MinLength(1)
  bullet_points!: string;
}

export class CheckPrescriptionsDto {
  @ApiProperty({ description: 'List of medications to check for interactions', type: [String] })
  @IsArray()
  @IsString({ each: true })
  medications!: string[];
}
