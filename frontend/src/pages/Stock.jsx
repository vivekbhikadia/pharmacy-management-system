import { useState, useEffect } from "react";
import {
  Package,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ShoppingCart,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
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

export default function Stock() {
  const [stock, setStock] = useState([]);
  const [orderList, setOrderList] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const [activeTab, setActiveTab] = useState("stock");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [stockRes, orderRes, availRes] = await Promise.all([
        api.get("/stock"),
        api.get("/stock/order-list"),
        api.get("/stock/check-availability"),
      ]);
      setStock(stockRes.data);
      setOrderList(orderRes.data);
      setAvailability(availRes.data);
    } catch (error) {
      console.error("Failed to fetch stock data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith(".xlsx") && !file.name.endsWith(".xls")) {
      toast.error("Please upload an Excel file (.xlsx or .xls)");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await api.post("/stock/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(`${response.data.items_imported} medicines imported from ${file.name}`);
      fetchData();
    } catch (error) {
      console.error("Failed to upload stock file:", error);
      toast.error(error.response?.data?.detail || "Failed to upload stock file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleClearStock = async () => {
    try {
      await api.delete("/stock");
      toast.success("Stock cleared successfully");
      fetchData();
    } catch (error) {
      toast.error("Failed to clear stock");
    }
    setShowClearDialog(false);
  };

  const handleDeleteItem = async (itemId) => {
    try {
      await api.delete(`/stock/${itemId}`);
      toast.success("Item deleted");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete item");
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "in_stock":
        return (
          <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            In Stock
          </Badge>
        );
      case "low_stock":
        return (
          <Badge className="bg-amber-100 text-amber-700 border-amber-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Low Stock
          </Badge>
        );
      case "out_of_stock":
        return (
          <Badge className="bg-red-100 text-red-700 border-red-200">
            <XCircle className="w-3 h-3 mr-1" />
            Out of Stock
          </Badge>
        );
      case "not_found":
        return (
          <Badge className="bg-slate-100 text-slate-700 border-slate-200">
            <XCircle className="w-3 h-3 mr-1" />
            Not in Stock File
          </Badge>
        );
      default:
        return null;
    }
  };

  const getQuantityClass = (qty) => {
    if (qty <= 0) return "text-red-600 font-bold";
    if (qty <= 10) return "text-amber-600 font-bold";
    return "text-emerald-600 font-bold";
  };

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-500" data-testid="stock-loading">
        Loading stock data...
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="stock-page">
      {/* Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Package className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 font-heading">
                  Stock Management
                </h2>
                <p className="text-sm text-slate-500">
                  Upload your stock file to check medicine availability
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={fetchData}
                className="gap-2"
                data-testid="refresh-stock-btn"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </Button>
              
              <label>
                <input
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
                <Button
                  asChild
                  className="bg-emerald-600 hover:bg-emerald-700 gap-2 cursor-pointer"
                  disabled={uploading}
                >
                  <span data-testid="upload-stock-btn">
                    <Upload className="w-4 h-4" />
                    {uploading ? "Uploading..." : "Upload Stock File"}
                  </span>
                </Button>
              </label>

              {stock.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => setShowClearDialog(true)}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  data-testid="clear-stock-btn"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>

          {/* File format hint */}
          <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-5 h-5 text-slate-500 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Excel File Format
                </p>
                <p className="text-sm text-slate-500">
                  Upload .xlsx file with columns: <strong>Medicine Name</strong> (Column A), <strong>Quantity</strong> (Column B). First row should be headers.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-slate-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
              <Package className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">{stock.length}</p>
              <p className="text-xs text-slate-500">Total Stock Items</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">
                {availability.filter((a) => a.status === "in_stock").length}
              </p>
              <p className="text-xs text-slate-500">Medicines In Stock</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">
                {availability.filter((a) => a.status === "low_stock").length}
              </p>
              <p className="text-xs text-slate-500">Low Stock</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-100">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{orderList.length}</p>
              <p className="text-xs text-slate-500">Need to Order</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-slate-100 p-1">
          <TabsTrigger value="stock" className="data-[state=active]:bg-white" data-testid="stock-tab">
            <Package className="w-4 h-4 mr-2" />
            Stock List ({stock.length})
          </TabsTrigger>
          <TabsTrigger value="availability" className="data-[state=active]:bg-white" data-testid="availability-tab">
            <CheckCircle className="w-4 h-4 mr-2" />
            Availability Check ({availability.length})
          </TabsTrigger>
          <TabsTrigger value="orders" className="data-[state=active]:bg-white" data-testid="orders-tab">
            <ShoppingCart className="w-4 h-4 mr-2" />
            Order List ({orderList.length})
          </TabsTrigger>
        </TabsList>

        {/* Stock List Tab */}
        <TabsContent value="stock">
          <Card>
            <CardContent className="p-0">
              {stock.length === 0 ? (
                <div className="p-12 text-center">
                  <Package className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-2">
                    No Stock Data
                  </h3>
                  <p className="text-slate-500 mb-4">
                    Upload your Excel stock file to get started
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/50">
                      <TableHead className="text-xs font-bold text-slate-500 uppercase">
                        Medicine Name
                      </TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                        Quantity
                      </TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                        Status
                      </TableHead>
                      <TableHead className="w-16"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stock.map((item) => (
                      <TableRow key={item.id} className="hover:bg-slate-50" data-testid={`stock-row-${item.id}`}>
                        <TableCell className="font-medium text-slate-800">
                          {item.medicine_name}
                        </TableCell>
                        <TableCell className={`text-center ${getQuantityClass(item.quantity)}`}>
                          {item.quantity}
                        </TableCell>
                        <TableCell className="text-center">
                          {item.quantity <= 0 ? (
                            <Badge className="bg-red-100 text-red-700">Out of Stock</Badge>
                          ) : item.quantity <= 10 ? (
                            <Badge className="bg-amber-100 text-amber-700">Low Stock</Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-700">In Stock</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteItem(item.id)}
                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                            data-testid={`delete-stock-${item.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Availability Tab */}
        <TabsContent value="availability">
          <Card>
            <CardContent className="p-0">
              {availability.length === 0 ? (
                <div className="p-12 text-center">
                  <CheckCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-2">
                    No Patients to Check
                  </h3>
                  <p className="text-slate-500">
                    Add patients with medicines to check availability
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/50">
                      <TableHead className="text-xs font-bold text-slate-500 uppercase">
                        Patient Name
                      </TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase">
                        Medicine
                      </TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                        Stock Qty
                      </TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availability.map((item, idx) => (
                      <TableRow key={idx} className="hover:bg-slate-50" data-testid={`availability-row-${idx}`}>
                        <TableCell className="font-medium text-slate-800">
                          {item.patient_name}
                        </TableCell>
                        <TableCell className="text-slate-600">
                          {item.medicine_name}
                        </TableCell>
                        <TableCell className={`text-center ${getQuantityClass(item.stock_quantity)}`}>
                          {item.stock_quantity}
                        </TableCell>
                        <TableCell className="text-center">
                          {getStatusBadge(item.status)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Order List Tab */}
        <TabsContent value="orders">
          <Card>
            <CardContent className="p-0">
              {orderList.length === 0 ? (
                <div className="p-12 text-center">
                  <ShoppingCart className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-2">
                    No Orders Needed
                  </h3>
                  <p className="text-slate-500">
                    All patient medicines are in stock!
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-4 bg-red-50 border-b border-red-100">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                      <p className="text-sm font-semibold text-red-700">
                        {orderList.length} medicines need to be ordered
                      </p>
                    </div>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50/50">
                        <TableHead className="text-xs font-bold text-slate-500 uppercase">
                          Medicine
                        </TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase">
                          Required By
                        </TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                          Current Stock
                        </TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                          Required Qty
                        </TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase text-center">
                          Status
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderList.map((item, idx) => (
                        <TableRow
                          key={idx}
                          className={`hover:bg-slate-50 ${
                            item.status === "out_of_stock" ? "bg-red-50/50" : ""
                          }`}
                          data-testid={`order-row-${idx}`}
                        >
                          <TableCell className="font-semibold text-slate-800">
                            {item.medicine_name}
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="text-slate-700">{item.patient_name}</p>
                              <p className="text-xs text-slate-400">{item.patient_phone}</p>
                            </div>
                          </TableCell>
                          <TableCell className={`text-center ${getQuantityClass(item.current_stock)}`}>
                            {item.current_stock}
                          </TableCell>
                          <TableCell className="text-center font-medium text-slate-700">
                            {item.required_quantity}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.status === "out_of_stock" ? (
                              <Badge className="bg-red-100 text-red-700 border-red-200">
                                <XCircle className="w-3 h-3 mr-1" />
                                Out of Stock
                              </Badge>
                            ) : (
                              <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                                <AlertTriangle className="w-3 h-3 mr-1" />
                                Low Stock
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Clear Stock Dialog */}
      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent data-testid="clear-stock-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear All Stock Data?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete all stock items. You can upload a new file after clearing.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cancel-clear-btn">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleClearStock}
              className="bg-red-500 hover:bg-red-600"
              data-testid="confirm-clear-btn"
            >
              Clear Stock
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
