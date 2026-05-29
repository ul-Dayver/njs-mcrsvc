import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DonationStatus } from '~/generated/prisma/enums';
import { PrismaService } from '~/src/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { CreateDonationDto } from './dto/create-donation.dto';

@Injectable()
export class DonationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateDonationDto, donorId?: string) {
    await this.usersService.findById(dto.streamerId);

    const donation = await this.prisma.donation.create({
      data: {
        amount: dto.amount,
        currency: dto.currency ?? 'RUB',
        message: dto.message,
        donorName: dto.donorName,
        streamerId: dto.streamerId,
        donorId: donorId ?? null,
      },
    });
    this.eventEmitter.emit('donation.created', donation);
    return donation;
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.donation.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.donation.count(),
    ]);
    return { data, total, page, limit };
  }

  async findByStreamer(streamerId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = { streamerId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.donation.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      this.prisma.donation.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findById(id: string) {
    const donation = await this.prisma.donation.findUnique({ where: { id } });
    if (!donation) throw new NotFoundException(`Donation ${id} not found`);
    return donation;
  }

  async complete(id: string) {
    const existing = await this.findById(id);
    if (existing.status !== DonationStatus.PENDING) {
      throw new BadRequestException('Only PENDING donations can be completed');
    }
    const donation = await this.prisma.donation.update({ where: { id }, data: { status: DonationStatus.COMPLETED } });
    this.eventEmitter.emit('donation.completed', donation);
    return donation;
  }

  async reject(id: string) {
    const existing = await this.findById(id);
    if (existing.status !== DonationStatus.PENDING) {
      throw new BadRequestException('Only PENDING donations can be rejected');
    }
    const donation = await this.prisma.donation.update({ where: { id }, data: { status: DonationStatus.REJECTED } });
    this.eventEmitter.emit('donation.rejected', donation);
    return donation;
  }
}
