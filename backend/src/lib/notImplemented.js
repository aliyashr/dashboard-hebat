// Handler sementara untuk endpoint yang kontraknya sudah ditetapkan tetapi belum diimplementasikan
// oleh jalurnya (ARSITEKTUR.md bagian 5). Mengembalikan 501.
function notImplemented(name) {
  const handler = (req, res) => res.status(501).json({ message: 'Belum diimplementasikan', endpoint: name });
  handler.isNotImplemented = true;
  return handler;
}

module.exports = { notImplemented };
