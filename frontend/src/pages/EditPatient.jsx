import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { UserPlus, Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { toast } from "sonner";
import api from "../lib/api";

const frequencies = ["Once daily", "Twice daily", "Thrice daily", "Every 8hrs", "Weekly"];
const timings = ["After food", "Before food", "With food", "Bedtime"];

const emptyMedicine = {
  name: "",
  dose: "",
  frequency: "Once daily",
  days: 30,
  timing: "After food",
};

export default function EditPatient() {
  const navigate = useNavigate();
  const { patientId } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "",
    doctor: "",
    prescription_date: "",
    reminder_time: "08:00",
    reminder_paused: false,
  });
  
  const [medicines, setMedicines] = useState([{ ...emptyMedicine }]);

  useEffect(() => {
    fetchPatient();
  }, [patientId]);

  const fetchPatient = async () => {
    try {
      const response = await api.get(`/patients/${patientId}`);
      const patient = response.data;
      
      setFormData({
        name: patient.name || "",
        phone: patient.phone || "",
        age: patient.age || "",
        gender: patient.gender || "",
        doctor: patient.doctor || "",
        prescription_date: patient.prescription_date || "",
        reminder_time: patient.reminder_time || "08:00",
        reminder_paused: patient.reminder_paused || false,
      });
      
      if (patient.medicines && patient.medicines.length > 0) {
        setMedicines(patient.medicines);
      }
    } catch (error) {
      console.error("Failed to fetch patient:", error);
      toast.error("Failed to load patient details");
      navigate("/patients");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleMedicineChange = (index, field, value) => {
    setMedicines((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addMedicineRow = () => {
    setMedicines((prev) => [...prev, { ...emptyMedicine }]);
  };

  const removeMedicineRow = (index) => {
    if (medicines.length === 1) {
      toast.error("At least one medicine is required");
      return;
    }
    setMedicines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePatient = async () => {
    if (!formData.name.trim() || !formData.phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }

    const validMedicines = medicines.filter((m) => m.name.trim());
    if (validMedicines.length === 0) {
      toast.error("At least one medicine with a name is required");
      return;
    }

    setSaving(true);
    try {
      const patientData = {
        ...formData,
        age: formData.age ? parseInt(formData.age, 10) : null,
        medicines: validMedicines.map((m) => ({
          ...m,
          days: parseInt(m.days, 10) || 30,
        })),
      };

      await api.put(`/patients/${patientId}`, patientData);
      toast.success(`Patient ${formData.name} updated successfully!`);
      navigate("/patients");
    } catch (error) {
      console.error("Failed to update patient:", error);
      toast.error("Failed to update patient");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500">
        Loading patient details...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto" data-testid="edit-patient-page">
      <Card className="overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 px-8 py-6 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/patients")}
            className="text-white hover:bg-white/20"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="w-12 h-12 bg-white/15 rounded-xl flex items-center justify-center">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white font-heading">
              Edit Patient
            </h2>
            <p className="text-white/80 text-sm mt-0.5">
              Update patient details and medicine schedule
            </p>
          </div>
        </div>

        <CardContent className="p-8 space-y-6">
          {/* Reminder Pause Toggle */}
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <p className="font-semibold text-slate-800">Pause Reminders</p>
              <p className="text-sm text-slate-500">Stop sending WhatsApp reminders for this patient</p>
            </div>
            <Switch
              checked={formData.reminder_paused}
              onCheckedChange={(checked) => handleInputChange("reminder_paused", checked)}
              data-testid="pause-reminder-switch"
            />
          </div>

          {/* Patient Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Patient Full Name *
              </Label>
              <Input
                id="name"
                placeholder="e.g. Ramesh Kumar"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                className="h-11"
                data-testid="edit-patient-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                WhatsApp Mobile Number *
              </Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+91 9876543210"
                value={formData.phone}
                onChange={(e) => handleInputChange("phone", e.target.value)}
                className="h-11"
                data-testid="edit-patient-phone-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-2">
              <Label htmlFor="age" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Age
              </Label>
              <Input
                id="age"
                type="number"
                placeholder="45"
                value={formData.age}
                onChange={(e) => handleInputChange("age", e.target.value)}
                className="h-11"
                data-testid="edit-patient-age-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gender" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Gender
              </Label>
              <Select
                value={formData.gender}
                onValueChange={(value) => handleInputChange("gender", value)}
              >
                <SelectTrigger className="h-11" data-testid="edit-patient-gender-select">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctor" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Doctor Name
              </Label>
              <Input
                id="doctor"
                placeholder="Dr. Suresh"
                value={formData.doctor}
                onChange={(e) => handleInputChange("doctor", e.target.value)}
                className="h-11"
                data-testid="edit-patient-doctor-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label htmlFor="date" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Prescription Date
              </Label>
              <Input
                id="date"
                type="date"
                value={formData.prescription_date}
                onChange={(e) => handleInputChange("prescription_date", e.target.value)}
                className="h-11"
                data-testid="edit-patient-date-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Reminder Time (Daily)
              </Label>
              <Input
                id="time"
                type="time"
                value={formData.reminder_time}
                onChange={(e) => handleInputChange("reminder_time", e.target.value)}
                className="h-11"
                data-testid="edit-patient-time-input"
              />
            </div>
          </div>

          {/* Medicine Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200">
              <span className="font-bold text-slate-800 flex items-center gap-2">
                💊 Medicine List
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={addMedicineRow}
                className="gap-1.5"
                data-testid="edit-add-medicine-btn"
              >
                <Plus className="w-4 h-4" />
                Add Medicine
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="text-xs font-bold text-slate-500 uppercase">Medicine Name</TableHead>
                  <TableHead className="text-xs font-bold text-slate-500 uppercase">Dosage</TableHead>
                  <TableHead className="text-xs font-bold text-slate-500 uppercase">Frequency</TableHead>
                  <TableHead className="text-xs font-bold text-slate-500 uppercase w-24">Days</TableHead>
                  <TableHead className="text-xs font-bold text-slate-500 uppercase">Timing</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {medicines.map((med, index) => (
                  <TableRow key={index} data-testid={`edit-medicine-row-${index}`}>
                    <TableCell>
                      <Input
                        placeholder="Metformin 500mg"
                        value={med.name}
                        onChange={(e) => handleMedicineChange(index, "name", e.target.value)}
                        className="h-9"
                        data-testid={`edit-medicine-name-${index}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder="1 tablet"
                        value={med.dose}
                        onChange={(e) => handleMedicineChange(index, "dose", e.target.value)}
                        className="h-9"
                        data-testid={`edit-medicine-dose-${index}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Select
                        value={med.frequency}
                        onValueChange={(value) => handleMedicineChange(index, "frequency", value)}
                      >
                        <SelectTrigger className="h-9" data-testid={`edit-medicine-freq-${index}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {frequencies.map((f) => (
                            <SelectItem key={f} value={f}>{f}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        placeholder="30"
                        value={med.days}
                        onChange={(e) => handleMedicineChange(index, "days", e.target.value)}
                        className="h-9 w-20"
                        data-testid={`edit-medicine-days-${index}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Select
                        value={med.timing}
                        onValueChange={(value) => handleMedicineChange(index, "timing", value)}
                      >
                        <SelectTrigger className="h-9" data-testid={`edit-medicine-timing-${index}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {timings.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeMedicineRow(index)}
                        className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                        data-testid={`edit-delete-medicine-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-6 border-t border-slate-200">
            <Button
              variant="outline"
              onClick={() => navigate("/patients")}
              className="gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Cancel
            </Button>
            <Button
              onClick={handleSavePatient}
              disabled={saving}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
              data-testid="save-edit-patient-btn"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
