"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Bell,
  Boxes,
  Building2,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronsUpDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  ScrollText,
  Settings,
  ShoppingCart,
  Truck,
  User,
  UserCog,
  Users,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { NexusMark } from "@/components/shared/nexus-mark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ADMIN_ROLES, ALL_ROLES, MANAGEMENT_ROLES, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { NotificationItem, OrgSummary, Paginated } from "@/lib/types";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: readonly string[];
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Workspace",
    items: [{ href: "dashboard", label: "Overview", icon: LayoutDashboard, roles: ALL_ROLES }],
  },
  {
    title: "Commerce",
    items: [
      { href: "products", label: "Products", icon: Package, roles: ALL_ROLES },
      { href: "orders", label: "Orders", icon: ShoppingCart, roles: ALL_ROLES },
      { href: "customers", label: "Customers", icon: Users, roles: ALL_ROLES },
    ],
  },
  {
    title: "Operations",
    items: [
      { href: "inventory", label: "Inventory", icon: Boxes, roles: ALL_ROLES },
      { href: "warehouses", label: "Warehouses", icon: WarehouseIcon, roles: ALL_ROLES },
      { href: "suppliers", label: "Suppliers", icon: Truck, roles: MANAGEMENT_ROLES },
      { href: "procurement", label: "Procurement", icon: ClipboardList, roles: MANAGEMENT_ROLES },
    ],
  },
  {
    title: "Insights",
    items: [
      { href: "analytics", label: "Analytics", icon: ChartNoAxesCombined, roles: MANAGEMENT_ROLES },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "team", label: "Team members", icon: UserCog, roles: ADMIN_ROLES },
      { href: "audit-log", label: "Audit log", icon: ScrollText, roles: ADMIN_ROLES },
      { href: "settings", label: "Settings", icon: Settings, roles: ALL_ROLES },
    ],
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function SidebarNav({
  orgSlug,
  collapsed,
  onNavigate,
}: {
  orgSlug: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { can } = useOrg();
  const pathname = usePathname();
  const base = `/app/${orgSlug}`;

  return (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main navigation">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter((item) => can(item.roles));
        if (items.length === 0) return null;
        return (
          <div key={section.title}>
            {!collapsed ? (
              <p className="mb-2 px-2.5 text-xs font-medium text-muted-foreground">
                {section.title}
              </p>
            ) : null}
            <ul className="space-y-1">
              {items.map((item) => {
                const href = `${base}/${item.href}`;
                const active =
                  item.href === "dashboard"
                    ? pathname === href
                    : pathname === href || pathname.startsWith(`${href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-[var(--ink)] text-white shadow-[0_10px_20px_-14px_rgba(14,15,26,0.8)]"
                          : "text-muted-foreground hover:bg-[#f3ece4] hover:text-foreground",
                        collapsed && "justify-center px-0",
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon className={cn("size-4 shrink-0", active && "text-[#ffb37a]")} />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function NotificationMenu({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["notifications", orgId, "menu"],
    queryFn: () =>
      api.get<Paginated<NotificationItem>>("/api/v1/notifications/", orgId, { page_size: 8 }),
    refetchInterval: 30_000,
  });
  const unread = useQuery({
    queryKey: ["notifications", orgId, "unread-count"],
    queryFn: () =>
      api.get<Paginated<NotificationItem>>("/api/v1/notifications/", orgId, {
        is_read: false,
        page_size: 1,
      }),
    refetchInterval: 30_000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/notifications/${id}/read/`, {}, orgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", orgId] });
    },
  });
  const markAll = useMutation({
    mutationFn: () => api.post("/api/v1/notifications/read-all/", {}, orgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications", orgId] });
      toast.success("All notifications marked as read.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const unreadCount = unread.data?.count ?? 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="size-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-semibold leading-4 text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
          {unreadCount > 0 ? (
            <button
              className="text-xs font-medium text-[var(--brand)] hover:underline"
              onClick={() => markAll.mutate()}
              disabled={markAll.isPending}
            >
              Mark all read
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator />
        {list.isLoading ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">Loading…</p>
        ) : (list.data?.results.length ?? 0) === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {list.data?.results.map((item) => (
              <button
                key={item.id}
                className="block w-full rounded-md px-2 py-2 text-left hover:bg-muted"
                onClick={() => {
                  if (!item.is_read) markRead.mutate(item.id);
                }}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      item.is_read ? "bg-transparent" : "bg-[var(--brand)]",
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{item.message}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground/80">
                      {formatDateTime(item.created_at)}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OrgSwitcher({ org }: { org: OrgSummary }) {
  const { user } = useAuth();
  const router = useRouter();
  const orgs = user?.organizations ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex min-w-0 items-center gap-2 rounded-full bg-white px-2 py-1.5 pr-3 text-left text-sm shadow-[0_0_0_1px_var(--line)] transition-colors hover:bg-[#fff7f0]">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-[11px] font-semibold text-white">
            {initials(org.name)}
          </span>
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate font-medium leading-tight">{org.name}</span>
            <span className="block text-[11px] capitalize leading-tight text-muted-foreground">
              {org.role} · {org.business_type}
            </span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {orgs.map((item) => (
          <DropdownMenuItem
            key={item.id}
            onClick={() => router.push(`/app/${item.slug}/dashboard`)}
            className="flex items-center justify-between gap-2"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{item.name}</span>
              <span className="block text-xs capitalize text-muted-foreground">{item.role}</span>
            </span>
            {item.id === org.id ? <Check className="size-4 text-[var(--brand)]" /> : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/onboarding")}>
          <Plus className="size-4" /> Create workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ org, children }: { org: OrgSummary; children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== "undefined" && window.localStorage.getItem("nexus-sidebar-collapsed") === "1",
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      window.localStorage.setItem("nexus-sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  };

  const sectionTitle = (() => {
    const base = `/app/${org.slug}`;
    for (const section of NAV_SECTIONS) {
      for (const item of section.items) {
        const href = `${base}/${item.href}`;
        if (pathname === href || pathname.startsWith(`${href}/`)) {
          return { section: section.title, label: item.label };
        }
      }
    }
    return { section: "Workspace", label: "Overview" };
  })();

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    toast.success("Signed out.");
    router.replace("/login");
  };

  return (
    <div className="bento-canvas flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-[var(--line)] bg-white/90 backdrop-blur transition-[width] duration-200 lg:flex",
          collapsed ? "w-[68px]" : "w-[248px]",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center gap-2 border-b px-4",
            collapsed && "justify-center px-2",
          )}
        >
          <Link href="/" className="flex items-center gap-2" aria-label="NEXUS Commerce home">
            <NexusMark className="size-7 rounded-[9px] p-[5px]" />
            {!collapsed ? (
              <span className="text-sm font-semibold tracking-[0.14em]">NEXUS</span>
            ) : null}
          </Link>
        </div>
        <SidebarNav orgSlug={org.slug} collapsed={collapsed} />
        <div className="border-t p-2">
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "w-full justify-start gap-2 text-muted-foreground",
              collapsed && "justify-center px-0",
            )}
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <Menu className="size-4" /> : <X className="size-4" />}
            {!collapsed ? "Collapse" : null}
          </Button>
        </div>
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[272px] p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-14 items-center gap-2 border-b border-[var(--line)] px-4">
            <NexusMark className="size-7 rounded-[9px] p-[5px]" />
            <span className="text-sm font-semibold tracking-[0.14em]">NEXUS</span>
          </div>
          <div className="flex h-[calc(100dvh-56px)] flex-col">
            <SidebarNav orgSlug={org.slug} collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-[var(--line)] bg-white/80 px-4 backdrop-blur-md sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </Button>
          <OrgSwitcher org={org} />
          <div className="ml-2 hidden min-w-0 flex-col md:flex">
            <span className="text-xs leading-4 text-muted-foreground">{sectionTitle.section}</span>
            <span className="truncate text-[13px] font-medium leading-4">{sectionTitle.label}</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <NotificationMenu orgId={org.id} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-9 gap-2 px-2" aria-label="User menu" data-testid="user-menu">
                  <Avatar className="size-7">
                    <AvatarFallback className="bg-muted text-xs font-medium">
                      {initials(user?.display_name ?? "User")}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-32 truncate text-sm sm:inline">
                    {user?.display_name}
                  </span>
                  <ChevronDown className="size-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-medium">{user?.display_name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push(`/app/${org.slug}/profile`)}>
                  <User className="size-4" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/onboarding")}>
                  <Building2 className="size-4" /> New workspace
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
