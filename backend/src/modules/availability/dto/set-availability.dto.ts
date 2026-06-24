import { IsNotEmpty, IsInt, Min, Max, Matches, IsBoolean, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class SetAvailabilityDto {
  @IsNotEmpty({ message: 'Doctor ID is required' })
  doctor_id!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeeklyScheduleDto)
  schedules!: WeeklyScheduleDto[];
}

export class WeeklyScheduleDto {
  @IsInt()
  @Min(0)
  @Max(6)
  day_of_week!: number;

  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'start_time must be in HH:MM 24h format' })
  start_time!: string;

  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'end_time must be in HH:MM 24h format' })
  end_time!: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
