import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ReopenLabResultDto {
  @IsNotEmpty({ message: 'Reopen reason is required' })
  @IsString()
  @MaxLength(1000)
  reason!: string;
}
