const { v4: uuid }         = require('uuid');
const { query }            = require('../config/database');
const { upload, fileUrl, deleteFile } = require('../services/upload.service');
const audit                = require('../services/audit.service');
const email                = require('../services/email.service');

// ── Upload middleware (exported for route) ───────────────────────────────────
const uploadMiddleware = upload.single('file');

async function uploadDocument(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { patientId, label } = req.body;
  if (!patientId) return res.status(400).json({ error: 'patientId is required' });

  // Verify patient belongs to clinic
  const { rows: patients } = await query(
    `SELECT id FROM patients WHERE id = $1 AND clinic_id = $2`,
    [patientId, req.user.clinicId]
  );
  if (!patients[0]) return res.status(404).json({ error: 'Patient not found' });

  const docId   = uuid();
  const url     = fileUrl(req.user.clinicId, req.file.filename);

  const { rows } = await query(
    `INSERT INTO patient_documents
       (id, clinic_id, patient_id, label, filename, original_name, mime_type, size_bytes, url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [
      docId, req.user.clinicId, patientId,
      label || req.file.originalname,
      req.file.filename,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      url,
    ]
  );

  await audit.log(req, 'UPLOAD', 'document', docId, { patientId, filename: req.file.originalname });

  res.status(201).json({ document: rows[0] });
}

async function listDocuments(req, res) {
  const { patientId } = req.params;
  const { rows } = await query(
    `SELECT id, label, original_name, mime_type, size_bytes, url, created_at
     FROM patient_documents
     WHERE patient_id = $1 AND clinic_id = $2
     ORDER BY created_at DESC`,
    [patientId, req.user.clinicId]
  );
  res.json({ documents: rows });
}

async function deleteDocument(req, res) {
  const { rows } = await query(
    `DELETE FROM patient_documents WHERE id = $1 AND clinic_id = $2 RETURNING *`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Document not found' });

  deleteFile(req.user.clinicId, rows[0].filename);
  await audit.log(req, 'DELETE', 'document', req.params.id);

  res.json({ message: 'Document deleted' });
}

module.exports = { uploadMiddleware, uploadDocument, listDocuments, deleteDocument };
