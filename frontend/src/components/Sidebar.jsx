import { NavLink } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  UserPlus,
  ScanLine,
  Users,
  Bell,
  History,
  Settings,
  Pill,
  User,
  Package,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { cn } from "../lib/utils";
import api from "../lib/api";

const navItems = [
  { label: "Main", items: [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/add-patient", icon: UserPlus, label: "Add Patient" },
    { to: "/scan-bill", icon: ScanLine, label: "Scan Bill / OMR" },
  ]},
  { label: "Management", items: [
    { to: "/patients", icon: Users, label: "All Patients", badge: "patientCount" },
    { to: "/stock", icon: Package, label: "Stock", badge: "orderCount" },
    { to: "/reminders", icon: Bell, label: "Reminders", badge: "pendingCount" },
    { to: "/history", icon: History, label: "History" },
  ]},
  { label: "Settings", items: [
    { to: "/settings", icon: Settings, label: "Settings" },
  ]},
];

export default function Sidebar() {
  const [stats, setStats] = useState({ patientCount: 0, pendingCount: 0, orderCount: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [statsRes, orderRes] = await Promise.all([
          api.get("/stats"),
          api.get("/stock/order-list"),
        ]);
        setStats({
          patientCount: statsRes.data.total_patients,
          pendingCount: statsRes.data.total_patients - statsRes.data.expired_count,
          orderCount: orderRes.data.length,
        });
      } catch (error) {
        console.error("Failed to fetch stats:", error);
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  const getBadgeValue = (badgeKey) => {
    if (badgeKey === "patientCount") return stats.patientCount;
    if (badgeKey === "pendingCount") return stats.pendingCount;
    if (badgeKey === "orderCount") return stats.orderCount;
    return 0;
  };

  const getBadgeColor = (badgeKey) => {
    if (badgeKey === "orderCount" && stats.orderCount > 0) {
      return "bg-red-500 text-white";
    }
    return "bg-amber-500 text-white";
  };

  return (
    <aside 
      className="fixed left-0 top-0 bottom-0 w-[260px] bg-emerald-700 flex-col z-50 hidden lg:flex"
      style={{ boxShadow: "4px 0 24px rgba(10, 95, 56, 0.18)" }}
      data-testid="sidebar"
    >
      {/* Logo */}
      <div className="px-6 py-6 border-b border-white/10">
        <div className="w-11 h-11 bg-white/15 rounded-xl flex items-center justify-center mb-3">
          <Pill className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-white text-xl font-bold font-heading leading-tight">
          MedRemind Pro
        </h1>
        <p className="text-white/50 text-[11px] tracking-widest uppercase mt-0.5">
          Patient Pill System
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {navItems.map((section, sIdx) => (
          <div key={sIdx} className="mb-4">
            <p className="text-white/40 text-[10px] tracking-[2px] uppercase px-3 mb-2">
              {section.label}
            </p>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium mb-0.5 transition-colors duration-200",
                    isActive
                      ? "bg-white/20 text-white"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  )
                }
              >
                <item.icon className="w-5 h-5" />
                <span className="flex-1">{item.label}</span>
                {item.badge && getBadgeValue(item.badge) > 0 && (
                  <Badge 
                    variant="secondary" 
                    className={`text-[10px] px-2 py-0.5 font-bold ${getBadgeColor(item.badge)}`}
                  >
                    {getBadgeValue(item.badge)}
                  </Badge>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* User Footer */}
      <div className="px-4 py-4 border-t border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center">
          <User className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="text-white text-sm font-semibold">Dr. Admin</p>
          <p className="text-white/50 text-xs">Pharmacist</p>
        </div>
      </div>
    </aside>
  );
}
