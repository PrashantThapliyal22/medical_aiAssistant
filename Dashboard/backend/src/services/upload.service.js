const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const crypto  = require('crypto');

// ── Storage Strategy ─────────────────────────────────────────────────────────
// LOCAL: files saved to /uploads/<clinicId>/
// S3:    set USE_S3=true and provide AWS_* env vars
// Switching from local → S3 only requires changing this service.

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ── Allowed MIME types ───────────────────────────────────────────────────────
const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

// ── Multer disk storage ──────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    // Tenant-scoped folder
    const dir = path.join(UPLOAD_DIR, req.user.clinicId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const hash = crypto.randomBytes(12).toString('hex');
    cb(null, `${Date.now()}-${hash}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  ALLOWED.has(file.mimetype)
    ? cb(null, true)
    : cb(Object.assign(new Error('File type not allowed'), { status: 415 }));
};

// ── Exported uploader ────────────────────────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },  // 10 MB
});

/**
 * Build a public-accessible URL for a stored file.
 * In production swap this with a signed S3 URL.
 */
function fileUrl(clinicId, filename) {
  return `/uploads/${clinicId}/${filename}`;
}

/**
 * Delete a file from local storage.
 */
function deleteFile(clinicId, filename) {
  const filepath = path.join(UPLOAD_DIR, clinicId, filename);
  if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
}

module.exports = { upload, fileUrl, deleteFile };
