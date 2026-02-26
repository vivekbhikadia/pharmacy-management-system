import { useState, useEffect } from "react";
import { Clock, MessageCircle, Bell } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import api from "../lib/api";
import { formatTime, buildWhatsAppMessage, sendWhatsApp } from "../lib/utils";
import WhatsAppPreviewModal from "../components/WhatsAppPreviewModal";

export default function Reminders() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showWAModal, setShowWAModal] = useState(false);

  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    try {
      const response = await api.get("/patients");
      // Filter out expired patients
      const activePatients = response.data.filter((p) => {
        if (!p.medicines || p.medicines.length === 0) return true;
        const minDays = Math.min(...p.medicines.map((m) => m.days));
        return minDays > 0;
      });
      setPatients(activePatients);
    } catch (error) {
      console.error("Failed to fetch patients:", error);
      toast.error("Failed to load reminders");
    } finally {
      setLoading(false);
    }
  };

  const handleSendWA = (patient) => {
    setSelectedPatient(patient);
    setShowWAModal(true);
  };

  const handleConfirmSendWA = async () => {
    if (!selectedPatient) return;

    const message = buildWhatsAppMessage(selectedPatient);
    sendWhatsApp(selectedPatient.phone, message);

    try {
      await api.post("/history", {
        patient_id: selectedPatient.id,
        patient_name: selectedPatient.name,
        phone: selectedPatient.phone,
        medicines_sent: selectedPatient.medicines.map((m) => m.name).join(", "),
        status: "Sent",
      });
      toast.success(`WhatsApp sent to ${selectedPatient.name}!`);
    } catch (error) {
      console.error("Failed to log history:", error);
    }

    setShowWAModal(false);
    setSelectedPatient(null);
  };

  // Generate reminder items from patients and their medicines
  const reminderItems = patients.flatMap((patient) =>
    patient.medicines?.map((med, idx) => ({
      patient,
      medicine: med,
      key: `${patient.id}-${idx}`,
    })) || []
  );

  // Sort by reminder time
  reminderItems.sort((a, b) => {
    const timeA = a.patient.reminder_time || "08:00";
    const timeB = b.patient.reminder_time || "08:00";
    return timeA.localeCompare(timeB);
  });

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="reminders-loading">
        Loading reminders...
      </div>
    );
  }

  if (reminderItems.length === 0) {
    return (
      <Card className="p-12 text-center" data-testid="no-reminders">
        <Bell className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Active Reminders</h3>
        <p className="text-slate-500">Add patients with medicines to see reminders here</p>
      </Card>
    );
  }

  return (
    <div className="space-y-3" data-testid="reminders-page">
      {reminderItems.map(({ patient, medicine, key }, index) => {
        // Simulate sent status for first few items
        const isSent = index < 2;
        
        return (
          <Card
            key={key}
            className="flex items-center gap-4 p-4 border-slate-100 hover:border-emerald-200 transition-colors duration-200"
            data-testid={`reminder-item-${key}`}
          >
            {/* Time */}
            <div className="text-center min-w-[70px]">
              <p className="text-lg font-bold text-emerald-600">
                {formatTime(patient.reminder_time)}
              </p>
              <p className="text-xs text-slate-400 font-medium">Daily</p>
            </div>

            {/* Divider */}
            <div className="w-0.5 h-12 bg-gradient-to-b from-emerald-600 to-emerald-400 rounded-full flex-shrink-0" />

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-slate-900">{patient.name}</p>
              <p className="text-sm text-slate-500 flex items-center gap-2 truncate">
                <MessageCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {patient.phone}
                <span className="text-slate-300">|</span>
                💊 {medicine.name} – {medicine.dose}
              </p>
            </div>

            {/* Status Badge */}
            <Badge
              className={`text-xs font-bold ${
                isSent
                  ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                  : "bg-blue-100 text-blue-700 border-blue-200"
              }`}
            >
              {isSent ? "Sent ✓" : "Scheduled"}
            </Badge>

            {/* Action */}
            <Button
              size="sm"
              onClick={() => handleSendWA(patient)}
              className="btn-whatsapp text-xs font-semibold"
              data-testid={`reminder-wa-btn-${key}`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WA
            </Button>
          </Card>
        );
      })}

      {/* WhatsApp Preview Modal */}
      <WhatsAppPreviewModal
        open={showWAModal}
        onOpenChange={setShowWAModal}
        patient={selectedPatient}
        onConfirm={handleConfirmSendWA}
      />
    </div>
  );
}
