import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Users, MessageCircle, AlertTriangle, XCircle, Clock } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import api from "../lib/api";
import { formatTime, buildWhatsAppMessage, sendWhatsApp } from "../lib/utils";
import WhatsAppPreviewModal from "../components/WhatsAppPreviewModal";

const statCards = [
  {
    key: "total_patients",
    label: "Total Patients",
    icon: Users,
    color: "emerald",
    trend: "+2 this week",
  },
  {
    key: "wa_sent_today",
    label: "WA Sent Today",
    icon: MessageCircle,
    color: "cyan",
    trend: "+4 from yesterday",
  },
  {
    key: "low_medicine_count",
    label: "Low Medicine Days",
    icon: AlertTriangle,
    color: "amber",
    trend: "≤ 3 days remaining",
  },
  {
    key: "expired_count",
    label: "Expired / Completed",
    icon: XCircle,
    color: "red",
    trend: "Needs renewal",
  },
];

const colorClasses = {
  emerald: {
    icon: "text-emerald-600",
    num: "text-emerald-600",
    accent: "bg-emerald-500",
    border: "hover:border-emerald-200",
  },
  cyan: {
    icon: "text-cyan-600",
    num: "text-cyan-600",
    accent: "bg-cyan-500",
    border: "hover:border-cyan-200",
  },
  amber: {
    icon: "text-amber-500",
    num: "text-amber-500",
    accent: "bg-amber-500",
    border: "hover:border-amber-200",
  },
  red: {
    icon: "text-red-500",
    num: "text-red-500",
    accent: "bg-red-500",
    border: "hover:border-red-200",
  },
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    total_patients: 0,
    wa_sent_today: 0,
    low_medicine_count: 0,
    expired_count: 0,
  });
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showWAModal, setShowWAModal] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, patientsRes] = await Promise.all([
        api.get("/stats"),
        api.get("/patients"),
      ]);
      setStats(statsRes.data);
      setPatients(patientsRes.data.slice(0, 5)); // Show top 5 for today's reminders
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
      toast.error("Failed to load dashboard data");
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
    
    // Log to history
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

  return (
    <div className="space-y-8" data-testid="dashboard">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const colors = colorClasses[stat.color];
          return (
            <Card
              key={stat.key}
              className={`relative overflow-hidden card-hover border-slate-100 ${colors.border} transition-colors duration-200`}
              data-testid={`stat-${stat.key}`}
            >
              {/* Accent decoration */}
              <div className={`stat-card-accent ${colors.accent}`} />
              
              <CardContent className="p-6">
                <stat.icon className={`w-7 h-7 ${colors.icon} mb-3`} />
                <p className={`text-4xl font-bold ${colors.num} mb-1`}>
                  {loading ? "..." : stats[stat.key]}
                </p>
                <p className="text-slate-500 text-sm">{stat.label}</p>
                <p className={`text-xs font-semibold mt-2 ${colors.icon}`}>
                  ↑ {stat.trend}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Today's Reminders */}
      <div>
        <h2 className="text-lg font-bold text-slate-900 mb-4 font-heading">
          Today's Reminders
        </h2>
        
        {loading ? (
          <Card className="p-8 text-center text-slate-500">
            Loading reminders...
          </Card>
        ) : patients.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-slate-500 mb-4">No patients yet</p>
            <Button
              onClick={() => navigate("/add-patient")}
              className="bg-emerald-600 hover:bg-emerald-700"
              data-testid="add-first-patient-btn"
            >
              Add Your First Patient
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {patients.map((patient) => (
              <Card
                key={patient.id}
                className="flex items-center gap-4 p-4 border-slate-100 hover:border-emerald-200 transition-colors duration-200"
                data-testid={`reminder-card-${patient.id}`}
              >
                {/* Time */}
                <div className="text-center min-w-[70px]">
                  <p className="text-lg font-bold text-emerald-600">
                    {formatTime(patient.reminder_time)}
                  </p>
                  <p className="text-xs text-slate-400 font-medium">Today</p>
                </div>
                
                {/* Divider */}
                <div className="w-0.5 h-12 bg-gradient-to-b from-emerald-600 to-emerald-400 rounded-full" />
                
                {/* Info */}
                <div className="flex-1">
                  <p className="font-semibold text-slate-900">{patient.name}</p>
                  <p className="text-sm text-slate-500 flex items-center gap-2">
                    <MessageCircle className="w-3.5 h-3.5" />
                    {patient.phone}
                    <span className="text-slate-300">|</span>
                    {patient.medicines?.length || 0} medicine(s)
                  </p>
                </div>
                
                {/* Action */}
                <Button
                  onClick={() => handleSendWA(patient)}
                  className="btn-whatsapp font-semibold"
                  data-testid={`send-wa-btn-${patient.id}`}
                >
                  <MessageCircle className="w-4 h-4" />
                  Send WA
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>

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
