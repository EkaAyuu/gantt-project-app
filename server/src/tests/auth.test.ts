import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.js";
import { api, auth, registerUser, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);

describe("POST /api/auth/register", () => {
  it("mengembalikan token dan user tanpa passwordHash", async () => {
    const response = await api().post("/api/auth/register").send({
      name: "Sari",
      email: "sari@example.com",
      password: "Rahasia123",
    });

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: "Sari",
      email: "sari@example.com",
    });
    expect(response.body.user.passwordHash).toBeUndefined();

    const stored = await prisma.user.findUnique({
      where: { email: "sari@example.com" },
    });
    expect(stored?.passwordHash).toBeTruthy();
    expect(stored?.passwordHash).not.toBe("Rahasia123");
  });

  it("menolak email duplikat dengan 409", async () => {
    await registerUser("duplikat@example.com");
    const response = await api().post("/api/auth/register").send({
      name: "Sari",
      email: "duplikat@example.com",
      password: "Rahasia123",
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_ALREADY_USED");
    expect(response.body.error.message).toEqual(expect.any(String));
  });

  it("menolak password kurang dari 8 karakter dengan 400 dan details", async () => {
    const response = await api().post("/api/auth/register").send({
      name: "Sari",
      email: "sari@example.com",
      password: "pendek",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });
});

describe("POST /api/auth/login", () => {
  it("berhasil dengan password benar dan menolak password salah", async () => {
    await registerUser("login@example.com", "Rahasia123");

    const success = await api().post("/api/auth/login").send({
      email: "login@example.com",
      password: "Rahasia123",
    });
    expect(success.status).toBe(200);
    expect(success.body.token).toEqual(expect.any(String));

    const failure = await api().post("/api/auth/login").send({
      email: "login@example.com",
      password: "salah-password",
    });
    expect(failure.status).toBe(401);
    expect(failure.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("rute terlindungi", () => {
  it("menolak permintaan tanpa token dengan 401", async () => {
    const response = await api().get("/api/projects");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("menolak token yang tidak valid", async () => {
    const response = await api()
      .get("/api/projects")
      .set(auth("token-palsu"));
    expect(response.status).toBe(401);
  });

  it("GET /api/auth/me mengembalikan pengguna saat ini", async () => {
    const { token, user } = await registerUser("me@example.com");
    const response = await api().get("/api/auth/me").set(auth(token));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: user.id, email: "me@example.com" });
    expect(response.body.passwordHash).toBeUndefined();
  });
});

describe("endpoint health", () => {
  it("tetap terbuka tanpa autentikasi", async () => {
    const response = await api().get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
});
