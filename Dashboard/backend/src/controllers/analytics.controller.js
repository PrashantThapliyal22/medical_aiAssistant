const { query } = require('../config/database');

async function overview(req, res) {
  const { clinicId } = req.user;

  const [
    { rows: patients },
    { rows: appointments },
    { rows: revenue },
    { rows: todayAppts },
    { rows: recentPatients },
    { rows: appointmentsByStatus },
    { rows: monthlyRevenue },
    { rows: topDoctors },
  ] = await Promise.all([
    // Total patients
    query(`SELECT COUNT(*) AS total FROM patients WHERE clinic_id = $1`, [clinicId]),

    // Total appointments
    query(`SELECT COUNT(*) AS total FROM appointments WHERE clinic_id = $1`, [clinicId]),

    // Total & this-month revenue
    query(`
      SELECT
        COALESCE(SUM(total), 0)                                          AS total_revenue,
        COALESCE(SUM(CASE WHEN DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
                          THEN total ELSE 0 END), 0)                     AS month_revenue
      FROM bills
      WHERE clinic_id = $1 AND status = 'paid'
    `, [clinicId]),

    // Today's appointments
    query(`
      SELECT COUNT(*) AS total FROM appointments
      WHERE clinic_id = $1 AND scheduled_at::date = CURRENT_DATE
    `, [clinicId]),

    // 5 most recent patients
    query(`
      SELECT id, name, phone, created_at FROM patients
      WHERE clinic_id = $1 ORDER BY created_at DESC LIMIT 5
    `, [clinicId]),

    // Appointments grouped by status
    query(`
      SELECT status, COUNT(*) AS count FROM appointments
      WHERE clinic_id = $1 GROUP BY status
    `, [clinicId]),

    // Revenue per month (last 6 months)
    query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') AS month,
        DATE_TRUNC('month', created_at)                    AS month_date,
        COALESCE(SUM(total), 0)                            AS revenue
      FROM bills
      WHERE clinic_id = $1
        AND status = 'paid'
        AND created_at >= NOW() - INTERVAL '6 months'
      GROUP BY month_date, month
      ORDER BY month_date ASC
    `, [clinicId]),

    // Top 5 doctors by appointment count
    query(`
      SELECT d.name, d.specialization, COUNT(a.id) AS appointment_count
      FROM doctors d
      LEFT JOIN appointments a ON a.doctor_id = d.id AND a.clinic_id = $1
      WHERE d.clinic_id = $1
      GROUP BY d.id, d.name, d.specialization
      ORDER BY appointment_count DESC
      LIMIT 5
    `, [clinicId]),
  ]);

  res.json({
    overview: {
      totalPatients:     parseInt(patients[0].total),
      totalAppointments: parseInt(appointments[0].total),
      todayAppointments: parseInt(todayAppts[0].total),
      totalRevenue:      parseFloat(revenue[0].total_revenue),
      monthRevenue:      parseFloat(revenue[0].month_revenue),
    },
    appointmentsByStatus: appointmentsByStatus.map(r => ({
      status: r.status,
      count:  parseInt(r.count),
    })),
    monthlyRevenue: monthlyRevenue.map(r => ({
      month:   r.month,
      revenue: parseFloat(r.revenue),
    })),
    topDoctors: topDoctors.map(r => ({
      name:             r.name,
      specialization:   r.specialization,
      appointmentCount: parseInt(r.appointment_count),
    })),
    recentPatients,
  });
}

module.exports = { overview };
