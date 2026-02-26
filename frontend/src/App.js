import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import AddPatient from "./pages/AddPatient";
import EditPatient from "./pages/EditPatient";
import ScanBill from "./pages/ScanBill";
import AllPatients from "./pages/AllPatients";
import Reminders from "./pages/Reminders";
import History from "./pages/History";
import Settings from "./pages/Settings";
import Stock from "./pages/Stock";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="add-patient" element={<AddPatient />} />
            <Route path="edit-patient/:patientId" element={<EditPatient />} />
            <Route path="scan-bill" element={<ScanBill />} />
            <Route path="patients" element={<AllPatients />} />
            <Route path="stock" element={<Stock />} />
            <Route path="reminders" element={<Reminders />} />
            <Route path="history" element={<History />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
        <Toaster position="bottom-right" richColors />
      </div>
    </BrowserRouter>
  );
}

export default App;
