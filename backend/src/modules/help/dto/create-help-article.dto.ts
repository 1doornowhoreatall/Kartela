import { IsBoolean, IsNotEmpty, IsString, IsOptional, IsInt, Min } from 'class-validator';

export class CreateHelpArticleDto {
  @IsNotEmpty({ message: 'Title is required' })
  @IsString()
  title!: string;

  @IsNotEmpty({ message: 'Slug is required' })
  @IsString()
  slug!: string;

  @IsNotEmpty({ message: 'Content is required' })
  @IsString()
  content!: string;

  @IsNotEmpty({ message: 'Category is required' })
  @IsString()
  category!: string;

  @IsOptional()
  @IsString()
  excerpt?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  order_index?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
