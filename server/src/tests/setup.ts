// Wajib dijalankan sebelum modul app/db dimuat.
// `file:./test.db` di-resolve relatif terhadap prisma/schema.prisma,
// sehingga menghasilkan server/prisma/test.db (terpisah dari dev.db).
process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = "test-secret-integrasi-jangan-dipakai-produksi";
process.env.PORT = "3999";
