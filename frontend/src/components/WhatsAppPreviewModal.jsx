import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { MessageCircle, Send, X } from "lucide-react";
import { buildWhatsAppMessage } from "../lib/utils";

export default function WhatsAppPreviewModal({
  open,
  onOpenChange,
  patient,
  onConfirm,
}) {
  if (!patient) return null;

  const message = buildWhatsAppMessage(patient);
  const currentTime = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden" data-testid="whatsapp-preview-modal">
        {/* Header */}
        <div className="bg-[#25D366] px-6 py-5 flex items-center gap-4">
          <MessageCircle className="w-8 h-8 text-white" />
          <div>
            <DialogTitle className="text-white text-lg font-bold m-0">
              WhatsApp Preview
            </DialogTitle>
            <p className="text-white/85 text-sm mt-0.5">
              Sending to: {patient.phone}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="wa-bubble p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
            {message}
          </div>
          <p className="text-right text-xs text-slate-400 mt-2">{currentTime}</p>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t border-slate-100 gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="gap-2"
            data-testid="cancel-wa-btn"
          >
            <X className="w-4 h-4" />
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            className="btn-whatsapp gap-2 font-semibold"
            data-testid="confirm-send-wa-btn"
          >
            <Send className="w-4 h-4" />
            Send WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
