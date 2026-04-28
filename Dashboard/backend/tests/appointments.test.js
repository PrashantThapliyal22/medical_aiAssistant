const request = require('supertest');
const app     = require('../src/app');
const { seedClinic, seedPatient, seedDoctor, cleanClinic } = require('./setup');

describe('Appointments API', () => {
  let clinicId, token, patientId, doctorId, appointmentId;

  beforeAll(async () => {
    ({ clinicId, token } = await seedClinic('Appt Test Clinic'));
    patientId = await seedPatient(clinicId, { email: 'apptpatient@test.com' });
    doctorId  = await seedDoctor(clinicId);
  });

  afterAll(async () => {
    await cleanClinic(clinicId);
  });

  it('creates an appointment', async () => {
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        patientId,
        doctorId,
        scheduledAt:  new Date(Date.now() + 86400000).toISOString(), // tomorrow
        durationMins: 30,
        reason:       'Routine checkup',
      });
    expect(res.status).toBe(201);
    expect(res.body.appointment.status).toBe('scheduled');
    appointmentId = res.body.appointment.id;
  });

  it('lists appointments', async () => {
    const res = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.appointments.length).toBeGreaterThan(0);
  });

  it('updates appointment status', async () => {
    const res = await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'confirmed' });
    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe('confirmed');
  });

  it('rejects invalid status', async () => {
    const res = await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'flying' });
    expect(res.status).toBe(400);
  });

  it('rejects appointment for patient from different clinic', async () => {
    const { clinicId: otherId, token: otherToken } = await seedClinic('Other');
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ patientId, doctorId, scheduledAt: new Date().toISOString() });
    expect(res.status).toBe(404);
    await cleanClinic(otherId);
  });
});
