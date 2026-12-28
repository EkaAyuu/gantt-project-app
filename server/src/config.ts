import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";

// .env berada di root repository; path dihitung dari lokasi file ini
// sehingga tetap benar baik saat dijalankan dari src (tsx) maupun dist (node).
const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

loadEnv({ path: path.join(projectRoot, ".env"), quiet: true });

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`PORT tidak valid: ${process.env.PORT ?? ""}`);
}

const jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET belum diatur. Salin .env.example menjadi .env lalu isi JWT_SECRET dengan string acak.",
  );
}

export const config = {
  port,
  jwtSecret,
  jwtExpiresInSeconds: 60 * 60 * 24 * 7,
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
};
