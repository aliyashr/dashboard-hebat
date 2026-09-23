const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.resolve(__dirname, '../../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

const EXCEL_EXTENSIONS = ['.xlsx', '.xls'];
const DOCUMENT_EXTENSIONS = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.zip'];

function extensionFilter(allowed) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!allowed.includes(ext)) {
      const err = new Error(`Tipe berkas tidak diizinkan. Gunakan: ${allowed.join(', ')}`);
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  };
}

/** Excel proposal cukup di memori (langsung diparse), dibatasi 5 MB. */
const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EXCEL_BYTES, files: 1 },
  fileFilter: extensionFilter(EXCEL_EXTENSIONS),
});

/** Dokumen bukti tahapan disimpan ke disk dengan nama acak (bukan nama asli). */
const documentUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
  fileFilter: extensionFilter(DOCUMENT_EXTENSIONS),
});

/** Bungkus middleware multer agar error-nya jadi respons JSON 400. */
function handleUpload(middleware) {
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran berkas melebihi batas yang diizinkan.' : err.message;
        return res.status(400).json({ message });
      }
      return res.status(err.statusCode || 400).json({ message: err.message || 'Gagal mengunggah berkas.' });
    });
  };
}

/** Hapus berkas upload lokal secara aman (hanya di dalam folder uploads). */
function removeUploadedFile(fileUrl) {
  if (!fileUrl || !String(fileUrl).startsWith('/uploads/')) return;
  const target = path.resolve(UPLOAD_DIR, path.basename(fileUrl));
  if (!target.startsWith(UPLOAD_DIR)) return;
  fs.promises.unlink(target).catch(() => {});
}

module.exports = {
  UPLOAD_DIR,
  excelUpload: handleUpload(excelUpload.single('file')),
  documentUpload: handleUpload(documentUpload.single('file')),
  removeUploadedFile,
};
