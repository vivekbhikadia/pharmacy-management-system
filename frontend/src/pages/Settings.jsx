import { useState, useEffect, useRef } from "react";
import { 
  Settings as SettingsIcon, 
  Save, 
  Key, 
  Clock, 
  Bell, 
  MessageSquare,
  Download,
  Upload,
  HardDrive,
  CheckCircle,
  AlertTriangle,
  Loader2
} from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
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

const defaultTemplate = `🏥 *MedRemind Pro*

Dear {name}, 

Your daily medicine reminder:
{medicine_list}

💊 Please take your medicines as prescribed.
📅 Days remaining: {days_left}

— Your Pharmacist`;

export default function Settings() {
  const [settings, setSettings] = useState({
    whatsapp_api_key: "",
    whatsapp_phone_id: "",
    default_reminder_time: "08:00",
    low_days_alert: 3,
    message_template: defaultTemplate,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [restoreFile, setRestoreFile] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get("/settings");
      setSettings(response.data);
    } catch (error) {
      console.error("Failed to fetch settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put("/settings", settings);
      toast.success("Settings saved successfully!");
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  // Backup function - downloads data as JSON file
  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const response = await api.get("/backup");
      const backupData = response.data;
      
      // Create filename with date
      const date = new Date().toISOString().split('T')[0];
      const filename = `medremind_backup_${date}.json`;
      
      // Create blob and download
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      toast.success(`Backup saved as ${filename}`, {
        description: `Patients: ${backupData.patients?.length || 0}, Stock: ${backupData.stock?.length || 0}`
      });
    } catch (error) {
      console.error("Backup failed:", error);
      toast.error("Failed to create backup");
    } finally {
      setBackingUp(false);
    }
  };

  // Handle file selection for restore
  const handleRestoreFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (!file.name.endsWith('.json')) {
      toast.error("Please select a valid backup file (.json)");
      return;
    }
    
    setRestoreFile(file);
    setShowRestoreDialog(true);
  };

  // Restore function - reads JSON file and sends to API
  const handleRestore = async () => {
    if (!restoreFile) return;
    
    setRestoring(true);
    setShowRestoreDialog(false);
    
    try {
      // Read the file
      const fileContent = await restoreFile.text();
      const backupData = JSON.parse(fileContent);
      
      // Validate backup structure
      if (!backupData.version || !backupData.backup_date) {
        toast.error("Invalid backup file format");
        setRestoring(false);
        return;
      }
      
      // Send to restore API
      const response = await api.post("/restore", backupData);
      
      toast.success("Data restored successfully!", {
        description: `Patients: ${response.data.restored.patients}, Stock: ${response.data.restored.stock}`
      });
      
      // Reload page to reflect changes
      setTimeout(() => {
        window.location.reload();
      }, 1500);
      
    } catch (error) {
      console.error("Restore failed:", error);
      if (error instanceof SyntaxError) {
        toast.error("Invalid backup file - could not parse JSON");
      } else {
        toast.error(error.response?.data?.detail || "Failed to restore backup");
      }
    } finally {
      setRestoring(false);
      setRestoreFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="settings-loading">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6" data-testid="settings-page">
      {/* Main Settings Card */}
      <Card className="overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 px-8 py-6 flex items-center gap-4">
          <div className="w-12 h-12 bg-white/15 rounded-xl flex items-center justify-center">
            <SettingsIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white font-heading">
              System Settings
            </h2>
            <p className="text-white/80 text-sm mt-0.5">
              Configure WhatsApp API and reminder preferences
            </p>
          </div>
        </div>

        <CardContent className="p-8 space-y-8">
          {/* WhatsApp API Settings */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Key className="w-5 h-5 text-emerald-600" />
              <h3 className="font-semibold text-slate-800">WhatsApp API Configuration</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="api_key" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  WhatsApp Business API Key
                </Label>
                <Input
                  id="api_key"
                  type="password"
                  placeholder="Enter API key..."
                  value={settings.whatsapp_api_key}
                  onChange={(e) => handleChange("whatsapp_api_key", e.target.value)}
                  className="h-11"
                  data-testid="api-key-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone_id" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  WhatsApp Phone Number ID
                </Label>
                <Input
                  id="phone_id"
                  placeholder="+91-XXXXXXXXXX"
                  value={settings.whatsapp_phone_id}
                  onChange={(e) => handleChange("whatsapp_phone_id", e.target.value)}
                  className="h-11"
                  data-testid="phone-id-input"
                />
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3">
              Note: Currently using WhatsApp Web links (wa.me). For automated messaging, integrate the official WhatsApp Business API.
            </p>
          </div>

          {/* Reminder Settings */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-emerald-600" />
              <h3 className="font-semibold text-slate-800">Reminder Preferences</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="reminder_time" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  Default Reminder Time
                </Label>
                <Input
                  id="reminder_time"
                  type="time"
                  value={settings.default_reminder_time}
                  onChange={(e) => handleChange("default_reminder_time", e.target.value)}
                  className="h-11"
                  data-testid="reminder-time-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="low_days" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  Low Medicines Alert (Days Before)
                </Label>
                <Input
                  id="low_days"
                  type="number"
                  min="1"
                  max="10"
                  value={settings.low_days_alert}
                  onChange={(e) => handleChange("low_days_alert", parseInt(e.target.value, 10) || 3)}
                  className="h-11"
                  data-testid="low-days-input"
                />
              </div>
            </div>
          </div>

          {/* Message Template */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="w-5 h-5 text-emerald-600" />
              <h3 className="font-semibold text-slate-800">Message Template</h3>
            </div>
            <div className="space-y-2">
              <Label htmlFor="template" className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                Custom WhatsApp Message Template
              </Label>
              <Textarea
                id="template"
                value={settings.message_template}
                onChange={(e) => handleChange("message_template", e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                data-testid="message-template-textarea"
              />
              <p className="text-xs text-slate-400">
                Available placeholders: {"{name}"}, {"{medicine_list}"}, {"{days_left}"}, {"{doctor}"}, {"{time}"}
              </p>
            </div>
          </div>

          {/* Save Button */}
          <div className="pt-6 border-t border-slate-200 flex justify-end">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-emerald-600 hover:bg-emerald-700 gap-2"
              data-testid="save-settings-btn"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Backup & Restore Card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-8 py-6 flex items-center gap-4">
          <div className="w-12 h-12 bg-white/15 rounded-xl flex items-center justify-center">
            <HardDrive className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white font-heading">
              Backup & Restore
            </h2>
            <p className="text-white/80 text-sm mt-0.5">
              Save your data to a file or restore from a previous backup
            </p>
          </div>
        </div>

        <CardContent className="p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Backup Section */}
            <div className="p-6 bg-emerald-50 rounded-xl border border-emerald-200">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Download className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">Backup Data</h3>
                  <p className="text-xs text-slate-500">Download all data as a file</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 mb-4">
                Creates a backup file containing all patients, stock, history, and settings. 
                Save it to your computer, USB drive, or cloud storage.
              </p>
              <Button
                onClick={handleBackup}
                disabled={backingUp}
                className="w-full bg-emerald-600 hover:bg-emerald-700 gap-2"
                data-testid="backup-btn"
              >
                {backingUp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Backup...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Download Backup
                  </>
                )}
              </Button>
            </div>

            {/* Restore Section */}
            <div className="p-6 bg-amber-50 rounded-xl border border-amber-200">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Upload className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">Restore Data</h3>
                  <p className="text-xs text-slate-500">Load data from a backup file</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 mb-4">
                Select a backup file from your computer, USB drive, or cloud storage to restore all data.
                <span className="text-amber-700 font-medium"> This will replace current data.</span>
              </p>
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                onChange={handleRestoreFileSelect}
                className="hidden"
                data-testid="restore-file-input"
              />
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={restoring}
                variant="outline"
                className="w-full border-amber-300 text-amber-700 hover:bg-amber-100 gap-2"
                data-testid="restore-btn"
              >
                {restoring ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Restoring...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Select Backup File
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Info Note */}
          <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-slate-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-700">Important Notes:</p>
                <ul className="text-sm text-slate-500 mt-1 list-disc list-inside space-y-1">
                  <li>Backup files contain all your data in JSON format</li>
                  <li>Store backups in multiple locations for safety</li>
                  <li>Restoring will <strong>replace</strong> all existing data</li>
                  <li>Backup regularly to prevent data loss</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Restore Confirmation Dialog */}
      <AlertDialog open={showRestoreDialog} onOpenChange={setShowRestoreDialog}>
        <AlertDialogContent data-testid="restore-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Confirm Data Restore
            </AlertDialogTitle>
            <AlertDialogDescription>
              <p className="mb-2">
                You are about to restore data from: <strong>{restoreFile?.name}</strong>
              </p>
              <p className="text-amber-600 font-medium">
                Warning: This will replace ALL existing data (patients, stock, history, settings).
                This action cannot be undone.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cancel-restore-btn">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRestore}
              className="bg-amber-500 hover:bg-amber-600"
              data-testid="confirm-restore-btn"
            >
              <Upload className="w-4 h-4 mr-2" />
              Restore Data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
