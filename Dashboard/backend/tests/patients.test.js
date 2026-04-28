const request = require('supertest');
const app     = require('../src/app');
const { seedClinic, seedPatient, cleanClinic } = require('./setup');

describe('Patients API', () => {
  let clinicId, token, otherToken, otherClinicId;

  beforeAll(async () => {
    ({ clinicId, token } = await seedClinic('Patient Test Clinic'));
    ({ clinicId: otherClinicId, token: otherToken } = await seedClinic('Other Clinic'));
  });

  afterAll(async () => {
    await cleanClinic(clinicId);
    await cleanClinic(otherClinicId);
  });

  // ── List ────────────────────────────────────────────
  it('GET /patients returns empty array for new clinic', async () => {
    const res = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.patients).toEqual([]);
  });

  it('GET /patients requires auth', async () => {
    const res = await request(app).get('/api/v1/patients');
    expect(res.status).toBe(401);
  });

  // ── Create ──────────────────────────────────────────
  let patientId;

  it('POST /patients creates a patient', async () => {
    const res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ravi Kumar', email: 'ravi@test.com', phone: '9999999999' });
    expect(res.status).toBe(201);
    expect(res.body.patient.name).toBe('Ravi Kumar');
    expect(res.body.patient.clinic_id).toBe(clinicId);
    patientId = res.body.patient.id;
  });

  it('POST /patients rejects missing name', async () => {
    const res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'noname@test.com' });
    expect(res.status).toBe(400);
  });

  // ── Get by ID ───────────────────────────────────────
  it('GET /patients/:id returns the patient', async () => {
    const res = await request(app)
      .get(`/api/v1/patients/${patientId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.patient.id).toBe(patientId);
  });

  it('GET /patients/:id returns 404 for unknown id', async () => {
    const res = await request(app)
      .get('/api/v1/patients/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  // ── Multi-tenant isolation ───────────────────────────
  it('cannot read another clinic\'s patient', async () => {
    const res = await request(app)
      .get(`/api/v1/patients/${patientId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(res.status).toBe(404);  // not leaked as 403
  });

  it('other clinic sees its own empty list', async () => {
    const res = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(res.body.patients).toEqual([]);
  });
});
