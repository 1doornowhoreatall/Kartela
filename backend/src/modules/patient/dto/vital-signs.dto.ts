import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class CreateVitalSignDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight_kg?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  height_cm?: number;

  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(260)
  systolic_bp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(180)
  diastolic_bp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(240)
  heart_rate?: number;

  @IsOptional()
  @IsNumber()
  @Min(25)
  @Max(45)
  body_temp_c?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  oxygen_saturation?: number;
}
