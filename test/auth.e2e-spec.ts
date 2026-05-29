import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_USER = {
  email: 'auth-test@example.com',
  password: 'password123',
  nickname: 'authtester',
};

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.refreshToken.deleteMany({
      where: { user: { email: TEST_USER.email } },
    });
    await prisma.user.deleteMany({ where: { email: TEST_USER.email } });
    await app.close();
  });

  beforeEach(async () => {
    await prisma.refreshToken.deleteMany({
      where: { user: { email: TEST_USER.email } },
    });
    await prisma.user.deleteMany({ where: { email: TEST_USER.email } });
  });

  // ─── Register ───────────────────────────────────────────────────────────────

  describe('POST /auth/register', () => {
    it('201: возвращает токены при успешной регистрации', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(TEST_USER)
        .expect(201);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
      expect(typeof res.body.accessToken).toBe('string');
      expect(typeof res.body.refreshToken).toBe('string');
    });

    it('409: повторная регистрация с тем же email', async () => {
      await request(app.getHttpServer()).post('/auth/register').send(TEST_USER);
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(TEST_USER)
        .expect(409);
    });

    it('400: невалидный email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...TEST_USER, email: 'not-an-email' })
        .expect(400);
    });

    it('400: пароль короче 8 символов', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...TEST_USER, password: '123' })
        .expect(400);
    });

    it('400: отсутствует nickname', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ email: TEST_USER.email, password: TEST_USER.password })
        .expect(400);
    });
  });

  // ─── Login ──────────────────────────────────────────────────────────────────

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer()).post('/auth/register').send(TEST_USER);
    });

    it('200: возвращает токены при верных данных', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: TEST_USER.password })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
    });

    it('401: неверный пароль', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: TEST_USER.email, password: 'wrongpassword' })
        .expect(401);
    });

    it('401: несуществующий email', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nobody@example.com', password: TEST_USER.password })
        .expect(401);
    });
  });

  // ─── Refresh ─────────────────────────────────────────────────────────────────

  describe('POST /auth/refresh', () => {
    let refreshToken: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(TEST_USER);
      refreshToken = res.body.refreshToken;
    });

    it('200: возвращает новую пару токенов', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
      expect(res.body.refreshToken).not.toBe(refreshToken);
    });

    it('401: невалидный refresh token', async () => {
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken: 'invalid-token-value' })
        .expect(401);
    });

    it('401: повторное использование уже использованного refresh token', async () => {
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken });
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(401);
    });
  });

  // ─── Me ──────────────────────────────────────────────────────────────────────

  describe('GET /auth/me', () => {
    let accessToken: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(TEST_USER);
      accessToken = res.body.accessToken;
    });

    it('200: возвращает данные текущего пользователя', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.email).toBe(TEST_USER.email);
    });

    it('401: запрос без токена', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('401: невалидный токен', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);
    });
  });

  // ─── Logout ──────────────────────────────────────────────────────────────────

  describe('POST /auth/logout', () => {
    let accessToken: string;
    let refreshToken: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(TEST_USER);
      accessToken = res.body.accessToken;
      refreshToken = res.body.refreshToken;
    });

    it('204: успешный выход', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken })
        .expect(204);
    });

    it('refresh token недействителен после logout', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ refreshToken });

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(401);
    });

    it('401: logout без access token', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .send({ refreshToken })
        .expect(401);
    });
  });
});
