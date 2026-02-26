import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Save, Key, Clock, Bell, MessageSquare } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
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

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="settings-loading">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto" data-testid="settings-page">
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
    </div>
  );
}
