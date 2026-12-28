import { describe, expect, it } from "vitest";
import {
  assignmentCreateSchema,
  calendarUpdateSchema,
  dependencyCreateSchema,
  holidayCreateSchema,
  isoDateSchema,
  projectCreateSchema,
  registerSchema,
  taskCreateSchema,
  taskMoveSchema,
  weekendDaysSchema,
} from "./schemas.js";

describe("registerSchema", () => {
  it("menerima data valid, merapikan email, dan menolak password pendek", () => {
    const parsed = registerSchema.safeParse({
      name: "  Sari  ",
      email: "  Sari@Example.com ",
      password: "Rahasia123",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Sari");
      expect(parsed.data.email).toBe("sari@example.com");
    }

    const shortPassword = registerSchema.safeParse({
      name: "Sari",
      email: "sari@example.com",
      password: "pendek",
    });
    expect(shortPassword.success).toBe(false);
  });

  it("menolak email tidak valid dan nama kosong", () => {
    expect(
      registerSchema.safeParse({ name: "", email: "bukan-email", password: "Rahasia123" })
        .success,
    ).toBe(false);
  });
});

describe("isoDateSchema", () => {
  it("menerima tanggal nyata dan menolak tanggal mustahil", () => {
    expect(isoDateSchema.safeParse("2026-10-19").success).toBe(true);
    expect(isoDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(isoDateSchema.safeParse("19-10-2026").success).toBe(false);
  });
});

describe("weekendDaysSchema", () => {
  it("menerima daftar hari valid dan menolak tujuh hari", () => {
    expect(weekendDaysSchema.safeParse([0, 6]).success).toBe(true);
    expect(weekendDaysSchema.safeParse([]).success).toBe(true);
    expect(weekendDaysSchema.safeParse([0, 1, 2, 3, 4, 5, 6]).success).toBe(false);
    expect(weekendDaysSchema.safeParse([7]).success).toBe(false);
  });
});

describe("projectCreateSchema", () => {
  it("menerima proyek baru dan menolak akhir pekan tujuh hari", () => {
    const valid = projectCreateSchema.safeParse({
      name: "Proyek Baru",
      startDate: "2026-10-19",
    });
    expect(valid.success).toBe(true);

    const allWeekend = projectCreateSchema.safeParse({
      name: "Proyek Baru",
      startDate: "2026-10-19",
      weekendDays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(allWeekend.success).toBe(false);
  });
});

describe("taskCreateSchema", () => {
  it("mengisi nilai default prioritas, warna, dan progres", () => {
    const parsed = taskCreateSchema.parse({
      name: "Kickoff",
      durationDays: 2,
      startDate: "2026-10-19",
    });
    expect(parsed.priority).toBe("MEDIUM");
    expect(parsed.color).toBe("#0F766E");
    expect(parsed.progress).toBe(0);
  });

  it("menolak durasi nol, warna salah, dan progres di luar 0-100", () => {
    expect(
      taskCreateSchema.safeParse({ name: "A", durationDays: 0, startDate: "2026-10-19" })
        .success,
    ).toBe(false);
    expect(
      taskCreateSchema.safeParse({
        name: "A",
        durationDays: 1,
        startDate: "2026-10-19",
        color: "merah",
      }).success,
    ).toBe(false);
    expect(
      taskCreateSchema.safeParse({
        name: "A",
        durationDays: 1,
        startDate: "2026-10-19",
        progress: 120,
      }).success,
    ).toBe(false);
  });
});

describe("dependencyCreateSchema", () => {
  it("memakai default FS dan lag 0, serta membatasi lag", () => {
    const parsed = dependencyCreateSchema.parse({ predecessorId: "t1" });
    expect(parsed.type).toBe("FS");
    expect(parsed.lagDays).toBe(0);

    expect(
      dependencyCreateSchema.safeParse({ predecessorId: "t1", lagDays: -366 }).success,
    ).toBe(false);
    expect(
      dependencyCreateSchema.safeParse({ predecessorId: "t1", lagDays: 366 }).success,
    ).toBe(false);
    expect(
      dependencyCreateSchema.safeParse({ predecessorId: "t1", type: "FF" }).success,
    ).toBe(false);
  });
});

describe("assignmentCreateSchema", () => {
  it("default 100% dan membatasi 1-100", () => {
    expect(assignmentCreateSchema.parse({ resourceId: "r1" }).allocationPercent).toBe(100);
    expect(
      assignmentCreateSchema.safeParse({ resourceId: "r1", allocationPercent: 0 }).success,
    ).toBe(false);
    expect(
      assignmentCreateSchema.safeParse({ resourceId: "r1", allocationPercent: 101 }).success,
    ).toBe(false);
  });
});

describe("calendarUpdateSchema dan holidayCreateSchema", () => {
  it("kalender wajib berisi weekendDays", () => {
    expect(calendarUpdateSchema.safeParse({}).success).toBe(false);
    expect(calendarUpdateSchema.safeParse({ weekendDays: [5, 6] }).success).toBe(true);
  });

  it("hari libur wajib punya tanggal valid dan nama", () => {
    expect(
      holidayCreateSchema.safeParse({ date: "2026-11-11", name: "Libur internal" }).success,
    ).toBe(true);
    expect(holidayCreateSchema.safeParse({ date: "2026-11-11", name: " " }).success).toBe(
      false,
    );
  });
});

describe("taskMoveSchema", () => {
  it("menerima parentId null dan posisi", () => {
    expect(taskMoveSchema.safeParse({ parentId: null, position: 2 }).success).toBe(true);
    expect(taskMoveSchema.safeParse({ position: -1 }).success).toBe(false);
  });
});
