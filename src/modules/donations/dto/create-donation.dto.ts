import { IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateDonationDto {
  @IsUUID()
  streamerId: string;

  @IsInt()
  @Min(1)
  amount: number;

  @IsOptional()
  @IsIn(['RUB', 'USD', 'EUR'])
  currency?: string;

  @IsString()
  @MaxLength(50)
  donorName: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;
}
