import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateDonationDto } from './dto/create-donation.dto';
import { DonationsService } from './donations.service';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

@Controller('donations')
export class DonationsController {
  constructor(private readonly donationsService: DonationsService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  create(
    @Body() dto: CreateDonationDto,
    @Request() req: { user?: { id: string } },
  ) {
    return this.donationsService.create(dto, req.user?.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.donationsService.findAll(Number(page) || 1, Number(limit) || 20);
  }

  @Get('streamer/:streamerId')
  findByStreamer(
    @Param('streamerId') streamerId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.donationsService.findByStreamer(streamerId, Number(page) || 1, Number(limit) || 20);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.donationsService.findById(id);
  }

  @Patch(':id/complete')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  complete(@Param('id') id: string) {
    return this.donationsService.complete(id);
  }

  @Patch(':id/reject')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  reject(@Param('id') id: string) {
    return this.donationsService.reject(id);
  }
}
