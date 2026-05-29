import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';

@Module({
  imports: [UsersModule],
  controllers: [DonationsController],
  providers: [DonationsService],
})
export class DonationsModule {}
