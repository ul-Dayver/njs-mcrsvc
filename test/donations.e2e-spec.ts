import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const STREAMER = {
  email: 'streamer@example.com',
  password: 'password123',
  nickname: 'streamer1',
};

const DONOR = {
  email: 'donor@example.com',
  password: 'password123',
  nickname: 'donor1',
};

describe('Donations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let streamerId: string;
  let streamerToken: string;
  let donorToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    await cleanupTestUsers();

    const streamerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send(STREAMER);
    streamerId = streamerRes.body.user?.id;
    streamerToken = streamerRes.body.accessToken;

    if (!streamerId) {
      const me = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${streamerToken}`);
      streamerId = me.body.id;
    }

    const donorRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send(DONOR);
    donorToken = donorRes.body.accessToken;
  });

  afterAll(async () => {
    await cleanupTestUsers();
    await app.close();
  });

  beforeEach(async () => {
    await prisma.donation.deleteMany({
      where: { streamerId },
    });
  });

  async function cleanupTestUsers() {
    await prisma.donation.deleteMany({
      where: {
        OR: [
          { streamer: { email: STREAMER.email } },
          { donor: { email: DONOR.email } },
        ],
      },
    });
    await prisma.refreshToken.deleteMany({
      where: { user: { email: { in: [STREAMER.email, DONOR.email] } } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [STREAMER.email, DONOR.email] } },
    });
  }

  const donation = () => ({
    streamerId,
    amount: 10000,
    donorName: 'Аноним',
    message: 'Привет стример!',
  });

  // ─── Create ──────────────────────────────────────────────────────────────────

  describe('POST /donations', () => {
    it('201: анонимный донат без токена', async () => {
      const res = await request(app.getHttpServer())
        .post('/donations')
        .send(donation())
        .expect(201);

      expect(res.body.amount).toBe(10000);
      expect(res.body.status).toBe('PENDING');
      expect(res.body.donorId).toBeNull();
    });

    it('201: авторизованный донат сохраняет donorId', async () => {
      const res = await request(app.getHttpServer())
        .post('/donations')
        .set('Authorization', `Bearer ${donorToken}`)
        .send(donation())
        .expect(201);

      expect(res.body.donorId).not.toBeNull();
    });

    it('404: несуществующий streamerId', async () => {
      await request(app.getHttpServer())
        .post('/donations')
        .send({ ...donation(), streamerId: '00000000-0000-0000-0000-000000000000' })
        .expect(404);
    });

    it('400: amount = 0', async () => {
      await request(app.getHttpServer())
        .post('/donations')
        .send({ ...donation(), amount: 0 })
        .expect(400);
    });

    it('400: отрицательный amount', async () => {
      await request(app.getHttpServer())
        .post('/donations')
        .send({ ...donation(), amount: -100 })
        .expect(400);
    });

    it('400: отсутствует donorName', async () => {
      const { donorName: _, ...withoutName } = donation();
      await request(app.getHttpServer())
        .post('/donations')
        .send(withoutName)
        .expect(400);
    });

    it('400: невалидная валюта', async () => {
      await request(app.getHttpServer())
        .post('/donations')
        .send({ ...donation(), currency: 'BTC' })
        .expect(400);
    });
  });

  // ─── findByStreamer ───────────────────────────────────────────────────────────

  describe('GET /donations/streamer/:streamerId', () => {
    beforeEach(async () => {
      await request(app.getHttpServer()).post('/donations').send(donation());
      await request(app.getHttpServer()).post('/donations').send(donation());
    });

    it('200: возвращает список донатов стримера', async () => {
      const res = await request(app.getHttpServer())
        .get(`/donations/streamer/${streamerId}`)
        .expect(200);

      expect(res.body.total).toBe(2);
      expect(res.body.data).toHaveLength(2);
    });

    it('200: пустой список для неизвестного стримера', async () => {
      const res = await request(app.getHttpServer())
        .get('/donations/streamer/00000000-0000-0000-0000-000000000000')
        .expect(200);

      expect(res.body.total).toBe(0);
    });
  });

  // ─── complete ────────────────────────────────────────────────────────────────

  describe('PATCH /donations/:id/complete', () => {
    let donationId: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer()).post('/donations').send(donation());
      donationId = res.body.id;
    });

    it('200: статус становится COMPLETED', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/donations/${donationId}/complete`)
        .set('Authorization', `Bearer ${streamerToken}`)
        .expect(200);

      expect(res.body.status).toBe('COMPLETED');
    });

    it('400: повторное complete уже завершённого доната', async () => {
      await request(app.getHttpServer())
        .patch(`/donations/${donationId}/complete`)
        .set('Authorization', `Bearer ${streamerToken}`);

      await request(app.getHttpServer())
        .patch(`/donations/${donationId}/complete`)
        .set('Authorization', `Bearer ${streamerToken}`)
        .expect(400);
    });

    it('401: без токена', async () => {
      await request(app.getHttpServer())
        .patch(`/donations/${donationId}/complete`)
        .expect(401);
    });
  });

  // ─── reject ──────────────────────────────────────────────────────────────────

  describe('PATCH /donations/:id/reject', () => {
    let donationId: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer()).post('/donations').send(donation());
      donationId = res.body.id;
    });

    it('200: статус становится REJECTED', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/donations/${donationId}/reject`)
        .set('Authorization', `Bearer ${streamerToken}`)
        .expect(200);

      expect(res.body.status).toBe('REJECTED');
    });

    it('400: reject уже отклонённого доната', async () => {
      await request(app.getHttpServer())
        .patch(`/donations/${donationId}/reject`)
        .set('Authorization', `Bearer ${streamerToken}`);

      await request(app.getHttpServer())
        .patch(`/donations/${donationId}/reject`)
        .set('Authorization', `Bearer ${streamerToken}`)
        .expect(400);
    });
  });
});
