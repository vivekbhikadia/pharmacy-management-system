import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { MessageCircle, Send, X, Paperclip, FileText, Image, Video, Music, Trash2, Upload, Loader2, Download } from "lucide-react";
import { buildWhatsAppMessage } from "../lib/utils";
import { toast } from "sonner";
import api from "../lib/api";

export default function WhatsAppPreviewModal({
  open,
  onOpenChange,
  patient,
  onConfirm,
  onPatientUpdate,
}) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  if (!patient) return null;

  const message = buildWhatsAppMessage(patient);
  const currentTime = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const attachments = patient.attachments || [];

  const getFileIcon = (fileType) => {
    switch (fileType) {
      case 'pdf':
        return <FileText className="w-4 h-4 text-red-500" />;
      case 'image':
        return <Image className="w-4 h-4 text-blue-500" />;
      case 'video':
        return <Video className="w-4 h-4 text-purple-500" />;
      case 'audio':
        return <Music className="w-4 h-4 text-green-500" />;
      default:
        return <Paperclip className="w-4 h-4 text-slate-500" />;
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large. Maximum size is 10MB");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await api.post(`/patients/${patient.id}/attachments`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(`${file.name} attached successfully`);
      
      // Update patient with new attachment
      if (onPatientUpdate) {
        onPatientUpdate();
      }
    } catch (error) {
      console.error("Upload failed:", error);
      toast.error(error.response?.data?.detail || "Failed to upload file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    try {
      await api.delete(`/patients/${patient.id}/attachments/${attachmentId}`);
      toast.success("Attachment removed");
      if (onPatientUpdate) {
        onPatientUpdate();
      }
    } catch (error) {
      toast.error("Failed to remove attachment");
    }
  };

  const handleDownloadAttachment = (attachment) => {
    // Create download from base64 data
    const byteCharacters = atob(attachment.data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    
    let mimeType = 'application/octet-stream';
    if (attachment.file_type === 'pdf') mimeType = 'application/pdf';
    else if (attachment.file_type === 'image') mimeType = 'image/jpeg';
    else if (attachment.file_type === 'video') mimeType = 'video/mp4';
    else if (attachment.file_type === 'audio') mimeType = 'audio/mpeg';
    
    const blob = new Blob([byteArray], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = attachment.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSendWithAttachments = () => {
    // If there are attachments, show instructions
    if (attachments.length > 0) {
      toast.info(
        "WhatsApp will open with the message. To send attachments, use WhatsApp's attachment feature after the chat opens.",
        { duration: 5000 }
      );
    }
    onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] p-0 overflow-hidden max-h-[90vh]" data-testid="whatsapp-preview-modal">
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

        {/* Body - Scrollable */}
        <div className="p-6 overflow-y-auto max-h-[50vh]">
          {/* Message Preview */}
          <div className="wa-bubble p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
            {message}
          </div>
          <p className="text-right text-xs text-slate-400 mt-2">{currentTime}</p>

          {/* Attachments Section */}
          <div className="mt-6 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-semibold text-slate-700">
                  Attachments
                </span>
                {attachments.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {attachments.length}
                  </Badge>
                )}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".pdf,image/*,video/*,audio/*"
                onChange={handleFileUpload}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="gap-1 text-xs"
                data-testid="add-attachment-btn"
              >
                {uploading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                Add File
              </Button>
            </div>

            {attachments.length === 0 ? (
              <div className="text-center py-4 text-slate-400 text-sm bg-slate-50 rounded-lg">
                <Paperclip className="w-6 h-6 mx-auto mb-1 opacity-50" />
                No attachments yet
              </div>
            ) : (
              <div className="space-y-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200"
                    data-testid={`attachment-${att.id}`}
                  >
                    <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center border border-slate-200">
                      {getFileIcon(att.file_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 truncate">
                        {att.filename}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatFileSize(att.file_size)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                        onClick={() => handleDownloadAttachment(att)}
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                        onClick={() => handleDeleteAttachment(att.id)}
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {attachments.length > 0 && (
              <p className="text-xs text-amber-600 mt-3 bg-amber-50 p-2 rounded">
                💡 Tip: After WhatsApp opens, use the attachment button (📎) in WhatsApp to send these files.
              </p>
            )}
          </div>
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
            onClick={handleSendWithAttachments}
            className="btn-whatsapp gap-2 font-semibold"
            data-testid="confirm-send-wa-btn"
          >
            <Send className="w-4 h-4" />
            Send WhatsApp
            {attachments.length > 0 && (
              <Badge className="ml-1 bg-white/20 text-white text-xs">
                +{attachments.length} files
              </Badge>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
