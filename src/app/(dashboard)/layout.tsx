"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, CalendarDays, QrCode, BarChart3, Settings,
  Flame, LogOut, Plus, Menu, X, Bell, ChevronDown, User
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Events", href: "/events", icon: CalendarDays },
  { label: "Scan", href: "/scan", icon: QrCode },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push("/login"); return; }
      supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single()
        .then(({ data }) => setProfile(data));
    });
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  }

  const planColors: Record<string, string> = {
    lite: "text-zinc-400",
    pro: "text-flame-500",
    quantum: "text-violet-400",
    apex: "text-amber-400",
  };

  return (
    <div className="min-h-screen bg-void-900 flex">
      {/* ── SIDEBAR (desktop) ─────────────────────────────────── */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 w-60 flex flex-col border-r transition-transform duration-300",
        "bg-void-800 border-white/5",
        "lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-flame-gradient flex items-center justify-center shadow-flame">
              <Flame className="w-4 h-4 text-void-900" />
            </div>
            <span className="font-display font-800 text-lg text-white">Lantern</span>
          </Link>
          <button
            className="lg:hidden p-1 text-zinc-500 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Create event button */}
        <div className="px-3 pt-4 pb-2">
          <Link
            href="/events/create"
            className="btn-flame w-full justify-center text-sm py-2.5"
            onClick={() => setSidebarOpen(false)}
          >
            <Plus className="w-4 h-4" />
            Create event
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "nav-link",
                isActive(item.href) && "active"
              )}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Profile section */}
        <div className="p-3 border-t border-white/5">
          {profile && (
            <div className="relative">
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-flame-gradient flex items-center justify-center text-void-900 font-bold text-xs flex-shrink-0">
                  {profile.name?.slice(0, 2).toUpperCase() ?? "??"}
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="text-sm text-white font-medium truncate">
                    {profile.name ?? "Organizer"}
                  </div>
                  <div className={cn("text-xs capitalize font-medium", planColors[profile.plan])}>
                    {profile.plan} plan
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-500 flex-shrink-0" />
              </button>

              {profileMenuOpen && (
                <div className="absolute bottom-full left-0 right-0 mb-1 bg-void-700 border border-white/10 rounded-xl overflow-hidden shadow-xl z-50">
                  <Link href="/settings"
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
                    onClick={() => setProfileMenuOpen(false)}>
                    <User className="w-4 h-4" />
                    Settings
                  </Link>
                  <button
                    onClick={signOut}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/5 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Sidebar overlay (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── MAIN CONTENT ──────────────────────────────────────── */}
      <div className="flex-1 lg:ml-60 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 h-16 flex items-center justify-between px-4 sm:px-6 border-b border-white/5 bg-void-900/90 backdrop-blur-xl">
          <button
            className="lg:hidden p-2 text-zinc-400 hover:text-white"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="lg:flex-1" />

          {/* Topbar right */}
          <div className="flex items-center gap-3">
            <button className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-flame-500 rounded-full" />
            </button>

            <Link
              href="/events/create"
              className="hidden sm:flex btn-flame text-sm py-2 px-4"
            >
              <Plus className="w-4 h-4" />
              New event
            </Link>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto mobile-bottom-pad">
          {children}
        </main>
      </div>

      {/* ── BOTTOM NAV (mobile) ────────────────────────────────── */}
      <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-void-800/95 backdrop-blur-xl border-t border-white/5">
        <div className="flex items-center">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors",
                isActive(item.href)
                  ? "text-flame-500"
                  : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              <item.icon className={cn("w-5 h-5", isActive(item.href) && "text-flame-500")} />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
