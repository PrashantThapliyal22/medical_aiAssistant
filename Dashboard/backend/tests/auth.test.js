const request  = require('supertest');
const app      = require('../src/app');   // extracted app (see note below)
const { cleanClinic } = require('./setup');

describe('POST /api/v1/auth/register', () => {
  let clinicId;

  afterAll(async () => {
    if (clinicId) await cleanClinic(clinicId);
  });

  it('creates a clinic + admin user and returns a JWT', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name:       'Dr. Aman Arora',
        email:      'aman@testclinic.com',
        password:   'securePass123',
        clinicName: 'Arora Clinic',
      });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('admin');
    clinicId = res.body.user.clinicId;
  });

  it('rejects duplicate email', async () => {
    const payload = {
      name: 'Other', email: 'aman@testclinic.com',
      password: 'pass', clinicName: 'X',
    };
    const res = await request(app).post('/api/v1/auth/register').send(payload);
    expect(res.status).toBe(409);
  });

  it('rejects missing fields', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ email: 'x@x.com' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/auth/login', () => {
  let clinicId;

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Login Tester', email: 'login@test.com',
      password: 'mypassword', clinicName: 'Login Clinic',
    });
    clinicId = res.body.user?.clinicId;
  });

  afterAll(async () => {
    if (clinicId) await cleanClinic(clinicId);
  });

  it('returns token on valid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'login@test.com', password: 'mypassword' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it('rejects wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'login@test.com', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  it('rejects unknown email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@test.com', password: 'abc' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/auth/me', () => {
  let clinicId, token;

  beforeAll(async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Me Tester', email: 'me@test.com',
      password: 'mepassword', clinicName: 'Me Clinic',
    });
    token    = res.body.token;
    clinicId = res.body.user?.clinicId;
  });

  afterAll(async () => {
    if (clinicId) await cleanClinic(clinicId);
  });

  it('returns current user with valid token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('me@test.com');
  });

  it('rejects missing token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects invalid token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer this.is.fake');
    expect(res.status).toBe(401);
  });
});
