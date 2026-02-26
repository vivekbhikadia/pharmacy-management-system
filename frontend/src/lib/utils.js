import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Build WhatsApp message for a patient
export function buildWhatsAppMessage(patient, template) {
  const defaultTemplate = `🏥 *MedRemind Pro*

Dear *{name}*,

Your medicine reminder for today:

{medicine_list}

💊 Please take medicines as prescribed by *{doctor}*.
⏰ Reminder time: {time}{urgency}

— Your Pharmacy Team
_Reply STOP to unsubscribe_`;

  const medicineList = patient.medicines
    .map((m, i) => {
      const daysStatus = m.days > 0 ? `${m.days} days` : "⚠️ EXPIRED";
      return `  ${i + 1}. *${m.name}*
     ${m.dose} | ${m.frequency} | ${m.timing}
     📅 Days left: ${daysStatus}`;
    })
    .join("\n\n");

  const minDays = Math.min(...patient.medicines.map((m) => m.days));
  const urgency =
    minDays <= 3 ? "\n\n🔴 *URGENT: Please refill your medicines soon!*" : "";

  const message = (template || defaultTemplate)
    .replace("{name}", patient.name)
    .replace("{medicine_list}", medicineList)
    .replace("{doctor}", patient.doctor || "Your Doctor")
    .replace("{time}", patient.reminder_time || "08:00")
    .replace("{urgency}", urgency)
    .replace("{days_left}", minDays > 0 ? `${minDays} days` : "⚠️ EXPIRED");

  return message;
}

// Open WhatsApp with message
export function sendWhatsApp(phone, message) {
  const cleanPhone = phone.replace(/\D/g, "");
  const encodedMessage = encodeURIComponent(message);
  window.open(`https://wa.me/${cleanPhone}?text=${encodedMessage}`, "_blank");
}

// Get status based on medicine days
export function getPatientStatus(patient) {
  if (!patient.medicines || patient.medicines.length === 0) {
    return { status: "active", label: "Active", variant: "success" };
  }
  
  const minDays = Math.min(...patient.medicines.map((m) => m.days));
  
  if (minDays <= 0) {
    return { status: "expired", label: "Expired", variant: "critical" };
  }
  if (minDays <= 5) {
    return { status: "warn", label: "Low Stock", variant: "warning" };
  }
  return { status: "active", label: "Active", variant: "success" };
}

// Get badge class based on days remaining
export function getDaysBadgeClass(days) {
  if (days <= 0) return "bg-red-100 text-red-700 border-red-200";
  if (days <= 5) return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-emerald-100 text-emerald-700 border-emerald-200";
}

// Format date
export function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Format time for display
export function formatTime(timeString) {
  if (!timeString) return "";
  const [hours, minutes] = timeString.split(":");
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}
