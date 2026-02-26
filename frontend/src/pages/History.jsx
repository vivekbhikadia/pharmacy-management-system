import { useState, useEffect } from "react";
import { History as HistoryIcon, MessageCircle } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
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

export default function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await api.get("/history");
      setHistory(response.data);
    } catch (error) {
      console.error("Failed to fetch history:", error);
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusBadge = (status) => {
    switch (status.toLowerCase()) {
      case "delivered":
        return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "read":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "sent":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "failed":
        return "bg-red-100 text-red-700 border-red-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="history-loading">
        Loading history...
      </div>
    );
  }

  return (
    <Card data-testid="history-page">
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <HistoryIcon className="w-5 h-5 text-emerald-600" />
          <h3 className="text-lg font-bold text-slate-900 font-heading">
            WhatsApp Message History
          </h3>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-12">
            <MessageCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-700 mb-2">
              No Messages Yet
            </h3>
            <p className="text-slate-500">
              Send WhatsApp reminders to patients to see history here
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50">
                <TableHead className="text-xs font-bold text-slate-500 uppercase">
                  Date & Time
                </TableHead>
                <TableHead className="text-xs font-bold text-slate-500 uppercase">
                  Patient
                </TableHead>
                <TableHead className="text-xs font-bold text-slate-500 uppercase">
                  Mobile
                </TableHead>
                <TableHead className="text-xs font-bold text-slate-500 uppercase">
                  Medicines Reminded
                </TableHead>
                <TableHead className="text-xs font-bold text-slate-500 uppercase">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((item) => (
                <TableRow
                  key={item.id}
                  className="hover:bg-slate-50"
                  data-testid={`history-row-${item.id}`}
                >
                  <TableCell className="text-sm text-slate-600">
                    {formatDateTime(item.sent_at)}
                  </TableCell>
                  <TableCell className="font-semibold text-slate-800">
                    {item.patient_name}
                  </TableCell>
                  <TableCell className="text-sm text-slate-500">
                    {item.phone}
                  </TableCell>
                  <TableCell className="text-sm text-slate-600 max-w-xs truncate">
                    {item.medicines_sent}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={`text-xs font-bold border ${getStatusBadge(item.status)}`}
                    >
                      {item.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
