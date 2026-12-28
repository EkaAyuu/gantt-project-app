import type { ReactNode } from "react";
import { ChartGantt, CircleCheck } from "lucide-react";

const BENEFITS = [
  "Jadwal hari kerja yang menghormati akhir pekan dan libur",
  "Jalur kritis dan estimasi PERT dalam satu tampilan",
  "Biaya dan beban tim terhitung otomatis",
];

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas md:grid md:grid-cols-[1fr_1.1fr]">
      <section className="relative hidden overflow-hidden bg-brand-800 p-10 text-white md:flex md:flex-col md:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-brand-500/30 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-brand-400/20 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-md bg-white/10 ring-1 ring-white/20">
            <ChartGantt aria-hidden className="size-6" />
          </span>
          <span className="text-lg font-semibold">Gantt Proyek</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">
            Rencanakan proyek, jaga tenggat, dan pahami jalur kritisnya.
          </h2>
          <ul className="mt-6 flex flex-col gap-3 text-sm text-brand-50">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-200" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-brand-200">
          Aplikasi manajemen proyek berbasis Gantt Chart.
        </p>
      </section>

      <section className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8 md:min-h-0">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 md:hidden">
            <span className="flex size-9 items-center justify-center rounded-md bg-brand-700 text-white">
              <ChartGantt aria-hidden className="size-5" />
            </span>
            <span className="text-base font-semibold text-ink">Gantt Proyek</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-2">{description}</p>

          <div className="mt-6 rounded-lg border border-border bg-surface p-5 shadow-sm sm:p-6">
            {children}
          </div>

          <div className="mt-5 text-center text-sm text-ink-2">{footer}</div>
        </div>
      </section>
    </div>
  );
}
