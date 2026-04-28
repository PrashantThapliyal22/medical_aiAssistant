const request = require('supertest');
const app     = require('../src/app');
const { seedClinic, seedPatient, cleanClinic } = require('./setup');

describe('Billing API', () => {
  let clinicId, token, patientId, billId;

  beforeAll(async () => {
    ({ clinicId, token } = await seedClinic('Billing Test Clinic'));
    patientId = await seedPatient(clinicId);
  });

  afterAll(async () => {
    await cleanClinic(clinicId);
  });

  const lineItems = [
    { description: 'Consultation', quantity: 1, unitPrice: 500 },
    { description: 'Blood test',   quantity: 2, unitPrice: 250 },
  ];

  it('creates a bill with line items', async () => {
    const res = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${token}`)
      .send({ patientId, items: lineItems, taxPercent: 18 });

    expect(res.status).toBe(201);
    expect(res.body.bill.bill_number).toMatch(/^CLI-/);
    // subtotal = 500 + 500 = 1000, total = 1000 * 1.18 = 1180
    expect(parseFloat(res.body.bill.total)).toBeCloseTo(1180, 0);
    billId = res.body.bill.id;
  });

  it('lists bills', async () => {
    const res = await request(app)
      .get('/api/v1/bills')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.bills.length).toBeGreaterThan(0);
  });

  it('filters bills by status', async () => {
    const res = await request(app)
      .get('/api/v1/bills?status=draft')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.bills.every(b => b.status === 'draft')).toBe(true);
  });

  it('marks bill as paid', async () => {
    const res = await request(app)
      .patch(`/api/v1/bills/${billId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'paid' });
    expect(res.status).toBe(200);
    expect(res.body.bill.status).toBe('paid');
  });

  it('rejects bill with no items', async () => {
    const res = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${token}`)
      .send({ patientId, items: [] });
    expect(res.status).toBe(400);
  });
});
