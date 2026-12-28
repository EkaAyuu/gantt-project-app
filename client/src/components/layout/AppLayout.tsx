import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ChartGantt, FolderKanban, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../../auth/AuthProvider";

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/projects"
      className="flex items-center gap-2.5 rounded-md px-2 py-2 text-ink"
      aria-label="Gantt Proyek — ke daftar proyek"
    >
      <span className="flex size-9 items-center justify-center rounded-md bg-brand-700 text-white shadow-sm">
        <ChartGantt aria-hidden className="size-5" />
      </span>
      <span className={compact ? "text-sm font-semibold" : "text-base font-semibold"}>
        Gantt Proyek
      </span>
    </Link>
  );
}

function UserCard({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const initials = (user?.name ?? "?")
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="border-t border-border p-3">
      <div className="flex items-center gap-2.5 rounded-md px-1 py-1">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{user?.name ?? "Pengguna"}</p>
          <p className="truncate text-xs text-ink-3">{user?.email ?? ""}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          logout();
          onNavigate?.();
        }}
        className="mt-2 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <LogOut aria-hidden className="size-4" />
        Keluar
      </button>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive ? "bg-brand-50 text-brand-800" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
    }`;

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-1 p-2">
      <NavLink to="/projects" className={itemClass} onClick={onNavigate}>
        <FolderKanban aria-hidden className="size-4" />
        Proyek
      </NavLink>
    </nav>
  );
}

function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div aria-hidden className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <Brand compact />
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="rounded-md p-2 text-ink-3 hover:bg-surface-2 hover:text-ink"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavItems onNavigate={onClose} />
        </div>
        <UserCard onNavigate={onClose} />
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children?: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="px-3 py-4">
          <Brand />
        </div>
        <div className="flex-1">
          <NavItems />
        </div>
        <UserCard />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className="rounded-md p-2 text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <Menu aria-hidden className="size-5" />
          </button>
          <Brand compact />
        </header>

        <main className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1500px]">{children ?? <Outlet />}</div>
        </main>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
