import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateMedicalInfoDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  chronic_diseases?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  surgeries?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  vaccinations?: string[];

  @IsOptional()
  @IsString()
  family_history?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  medications?: string[];
}
