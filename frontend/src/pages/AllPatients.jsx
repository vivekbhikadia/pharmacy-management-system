import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Trash2, User, AlertTriangle, Package, Edit, PauseCircle, PlayCircle } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";
import { toast } from "sonner";
import api from "../lib/api";
import {
  getPatientStatus,
  getDaysBadgeClass,
  buildWhatsAppMessage,
  sendWhatsApp,
} from "../lib/utils";
import WhatsAppPreviewModal from "../components/WhatsAppPreviewModal";

export default function AllPatients() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [stockAvailability, setStockAvailability] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showWAModal, setShowWAModal] = useState(false);
  const [deletePatientId, setDeletePatientId] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [patientsRes, availRes] = await Promise.all([
        api.get("/patients"),
        api.get("/stock/check-availability"),
      ]);
      setPatients(patientsRes.data);
      setStockAvailability(availRes.data);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Failed to load patients");
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = fetchData;

  const getStockStatus = (patientId, medicineName) => {
    const item = stockAvailability.find(
      (a) => a.patient_id === patientId && a.medicine_name === medicineName
    );
    return item ? item.status : null;
  };

  const getStockQty = (patientId, medicineName) => {
    const item = stockAvailability.find(
      (a) => a.patient_id === patientId && a.medicine_name === medicineName
    );
    return item ? item.stock_quantity : null;
  };

  const getRequiredQty = (patientId, medicineName) => {
    const item = stockAvailability.find(
      (a) => a.patient_id === patientId && a.medicine_name === medicineName
    );
    return item ? item.required_quantity : null;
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

  const handleDeletePatient = async () => {
    if (!deletePatientId) return;

    try {
      await api.delete(`/patients/${deletePatientId}`);
      setPatients((prev) => prev.filter((p) => p.id !== deletePatientId));
      toast.success("Patient removed");
    } catch (error) {
      console.error("Failed to delete patient:", error);
      toast.error("Failed to delete patient");
    }

    setDeletePatientId(null);
  };

  const handleTogglePause = async (patient) => {
    const newPausedState = !patient.reminder_paused;
    try {
      await api.put(`/patients/${patient.id}`, {
        reminder_paused: newPausedState,
      });
      
      // Update local state
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patient.id ? { ...p, reminder_paused: newPausedState } : p
        )
      );
      
      toast.success(
        newPausedState
          ? `Reminders paused for ${patient.name}`
          : `Reminders resumed for ${patient.name}`
      );
    } catch (error) {
      console.error("Failed to toggle pause:", error);
      toast.error("Failed to update reminder status");
    }
  };

  const getInitials = (name) => {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  const getStatusBadgeClass = (variant) => {
    switch (variant) {
      case "success":
        return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "warning":
        return "bg-amber-100 text-amber-700 border-amber-200";
      case "critical":
        return "bg-red-100 text-red-700 border-red-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="patients-loading">
        Loading patients...
      </div>
    );
  }

  if (patients.length === 0) {
    return (
      <Card className="p-12 text-center" data-testid="no-patients">
        <User className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Patients Yet</h3>
        <p className="text-slate-500 mb-4">Add your first patient to get started</p>
        <Button
          onClick={() => (window.location.href = "/add-patient")}
          className="bg-emerald-600 hover:bg-emerald-700"
          data-testid="add-first-patient-btn"
        >
          Add Patient
        </Button>
      </Card>
    );
  }

  return (
    <div data-testid="all-patients-page">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {patients.map((patient) => {
          const { label, variant } = getPatientStatus(patient);
          return (
            <Card
              key={patient.id}
              className="overflow-hidden card-hover border-slate-100 hover:border-emerald-200 transition-colors duration-200"
              data-testid={`patient-card-${patient.id}`}
            >
              {/* Header */}
              <div className="px-5 py-4 flex items-center gap-3 border-b border-slate-100">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-100 to-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-lg font-heading flex-shrink-0">
                  {getInitials(patient.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900 truncate">
                      {patient.name}
                    </h3>
                    {patient.reminder_paused && (
                      <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-[9px] px-1.5">
                        <PauseCircle className="w-2.5 h-2.5 mr-0.5" />
                        Paused
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <MessageCircle className="w-3 h-3" />
                    {patient.phone}
                    {patient.age && (
                      <>
                        <span className="mx-1">|</span>
                        {patient.age}y {patient.gender}
                      </>
                    )}
                  </p>
                </div>
                <Badge
                  className={`text-[10px] font-bold border ${getStatusBadgeClass(variant)}`}
                >
                  {label}
                </Badge>
              </div>

              {/* Medicine List */}
              <CardContent className="p-4">
                <div className="space-y-2">
                  {patient.medicines?.map((med, idx) => {
                    const stockStatus = getStockStatus(patient.id, med.name);
                    const stockQty = getStockQty(patient.id, med.name);
                    const requiredQty = getRequiredQty(patient.id, med.name);
                    const isShort = stockStatus === "out_of_stock" || stockStatus === "low_stock" || stockStatus === "not_found";
                    
                    return (
                      <div
                        key={idx}
                        className={`flex items-center gap-2 p-2 rounded-lg ${
                          isShort ? "bg-red-50 border border-red-100" : "bg-slate-50"
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          isShort ? "bg-red-500" : "bg-emerald-500"
                        }`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {med.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {med.dose} · {med.frequency} · {med.timing}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {/* Stock Status Badge */}
                          {stockStatus && (
                            <Badge
                              variant="outline"
                              className={`text-[9px] font-bold ${
                                stockStatus === "in_stock"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : stockStatus === "low_stock"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-red-50 text-red-700 border-red-200"
                              }`}
                              title={`Stock: ${stockQty} | Required: ${requiredQty}`}
                            >
                              {stockStatus === "in_stock" ? (
                                <><Package className="w-2.5 h-2.5 mr-0.5" />{stockQty}</>
                              ) : stockStatus === "low_stock" ? (
                                <><AlertTriangle className="w-2.5 h-2.5 mr-0.5" />{stockQty}/{requiredQty}</>
                              ) : (
                                <><AlertTriangle className="w-2.5 h-2.5 mr-0.5" />SHORT</>
                              )}
                            </Badge>
                          )}
                          {/* Days Badge */}
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-bold ${getDaysBadgeClass(med.days)}`}
                          >
                            {med.days}d left
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>

              {/* Actions */}
              <div className="px-4 py-3 border-t border-slate-100 flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleSendWA(patient)}
                  className="btn-whatsapp text-xs font-semibold flex-1"
                  disabled={patient.reminder_paused}
                  data-testid={`send-wa-btn-${patient.id}`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send WA
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTogglePause(patient)}
                  className={`text-xs ${
                    patient.reminder_paused
                      ? "text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                      : "text-orange-600 border-orange-200 hover:bg-orange-50"
                  }`}
                  data-testid={`pause-btn-${patient.id}`}
                >
                  {patient.reminder_paused ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      Resume
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" />
                      Pause
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/edit-patient/${patient.id}`)}
                  className="text-xs"
                  data-testid={`edit-btn-${patient.id}`}
                >
                  <Edit className="w-3.5 h-3.5" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setDeletePatientId(patient.id)}
                  className="h-8 w-8 text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600"
                  data-testid={`delete-btn-${patient.id}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* WhatsApp Preview Modal */}
      <WhatsAppPreviewModal
        open={showWAModal}
        onOpenChange={setShowWAModal}
        patient={selectedPatient}
        onConfirm={handleConfirmSendWA}
        onPatientUpdate={() => {
          fetchData();
          // Re-fetch the selected patient to get updated attachments
          if (selectedPatient) {
            api.get(`/patients/${selectedPatient.id}`).then(res => {
              setSelectedPatient(res.data);
            });
          }
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletePatientId}
        onOpenChange={() => setDeletePatientId(null)}
      >
        <AlertDialogContent data-testid="delete-patient-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Patient?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the patient
              record and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cancel-delete-btn">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeletePatient}
              className="bg-red-500 hover:bg-red-600"
              data-testid="confirm-delete-btn"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
