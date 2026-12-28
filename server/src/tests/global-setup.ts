import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export default function setup(): void {
  const serverRoot = process.cwd();
  const databasePath = path.join(serverRoot, "prisma", "test.db");

  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    fs.rmSync(`${databasePath}${suffix}`, { force: true });
  }

  execFileSync(
    "npx",
    [
      "prisma",
      "db",
      "push",
      "--skip-generate",
      "--schema",
      "prisma/schema.prisma",
    ],
    {
      cwd: serverRoot,
      env: { ...process.env, DATABASE_URL: "file:./test.db" },
      stdio: "pipe",
      shell: process.platform === "win32",
    },
  );
}
