import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ScanLine, Upload, CheckCircle, ArrowRight, AlertTriangle, Loader2, Package } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { toast } from "sonner";
import api from "../lib/api";

export default function ScanBill() {
  const navigate = useNavigate();
  const [uploadedImage, setUploadedImage] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [extractedMeds, setExtractedMeds] = useState([]);
  const [ocrError, setOcrError] = useState("");

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    // Read file as base64
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64Image = event.target.result;
      setUploadedImage(base64Image);
      setExtractedMeds([]);
      setOcrError("");

      // Call OCR API
      setScanning(true);
      toast.loading("Scanning prescription with AI...");

      try {
        const response = await api.post("/ocr/scan", {
          image_base64: base64Image
        });

        toast.dismiss();

        if (response.data.success && response.data.medicines.length > 0) {
          setExtractedMeds(response.data.medicines);
          toast.success(`Found ${response.data.medicines.length} medicines!`);
        } else if (response.data.error) {
          setOcrError(response.data.error);
          toast.error("OCR failed: " + response.data.error);
        } else {
          setOcrError("No medicines found in the image. Please try a clearer image.");
          toast.warning("No medicines detected in the image");
        }
      } catch (error) {
        toast.dismiss();
        console.error("OCR error:", error);
        const errorMsg = error.response?.data?.detail || "Failed to scan prescription";
        setOcrError(errorMsg);
        toast.error(errorMsg);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTransferToForm = () => {
    // Store extracted medicines in sessionStorage to transfer to AddPatient form
    // Convert qty to days if days not properly set
    const medsForForm = extractedMeds.map(med => ({
      name: med.name,
      dose: med.dose,
      frequency: med.frequency,
      timing: med.timing,
      days: med.days || 30,
      qty: med.qty || 0
    }));
    sessionStorage.setItem("extractedMedicines", JSON.stringify(medsForForm));
    toast.success("Medicines transferred to form!");
    navigate("/add-patient");
  };

  return (
    <div className="max-w-4xl mx-auto" data-testid="scan-bill-page">
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center gap-3 mb-2">
            <ScanLine className="w-6 h-6 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-900 font-heading">
              Prescription Scanner (AI-Powered OCR)
            </h2>
          </div>
          <p className="text-slate-500 mb-8">
            Upload a prescription or bill image to automatically extract medicine name and quantity
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Upload Area */}
            <div>
              <label
                className={`flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl cursor-pointer transition-colors duration-200 ${
                  uploadedImage
                    ? "border-emerald-300 bg-emerald-50/50"
                    : "border-slate-200 bg-slate-50/50 hover:bg-emerald-50 hover:border-emerald-300"
                }`}
                data-testid="scan-upload-area"
              >
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={scanning}
                />
                {uploadedImage ? (
                  <img
                    src={uploadedImage}
                    alt="Uploaded prescription"
                    className="max-h-56 max-w-full object-contain rounded-lg"
                  />
                ) : (
                  <>
                    <Upload className="w-12 h-12 text-slate-400 mb-3" />
                    <p className="font-semibold text-slate-700">
                      Upload Prescription / Bill Image
                    </p>
                    <p className="text-sm text-slate-400">
                      Take a photo of the prescription or pharmacy bill
                    </p>
                  </>
                )}
              </label>

              {uploadedImage && !scanning && (
                <label className="mt-3 block">
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileUpload}
                  />
                  <Button variant="outline" className="w-full" asChild>
                    <span>Upload Different Image</span>
                  </Button>
                </label>
              )}
            </div>

            {/* Extracted Results */}
            <div>
              <div className="bg-slate-50 rounded-xl p-5">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-4">
                  Extracted Medicines
                </h4>

                {scanning ? (
                  <div className="py-8 text-center">
                    <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto mb-3" />
                    <p className="text-slate-600 font-medium">AI is reading your prescription...</p>
                    <p className="text-sm text-slate-400 mt-1">Extracting medicine names and quantities</p>
                  </div>
                ) : ocrError ? (
                  <div className="py-6 text-center">
                    <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
                    <p className="text-amber-700 font-medium">Could not extract medicines</p>
                    <p className="text-sm text-slate-500 mt-1">{ocrError}</p>
                    <p className="text-sm text-slate-400 mt-2">Try uploading a clearer image</p>
                  </div>
                ) : extractedMeds.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    <Upload className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p>Upload an image to extract medicines</p>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-emerald-600 font-semibold mb-3">
                      <CheckCircle className="w-4 h-4 inline mr-1" />
                      Extracted {extractedMeds.length} medicines
                    </p>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {extractedMeds.map((med, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 p-3 bg-white rounded-lg border border-slate-200"
                          data-testid={`extracted-med-${index}`}
                        >
                          <CheckCircle className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-800">{med.name}</p>
                              {med.qty > 0 && (
                                <Badge className="bg-blue-100 text-blue-700 border-blue-200">
                                  <Package className="w-3 h-3 mr-1" />
                                  Qty: {med.qty}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-slate-500">
                              {med.dose} · {med.frequency} · {med.timing} · {med.days} days
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {extractedMeds.length > 0 && (
                <Button
                  onClick={handleTransferToForm}
                  className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700 gap-2"
                  data-testid="transfer-to-form-btn"
                >
                  <ArrowRight className="w-4 h-4" />
                  Transfer to Patient Form
                </Button>
              )}

              {/* Info Note */}
              <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-start gap-2">
                  <ScanLine className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-blue-800 font-semibold">AI-Powered OCR</p>
                    <p className="text-sm text-blue-700">
                      Extracts <strong>Medicine Name</strong> and <strong>Quantity</strong> from prescription/bill images. Works best with clear, well-lit photos.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
