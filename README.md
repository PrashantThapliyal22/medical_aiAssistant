# Medical AI Assistant

A multi-module medical platform combining a full-stack clinic management dashboard and a voice AI assistant.

---

## Repository Structure

```
medical_aiAssistant/
├── Dashboard/          # ClinicOS — full-stack clinic management SaaS
│   ├── backend/        # Node.js / Express API (port 5000)
│   └── frontend/       # React 18 app (port 3000)
├── voice_ai.py         # Medical voice AI assistant
├── requirements.txt    # Python dependencies for voice AI
└── README.md
```

---

## Dashboard (ClinicOS)

A multi-tenant SaaS clinic management system with role-based access, appointments, billing, documents, and subscription management.

### Prerequisites

- Node.js 18+
- PostgreSQL (running locally or remote)

### 1. Configure environment variables

Create `Dashboard/backend/.env`:

```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_NAME=clinic_saas
DB_USER=postgres
DB_PASSWORD=your_password

JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d

CLIENT_URL=http://localhost:3000

# Optional — leave blank to disable
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=
```

Create `Dashboard/frontend/.env`:

```env
REACT_APP_API_URL=http://localhost:5000/api/v1
REACT_APP_NAME=ClinicOS
```

### 2. Set up the database

```bash
psql -U postgres -c "CREATE DATABASE clinic_saas;"
psql -U postgres -d clinic_saas -f Dashboard/backend/src/models/schema_all.sql
psql -U postgres -d clinic_saas -f Dashboard/backend/seed_data.sql
```

### 3. Install dependencies

```bash
cd Dashboard/backend && npm install
cd ../frontend && npm install
```

### 4. Start the backend

```bash
cd Dashboard/backend
node src/server.js
# API running at http://localhost:5000
```

### 5. Start the frontend

Open a second terminal:

```bash
cd Dashboard/frontend
npm start
# App running at http://localhost:3000
```

### Test credentials

| Role       | Email                | Password    |
|------------|----------------------|-------------|
| Admin      | admin@sunrise.com    | Demo@1234   |
| Doctor     | priya@sunrise.com    | Demo@1234   |
| Staff      | neha@sunrise.com     | Demo@1234   |
| Superadmin | aman@clinic.com      | Demo@1234   |

> Superadmin logs in to `/super` and can manage all clinics.

### Features

- Patient management with detail pages (appointments, bills, documents, prescriptions)
- Doctor management with optional login accounts; auto-links user account on creation
- Doctor schedule blocks and per-doctor appointment duration settings
- Appointment scheduling with Google Calendar links + ICS download
- Doctor dashboard: inline status changes + quick Rx/Bill creation from appointment rows
- Billing with itemised invoices; search by patient name or bill number
- Prescription management per patient
- Staff management (admin can add/edit/delete team members)
- Settings: tabbed per-role (Profile for all, General/Team/Notifications/Integrations for admin, Security for all)
- Profile editing for doctors and staff (name, email, specialization, phone)
- Subscription plans (Starter / Professional / Enterprise) with enforcement
- Role-based access: Admin, Doctor, Staff, Superadmin
- Global search, audit log, WhatsApp notifications (via Twilio)
- Bot API for external integrations (`/api/v1/bot/*`)

---

## Running Tests (Backend)

```bash
cd Dashboard/backend
npm test
```

---

## Voice AI

See `voice_ai.py` and `requirements.txt` for the medical voice assistant module.

```bash
pip install -r requirements.txt
python voice_ai.py
```
