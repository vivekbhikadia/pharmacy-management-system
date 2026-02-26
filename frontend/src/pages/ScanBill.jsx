import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ScanLine, Upload, CheckCircle, ArrowRight, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { toast } from "sonner";

// Mock extracted medicines from OCR
const mockExtractedMedicines = [
  { name: "Metformin 1000mg", dose: "1 tablet", frequency: "Twice daily", timing: "After food", days: 30 },
  { name: "Glimepiride 2mg", dose: "1 tablet", frequency: "Once daily", timing: "Before food", days: 30 },
  { name: "Losartan 50mg", dose: "1 tablet", frequency: "Once daily", timing: "With food", days: 30 },
];

export default function ScanBill() {
  const navigate = useNavigate();
  const [uploadedImage, setUploadedImage] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [extractedMeds, setExtractedMeds] = useState([]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setUploadedImage(event.target.result);
        setExtractedMeds([]);
        
        // Simulate OCR scanning
        setScanning(true);
        toast.loading("Scanning prescription...");
        
        setTimeout(() => {
          setScanning(false);
          toast.dismiss();
          setExtractedMeds(mockExtractedMedicines);
          toast.success("Prescription scanned! Medicines extracted.");
        }, 1500);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTransferToForm = () => {
    // Store extracted medicines in sessionStorage to transfer to AddPatient form
    sessionStorage.setItem("extractedMedicines", JSON.stringify(extractedMeds));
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
              Bill Scanner / OMR Upload
            </h2>
          </div>
          <p className="text-slate-500 mb-8">
            Upload a prescription photo or bill copy to auto-extract medicine details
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
                      Upload Prescription Image
                    </p>
                    <p className="text-sm text-slate-400">
                      Take a photo of the bill or prescription
                    </p>
                  </>
                )}
              </label>

              {uploadedImage && (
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
                    <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-slate-500">Scanning prescription...</p>
                  </div>
                ) : extractedMeds.length === 0 ? (
                  <div className="py-8 text-center text-slate-400">
                    <Upload className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p>Upload an image to extract medicines</p>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-emerald-600 font-semibold mb-3">
                      ✅ Extracted {extractedMeds.length} medicines
                    </p>
                    <div className="space-y-2">
                      {extractedMeds.map((med, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 p-3 bg-white rounded-lg border border-slate-200"
                          data-testid={`extracted-med-${index}`}
                        >
                          <CheckCircle className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-semibold text-slate-800">{med.name}</p>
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

              {/* Note */}
              <div className="mt-4 p-4 bg-amber-50 rounded-lg border border-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-amber-800 font-semibold">Note:</p>
                    <p className="text-sm text-amber-700">
                      OCR/OMR scanning is simulated. In production, integrate with Google Vision API or Tesseract.js for real text extraction.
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
