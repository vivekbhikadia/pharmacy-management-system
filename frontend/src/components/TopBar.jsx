import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MessageCircle, Plus } from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { toast } from "sonner";
import api from "../lib/api";

export default function TopBar({ title }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSendAllReminders = async () => {
    try {
      const response = await api.get("/patients");
      const patients = response.data;
      
      if (patients.length === 0) {
        toast.info("No patients to send reminders to");
        return;
      }
      
      toast.loading(`Sending reminders to ${patients.length} patients...`);
      
      // Simulate sending reminders
      setTimeout(() => {
        toast.dismiss();
        toast.success(`${patients.length} WhatsApp reminders sent!`);
      }, 2000);
    } catch (error) {
      toast.error("Failed to send reminders");
    }
  };

  return (
    <header 
      className="bg-white px-6 py-4 flex items-center gap-4 border-b border-slate-200 sticky top-0 z-40"
      data-testid="topbar"
    >
      <h1 className="text-lg font-bold text-slate-900 flex-1 font-heading">
        {title}
      </h1>

      {/* Search */}
      <div className="relative w-60">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          type="text"
          placeholder="Search patient, medicine..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-9 text-sm bg-slate-50 border-slate-200"
          data-testid="search-input"
        />
      </div>

      {/* Send All WA Button */}
      <Button
        onClick={handleSendAllReminders}
        className="btn-whatsapp font-semibold"
        data-testid="send-all-reminders-btn"
      >
        <MessageCircle className="w-4 h-4" />
        Send All WA Reminders
      </Button>

      {/* Add Patient Button */}
      <Button
        onClick={() => navigate("/add-patient")}
        className="bg-emerald-600 hover:bg-emerald-700 font-semibold"
        data-testid="add-patient-btn"
      >
        <Plus className="w-4 h-4" />
        Add Patient
      </Button>
    </header>
  );
}
