import { useState } from "react";
import { Outlet, useLocation, NavLink } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import { Menu, X, Pill, LayoutDashboard, UserPlus, ScanLine, Users, Package, Bell, History, Settings } from "lucide-react";
import { cn } from "../lib/utils";

const pageTitles = {
  "/": "Dashboard",
  "/add-patient": "Add New Patient",
  "/scan-bill": "Scan Bill / OMR",
  "/patients": "All Patients",
  "/stock": "Stock Management",
  "/reminders": "Reminder Schedule",
  "/history": "Message History",
  "/settings": "Settings",
};

const mobileNavItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/add-patient", icon: UserPlus, label: "Add Patient" },
  { to: "/scan-bill", icon: ScanLine, label: "Scan Bill" },
  { to: "/patients", icon: Users, label: "Patients" },
  { to: "/stock", icon: Package, label: "Stock" },
  { to: "/reminders", icon: Bell, label: "Reminders" },
  { to: "/history", icon: History, label: "History" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export default function Layout() {
  const location = useLocation();
  
  // Get page title, handle dynamic routes
  let pageTitle = pageTitles[location.pathname] || "Dashboard";
  if (location.pathname.startsWith("/edit-patient/")) {
    pageTitle = "Edit Patient";
  }
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <Sidebar />
      
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      
      {/* Mobile Sidebar */}
      <aside 
        className={cn(
          "fixed left-0 top-0 bottom-0 w-[280px] bg-emerald-700 flex flex-col z-50 lg:hidden transition-transform duration-300",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center">
              <Pill className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-white text-lg font-bold">MedRemind Pro</h1>
            </div>
          </div>
          <button 
            onClick={() => setMobileMenuOpen(false)}
            className="text-white/70 hover:text-white p-2"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {mobileNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-base font-medium mb-1 transition-colors",
                  isActive
                    ? "bg-white/20 text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )
              }
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      
      <main className="main-content lg:ml-[260px] lg:w-[calc(100%-260px)]">
        {/* Mobile Header */}
        <div className="lg:hidden bg-emerald-700 px-4 py-3 flex items-center gap-3 sticky top-0 z-30">
          <button 
            onClick={() => setMobileMenuOpen(true)}
            className="text-white p-2 -ml-2"
            data-testid="mobile-menu-btn"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2">
            <Pill className="w-5 h-5 text-white" />
            <span className="text-white font-bold">MedRemind Pro</span>
          </div>
        </div>
        
        <TopBar title={pageTitle} />
        <div className="flex-1 p-4 md:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </div>
      </main>
    </>
  );
}
