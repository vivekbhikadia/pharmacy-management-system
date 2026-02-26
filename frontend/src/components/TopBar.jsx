import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MessageCircle, Plus, X, User, CheckCircle } from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Badge } from "./ui/badge";
import api from "../lib/api";
import { buildWhatsAppMessage, sendWhatsApp } from "../lib/utils";

export default function TopBar({ title }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [patients, setPatients] = useState([]);
  const [sentPatients, setSentPatients] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSendAllReminders = async () => {
    setLoading(true);
    try {
      const response = await api.get("/patients");
      const allPatients = response.data;
      
      // Filter out paused patients
      const activePatients = allPatients.filter(p => !p.reminder_paused && p.medicines?.length > 0);
      
      if (activePatients.length === 0) {
        toast.info("No active patients with medicines to send reminders to");
        setLoading(false);
        return;
      }
      
      setPatients(activePatients);
      setSentPatients([]);
      setShowReminderModal(true);
    } catch (error) {
      toast.error("Failed to fetch patients");
    } finally {
      setLoading(false);
    }
  };

  const handleSendToPatient = async (patient) => {
    const message = buildWhatsAppMessage(patient);
    sendWhatsApp(patient.phone, message);
    
    // Log to history
    try {
      await api.post("/history", {
        patient_id: patient.id,
        patient_name: patient.name,
        phone: patient.phone,
        medicines_sent: patient.medicines.map((m) => m.name).join(", "),
        status: "Sent",
      });
    } catch (error) {
      console.error("Failed to log history:", error);
    }
    
    setSentPatients(prev => [...prev, patient.id]);
    toast.success(`WhatsApp opened for ${patient.name}`);
  };

  const handleSendAllSequentially = async () => {
    const unsent = patients.filter(p => !sentPatients.includes(p.id));
    
    if (unsent.length === 0) {
      toast.info("All reminders already sent!");
      return;
    }

    // Send first unsent patient
    const patient = unsent[0];
    await handleSendToPatient(patient);
  };

  const getInitials = (name) => {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  return (
    <>
      <header 
        className="bg-white px-6 py-4 flex items-center gap-4 border-b border-slate-200 sticky top-0 z-40"
        data-testid="topbar"
      >
        <h1 className="text-lg font-bold text-slate-900 flex-1 font-heading">
          {title}
        </h1>

        {/* Search */}
        <div className="relative w-60 hidden md:block">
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
          disabled={loading}
        >
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">Send All WA Reminders</span>
          <span className="sm:hidden">Send All</span>
        </Button>

        {/* Add Patient Button */}
        <Button
          onClick={() => navigate("/add-patient")}
          className="bg-emerald-600 hover:bg-emerald-700 font-semibold"
          data-testid="add-patient-btn"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Add Patient</span>
        </Button>
      </header>

      {/* Send All Reminders Modal */}
      <Dialog open={showReminderModal} onOpenChange={setShowReminderModal}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-hidden flex flex-col" data-testid="send-all-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-green-600" />
              Send WhatsApp Reminders
            </DialogTitle>
            <DialogDescription>
              Click on each patient to send their reminder. Due to browser security, reminders open one at a time.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex items-center justify-between py-2 border-b">
            <span className="text-sm text-slate-600">
              {sentPatients.length} of {patients.length} sent
            </span>
            <Button
              size="sm"
              onClick={handleSendAllSequentially}
              className="btn-whatsapp"
              disabled={sentPatients.length === patients.length}
            >
              <MessageCircle className="w-4 h-4" />
              Send Next
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 py-2">
            {patients.map((patient) => {
              const isSent = sentPatients.includes(patient.id);
              return (
                <div
                  key={patient.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                    isSent 
                      ? "bg-emerald-50 border-emerald-200" 
                      : "bg-white border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 cursor-pointer"
                  }`}
                  onClick={() => !isSent && handleSendToPatient(patient)}
                  data-testid={`reminder-patient-${patient.id}`}
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-100 to-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-sm flex-shrink-0">
                    {getInitials(patient.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{patient.name}</p>
                    <p className="text-xs text-slate-500">{patient.phone} · {patient.medicines?.length || 0} medicines</p>
                  </div>
                  {isSent ? (
                    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Sent
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      className="btn-whatsapp"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSendToPatient(patient);
                      }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {sentPatients.length === patients.length && patients.length > 0 && (
            <div className="pt-3 border-t">
              <div className="flex items-center justify-center gap-2 text-emerald-600">
                <CheckCircle className="w-5 h-5" />
                <span className="font-semibold">All reminders sent!</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
