import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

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

export default function Layout() {
  const location = useLocation();
  const pageTitle = pageTitles[location.pathname] || "Dashboard";

  return (
    <>
      <Sidebar />
      <main className="main-content">
        <TopBar title={pageTitle} />
        <div className="flex-1 p-6 md:p-8">
          <Outlet />
        </div>
      </main>
    </>
  );
}
