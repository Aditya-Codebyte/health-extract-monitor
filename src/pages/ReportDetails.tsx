import { useState, useEffect, Fragment, useMemo } from "react";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/hooks/useAuth";
import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  User,
  Calendar,
  Building,
  FileText,
  Loader2,
  Eye,
  Download,
  History,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  Minus,
  Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from 'sonner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter, // Add this
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useReport } from "@/hooks/useReport";
import { useTestResults } from "@/hooks/useTestResults";
import { usePatient } from "@/hooks/usePatient";
import { useExtraInfo } from "@/hooks/useExtraInfo";
import { PlusCircle } from "lucide-react";
import { DialogTrigger } from "@/components/ui/dialog";
// Add these imports
import { useFormValidation } from "@/hooks/useFormValidation";
import { extraInfoSchema } from "@/lib/validations";
interface Report {
  id: string;
  original_filename: string | null;
  lab_name: string | null;
  lab_no: string | null;
  collection_date: string | null;
  report_date: string | null;
  submitter_name: string;
  patient_id: string | null;
  confidence: number | null;
  created_at?: string | null;
  // ADDED: Retrieve the raw JSON snapshot to get historical age/gender
  raw_json?: {
    patient?: {
      name?: string;
      age?: string | number;
      gender?: string;
    };
  } | null;
}

interface Patient {
  id: string;
  patient_name: string | null;
  patients_nickname: string | null;
  submitter_name: string;
  relation: string;
  age: string | null;
  gender: string | null;
}

interface TestResult {
  id: string;
  test_name: string;
  test_category: string | null;
  result_value: string | null;
  numeric_value: string | null;
  unit: string | null;
  ref_low: string | null;
  ref_high: string | null;
  flag: string | null;
  standard_test_name: string | null;
  loinc_code: string | null;
  original_name: string | null;
  report_id?: string;
  test_date?: string | null;
  group_key?: string | null;
  match_type?: "loinc" | "fuzzy" | null;
  match_confidence?: number | null;
  match_color?: "green" | "blue" | null;
  canonical_test_key?: string | null;
}

interface ExtraInfo {
  phone: string | null;
  email: string | null;
  address: string | null;
  emergency_contact: string | null;
  blood_group: string | null;
  allergies: string | null;
  notes: string | null;
}

interface UploadedFile {
  id: string;
  view_url: string;
  download_url?: string;
  filename: string;
}

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"];

const getGroupingKey = (test: TestResult): string | null => {
  if (test.canonical_test_key) {
    return `CANON:${test.canonical_test_key}`;
  }
  if (test.loinc_code) {
    return `LOINC:${test.loinc_code}`;
  }
  if ((test as any).group_key) {
    return `FUZZY:${(test as any).group_key}`;
  }
  return null;
};


// Helper component for the Sparkline Chart
const Sparkline = ({ data, width = 120, height = 40 }: { data: number[]; width?: number; height?: number }) => {
  if (data.length < 2) return <div className="text-xs text-muted-foreground h-10 flex items-center">Not enough data</div>;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);

  const padding = 2;
  const safeHeight = height - padding * 2;

  const points = data.map((val, i) => {
    const x = i * stepX;
    const normalizedY = ((val - min) / range) * safeHeight;
    const y = safeHeight - normalizedY + padding;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        points={points}
        className="text-primary"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={width}
        cy={data.length > 0 ? (safeHeight - ((data[data.length - 1] - min) / range) * safeHeight + padding) : 0}
        r="3"
        className="fill-primary"
      />
    </svg>
  );
};

const ReportDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  if (!user?.id) {
    console.warn("User not available in ReportDetails");
  }
  


  // Use React Query hooks
  // Note: Ensure your useReport hook fetches the 'raw_json' column
  const { data: report, isLoading: reportLoading } = useReport(id);
  const { data: testResults = [], isLoading: testsLoading } = useTestResults(id);
  
  const { data: patient, isLoading: patientLoading } = usePatient(report?.patient_id);
  const { data: extraInfo } = useExtraInfo(report?.patient_id);

  // Local state
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [patientReports, setPatientReports] = useState<Report[]>([]);
  const [historyData, setHistoryData] = useState<Record<string, TestResult[]>>({});
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);
  // Extra Info Dialog State
  const [isExtraInfoOpen, setIsExtraInfoOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form fields (same as Processing.tsx)
  // Form Validation Hook
  const { 
    values: formValues, 
    setValues: setFormValues, 
    errors, 
    handleChange, 
    validate 
  } = useFormValidation(
    {
      phone: "",
      email: "",
      address: "",
      emergency_contact: "",
      blood_group: "",
      allergies: "",
      notes: "",
    },
    extraInfoSchema
  );

  const loading = reportLoading || testsLoading || (!!report?.patient_id && patientLoading);

  // 1. Populate form when data loads (Sanitize "null" strings)
  useEffect(() => {
    if (extraInfo) {
      const clean = (val: any) => 
        (val === null || val === "null" || val === undefined) ? "" : String(val);

      setFormValues({
        phone: clean(extraInfo.phone),
        email: clean(extraInfo.email),
        address: clean(extraInfo.address),
        emergency_contact: clean(extraInfo.emergency_contact),
        blood_group: clean(extraInfo.blood_group),
        allergies: clean(extraInfo.allergies),
        notes: clean(extraInfo.notes),
      });
    }
  }, [extraInfo]); // Removed setFormValues dependency to prevent loops

  const displayableExtraInfo = useMemo(() => {
    if (!extraInfo) return [];
  
    const labels: Record<string, string> = {
      phone: "Phone Number",
      email: "Email Address",
      address: "Address",
      emergency_contact: "Emergency Contact",
      blood_group: "Blood Group",
      allergies: "Allergies",
      notes: "Notes",
    };
  
    return Object.entries(extraInfo)
      .filter(([key, value]) => {
        // Logic: Must have a label AND value must be truthy AND not "null" string
        return (
          labels[key] && 
          value !== null && 
          value !== undefined && 
          String(value).trim() !== "" && 
          String(value).toLowerCase() !== "null"
        );
      })
      .map(([key, value]) => ({
        label: labels[key],
        value: value as string,
      }));
  }, [extraInfo]);
  // 2. Filter data for Display (Hide empty/null fields)

  // 3. Save Handler with Validation
  const handleSaveExtraInfo = async () => {
    if (!validate()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    if (!report?.patient_id || !id) {
      toast.error("Patient or report not linked");
      return;
    }

    setIsSaving(true);

    const payload = {
      patient_id: report.patient_id,
      report_id: id,
      ...formValues
    };

    try {
      const resp = await fetch(import.meta.env.VITE_WEBHOOK_EXTRA_INFO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) throw new Error("Failed to save");

      toast.success("Information saved successfully");
      
      // Refresh Data
      await queryClient.invalidateQueries({ queryKey: queryKeys.extraInfo(report.patient_id) });
      
      // Close Modal (Using the correct state variable)
      setIsExtraInfoOpen(false);

    } catch (error) {
      console.error("❌ Extra-info error:", error);
      toast.error("Failed to save information");
    } finally {
      setIsSaving(false);
    }
  };
  
  
  

  // Fetch uploaded file and patient reports
  useEffect(() => {
    if (!id || !report) return;

    const fetchAdditionalData = async () => {
      try {
        
    
        // 2️⃣ Fetch patient reports list
        const reportsResp = await fetch(import.meta.env.VITE_WEBHOOK_DASHBOARD, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: user.id }),
        });
    
        if (reportsResp.ok) {
          const reports = await reportsResp.json();
          setPatientReports(reports || []);
        }
      } catch (err) {
        console.error("Failed fetching additional data:", err);
      }
    };    

    fetchAdditionalData();
  }, [id, report]);

  useEffect(() => {
    if (patient && testResults.length > 0 && patientReports.length > 0) {
      fetchHistoryData();
    }
  }, [patient, testResults, patientReports]);

  const fetchHistoryData = async () => {
    if (!testResults.length || !patientReports.length) return;
  
    const historyReportIds = patientReports
      .filter(r => r.id !== id)
      .map(r => r.id);
  
    if (historyReportIds.length === 0) return;
  
    // Collect all possible grouping keys
    const groupingKeys = testResults
      .map(getGroupingKey)
      .filter((k): k is string => !!k);
  
    if (groupingKeys.length === 0) return;
  
    const resp = await fetch(import.meta.env.VITE_WEBHOOK_TEST_RESULTS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        report_ids: historyReportIds,
      }),
    });
    
    if (!resp.ok) return;
    
    const historyResults = await resp.json();
    
  
    const grouped: Record<string, TestResult[]> = {};
  
    historyResults.forEach(res => {
      const key = getGroupingKey(res);
      if (!key) return;
  
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(res);
    });
  
    setHistoryData(grouped);
  };
  

  const getFlagColor = (flag: string | null) => {
    if (!flag) return "";
    const lowerFlag = flag.toLowerCase();
    if (lowerFlag === "high" || lowerFlag === "h" || lowerFlag === "critical high") {
      return "bg-destructive/10 text-destructive";
    }
    if (lowerFlag === "low" || lowerFlag === "l" || lowerFlag === "critical low") {
      return "bg-yellow-100 text-yellow-700";
    }
    if (lowerFlag === "normal" || lowerFlag === "n") {
      return "bg-success/10 text-success";
    }
    return "bg-yellow-100 text-yellow-700";
  };

  const formatReferenceRange = (low: string | null, high: string | null) => {
    if (!low && !high) return "-";
    if (low && high) return `${low} - ${high}`;
    if (low) return `> ${low}`;
    if (high) return `< ${high}`;
    return "-";
  };

  const getHistoryDate = (result: TestResult) => {
    if (result.test_date) return result.test_date;
    if (!result.report_id) return "Unknown Date";
    const r = patientReports.find(pr => pr.id === result.report_id);
    return r?.collection_date || r?.report_date || r?.created_at?.split('T')[0] || "Unknown Date";
  };

  const getDiff = (current: number, previous: number) => {
    const diff = current - previous;
    const percent = previous !== 0 ? (diff / previous) * 100 : 0;
    return { diff, percent };
  };

  const handleDeleteReport = async () => {
    if (!window.confirm("Are you sure you want to delete this report? This action cannot be undone.")) {
      return;
    }
  
    try {
      const response = await fetch(import.meta.env.VITE_WEBHOOK_DELETE_REPORT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          report_id: id,
        }),
      });
  
      if (response.ok) {
        toast.success("Report deleted successfully");
        sessionStorage.removeItem("uploadData");
        sessionStorage.setItem("forceHomeRefresh", "true");
        // setTimeout(() => {
        //   navigate("/home", { replace: true });
        // }, 3000);
        navigate("/home", { replace: true });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to delete report");
      }
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to delete report");
    }
  };
  

  const openPreviewAndEnsureFile = async () => {
    try {
      const response = await fetch(import.meta.env.VITE_WEBHOOK_REPORT_VIEW, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report_id: id, patient_id: report?.patient_id, }), // ensure 'id' is available from useParams
      });
  
      const result = await response.json();
  
      if (result.url) {
        // ✅ Update the state with the new URL
        // We map 'url' from the API to 'view_url' for the iframe
        setUploadedFile((prev: any) => ({
          ...prev,
          view_url: result.url,
        }));
        setPreviewOpen(true);
      } else {
        toast.error("Could not generate report preview link.");
      }
    } catch (error) {
      console.error("Preview error:", error);
      toast.error("Failed to load report preview.");
    }
  };
  
  

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Report not found</p>
      </div>
    );
  }

  // --- DYNAMIC DATA EXTRACTION STRATEGY ---
  // 1. Try to get specific data from the report snapshot (raw_json) first.
  //    This ensures we show "Age 21" for the old report even if the patient is now 76.
  // 2. Fallback to the current Patient Table data if snapshot is missing.
  
  const reportSnapshot = report.raw_json?.patient;

  const displayNickname = patient?.patients_nickname || "Health Report";
  
  // Prefer Name from report snapshot, fallback to Patient DB name, then nickname
  const displayName = reportSnapshot?.name || patient?.patient_name || patient?.patients_nickname || "Patient";
  
  // Prefer Age/Gender from report snapshot (historical accuracy)
  const displayAge = reportSnapshot?.age || patient?.age;
  const displayGender = reportSnapshot?.gender || patient?.gender;
  
  // Relation is usually consistent across reports for the same 'patient_id' profile
  const displayRelation = patient?.relation;

  // Replace the existing useMemo with this:



  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="h-1 bg-primary w-full" />
        <div className="py-6">
          <div className="container flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo-cb.png`} alt="CodeByte" className="h-10" />
          </div>
        </div>
      </header>

      <main className="container py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/home")}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Button>

        {/* Report Header */}
        <div className="bg-card border border-border rounded-lg p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="min-w-0 flex-1 mr-4">
              <h1 className="text-2xl font-bold text-foreground truncate">
                {displayNickname}'s Report
              </h1>
              <p className="text-muted-foreground mt-1">
                Submitted by {report.submitter_name}
              </p>
            </div>
            <div className="flex items-center gap-4 flex-shrink-0">
              {patientReports.length > 1 && (
                <div className="flex items-center gap-2">
                  <Select
                    value={id}
                    onValueChange={(newReportId) => {
                      if (newReportId !== id) {
                        navigate(`/report/${newReportId}`);
                      }
                    }}
                  >
                    <SelectTrigger className="w-[100px] md:w-[180px]">
                    <History className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm font-medium">Previous Reports</span>
                    </SelectTrigger>
                    <SelectContent>
                      {patientReports.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          <div className="flex flex-col text-left max-w-[240px]">
                            <span className="font-medium truncate">
                              {r.original_filename || "Health Report"}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {r.collection_date || r.report_date || (r.created_at
                                ? new Date(r.created_at).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                                : "Unknown date")}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
          <div className="h-2"></div>
          
          <div className=" gap-16">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Patient's Information:
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {displayName && (
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Name (in Report)</p>
                  <p className="text-sm font-medium">{displayName}</p>
                </div>
              </div>
            )}
            
            {displayNickname && (
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Nick Name</p>
                  <p className="text-sm font-medium">{displayNickname}</p>
                </div>
              </div>
            )}
            
            {displayRelation && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Relation</p>
                  <p className="text-sm font-medium">{displayRelation}</p>
                </div>
              </div>
            )}
            
            {displayAge && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Age</p>
                  <p className="text-sm font-medium">{displayAge}</p>
                </div>
              </div>
            )}
            
            {displayGender && (
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Gender</p>
                  <p className="text-sm font-medium">{displayGender}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Patient & Extra Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
  <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
    <Building className="w-5 h-5 text-primary" />
    Lab Information
  </h2>

  <Button
    variant="outline"
    size="sm"
    onClick={() => openPreviewAndEnsureFile()}
    className="gap-2"
  >
    <Eye className="w-4 h-4" />
    Preview Report
  </Button>
</div>

            
            <div className="grid grid-cols-2 gap-4">
              {(report.lab_name) && (
                <div>
                  <p className="text-xs text-muted-foreground">Lab</p>
                  <p className="font-medium">
                    {report.lab_name}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Lab No.</p>
                <p className="font-medium">{report.lab_no || "-"}</p>
              </div>
              {report.collection_date && (
                <div>
                  <p className="text-xs text-muted-foreground">Collection Date</p>
                  <p className="font-medium">{report.collection_date}</p>
                </div>
              )}
              {report.report_date && (
                <div>
                  <p className="text-xs text-muted-foreground">Report Date</p>
                  <p className="font-medium">{report.report_date}</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
    <Building className="w-5 h-5 text-primary" />
    Additional Information
  </h2>


              <div className="flex items-center gap-2">



              <Dialog open={isExtraInfoOpen} onOpenChange={setIsExtraInfoOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <PlusCircle className="w-4 h-4" /> Add Details
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Additional Patient Information</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <div className="grid gap-2">
      <Label htmlFor="phone">Phone Number</Label>
      <Input
        id="phone"
        name="phone"
        placeholder="+1234567890"
        value={formValues.phone}
        onChange={handleChange}
        className={errors.phone ? "border-red-500" : ""}
      />
      {errors.phone && <p className="text-[10px] text-red-500">{errors.phone}</p>}
    </div>
    <div className="grid gap-2">
      <Label htmlFor="email">Email Address</Label>
      <Input
        id="email"
        name="email"
        type="email"
        placeholder="john@example.com"
        value={formValues.email}
        onChange={handleChange}
        className={errors.email ? "border-red-500" : ""}
      />
      {errors.email && <p className="text-[10px] text-red-500">{errors.email}</p>}
    </div>
  </div>

  <div className="grid gap-2">
    <Label htmlFor="address">Address</Label>
    <Input
      id="address"
      name="address"
      value={formValues.address}
      onChange={handleChange}
    />
  </div>

  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <div className="grid gap-2">
      <Label htmlFor="emergency_contact">Emergency Contact</Label>
      <Input
        id="emergency_contact"
        name="emergency_contact"
        value={formValues.emergency_contact}
        onChange={handleChange}
      />
    </div>
    <div className="grid gap-2">
      <Label htmlFor="blood_group">Blood Group</Label>
      <Input
        id="blood_group"
        name="blood_group"
        placeholder="e.g., O+, A-"
        value={formValues.blood_group}
        onChange={handleChange}
        className={errors.blood_group ? "border-red-500" : ""}
      />
      {errors.blood_group && <p className="text-[10px] text-red-500">{errors.blood_group}</p>}
    </div>
  </div>

  <div className="grid gap-2">
    <Label htmlFor="allergies">Allergies</Label>
    <Textarea
      id="allergies"
      name="allergies"
      value={formValues.allergies}
      onChange={handleChange}
      className="resize-none"
    />
  </div>

  <div className="grid gap-2">
    <Label htmlFor="notes">Notes</Label>
    <Textarea
      id="notes"
      name="notes"
      value={formValues.notes}
      onChange={handleChange}
      className="resize-none"
    />
  </div>
</div>
<DialogFooter className="pt-4 border-t border-border">
      <Button 
        type="button" 
        variant="outline" 
        onClick={() => setIsExtraInfoOpen(false)}
        disabled={isSaving}
      >
        Cancel
      </Button>
      <Button 
        type="submit" 
        onClick={handleSaveExtraInfo}
        disabled={isSaving}
        className="gap-2"
      >
        {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
        Save Information
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>



              
            </div>
            </div>
            {/* Find the section starting with {extraInfo ? ( and replace the entire block with this: */}

{displayableExtraInfo.length > 0 ? (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4 text-sm">
    {displayableExtraInfo.map((info, index) => (
      <div key={index} className="flex gap-3 break-words">
        <span className="text-muted-foreground min-w-[110px] shrink-0">
          {info.label}
        </span>
        <span className="font-medium">{info.value}</span>
      </div>
    ))}
  </div>
) : (
  <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
    <FileText className="w-8 h-8 mb-2 opacity-20" />
    <p className="text-sm">No additional information added.</p>
    <Button 
      variant="link" 
      onClick={() => setIsExtraInfoOpen(true)} 
      className="h-auto p-0 text-primary"
    >
      Add details now
    </Button>
  </div>
)}



          </div>
        </div>

        {/* Test Results Table */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Test Results</h2>
          {testResults.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No test results available yet
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30px]"></TableHead>
                    <TableHead>Test Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Reference Range</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testResults.map((test) => {
                    const groupingKey = getGroupingKey(test);
                    const hasHistory =
                      groupingKey &&
                      historyData[groupingKey] &&
                      historyData[groupingKey].length > 0;                    
                    const isExpanded = expandedTestId === test.id;
                    const historyItems = hasHistory ? historyData[groupingKey] : [];

                    const currentTestDate = test.test_date || report.collection_date || report.report_date || report.created_at || new Date().toISOString();
                    
                    const currentTestObj: TestResult = {
                       ...test,
                       test_date: currentTestDate
                    };

                    const allInstances = [currentTestObj, ...historyItems];

                    const sortedHistoryDesc = allInstances.sort((a, b) => {
                      const dateA = getHistoryDate(a);
                      const dateB = getHistoryDate(b);
                      return new Date(dateB).getTime() - new Date(dateA).getTime();
                    });

                    const chartData = [...sortedHistoryDesc]
                      .reverse()
                      .map(h => parseFloat(h.numeric_value || "0"))
                      .filter(n => !isNaN(n));

                    return (
                      <Fragment key={test.id}>
                        <TableRow
                          className={`group transition-colors ${hasHistory ? "cursor-pointer hover:bg-muted/50" : ""}`}
                          onClick={() => {
                            if (hasHistory) {
                              setExpandedTestId(isExpanded ? null : test.id);
                            } else if (!test.loinc_code) {
                              toast.info("Standard code (LOINC) missing for this test, cannot track history.");
                            } else {
                              toast.info("No previous records found for this test.");
                            }
                          }}
                        >
                          <TableCell>
                            {hasHistory ? (
                              isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground opacity-50 group-hover:opacity-100" />
                            ) : (
                              <Minus className="h-4 w-4 text-muted-foreground opacity-20" />
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            <div>
                              <p>{test.original_name || test.test_name}</p>

                              {(test as TestResult).match_color === "green" && test.loinc_code && (
                                <p className="text-xs font-medium text-emerald-600">
                                  LOINC: {test.loinc_code}
                                </p>
                              )}

                              {(test as TestResult).match_color === "blue" && (
                                <p className="text-xs font-medium text-blue-600">
                                  Similar
                                </p>
                              )}
                            </div>
                          </TableCell>

                          <TableCell>{test.test_category || "-"}</TableCell>
                          <TableCell className="font-semibold">
                            {test.result_value || test.numeric_value || "-"}
                          </TableCell>
                          <TableCell>{test.unit || "-"}</TableCell>
                          <TableCell>
                            {formatReferenceRange(test.ref_low, test.ref_high)}
                          </TableCell>
                          <TableCell>
                            {test.flag ? (
                              <span
                                className={`px-2 py-1 rounded-full text-xs font-medium ${getFlagColor(
                                  test.flag
                                )}`}
                              >
                                {test.flag.toUpperCase()}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                        </TableRow>

                        {/* Expanded History Row */}
                        {isExpanded && hasHistory && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={7} className="p-0">
                              <div className="p-4 pl-12 grid grid-cols-1 md:grid-cols-3 gap-6 animate-in slide-in-from-top-2 duration-200">

                                {/* Chart Section */}
                                <div className="bg-card border rounded-md p-4 flex flex-col justify-between">
                                  <div className="mb-2">
                                    <h4 className="text-sm font-semibold text-muted-foreground">Trend Analysis</h4>
                                    <p className="text-xs text-muted-foreground">Last {chartData.length} records</p>
                                  </div>
                                  <div className="h-16 flex items-end w-full">
                                    <Sparkline data={chartData} width={250} height={60} />
                                  </div>
                                </div>

                                {/* List Section */}
                                <div className="md:col-span-2 border rounded-md overflow-hidden bg-card">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="bg-muted/50">
                                        <TableHead className="h-8 text-xs">Date</TableHead>
                                        <TableHead className="h-8 text-xs">Result</TableHead>
                                        <TableHead className="h-8 text-xs">Comparison</TableHead>
                                        <TableHead className="h-8 text-xs">Status</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {sortedHistoryDesc.map((histItem, idx) => {
                                        const isCurrentReport = histItem.id === test.id;
                                        const previousItem = sortedHistoryDesc[idx + 1];

                                        const thisVal = parseFloat(histItem.numeric_value || "0");
                                        const prevVal = previousItem ? parseFloat(previousItem.numeric_value || "0") : NaN;

                                        const diffData = !isNaN(thisVal) && !isNaN(prevVal) ? getDiff(thisVal, prevVal) : null;
                                        
                                        const displayDate = getHistoryDate(histItem);
                                        const formattedDate = new Date(displayDate).toLocaleDateString("en-US", {
                                          year: "numeric", month: "short", day: "numeric"
                                        });

                                        return (
                                          <TableRow 
                                            key={histItem.id} 
                                            className={`hover:bg-transparent ${isCurrentReport ? "bg-primary/5" : ""}`}
                                          >
                                            <TableCell className="py-2 text-xs">
                                              <span className={isCurrentReport ? "font-semibold text-foreground" : "text-muted-foreground"}>
                                                {isCurrentReport ? "Current" : formattedDate}
                                              </span>
                                              {isCurrentReport && <span className="block text-[10px] text-muted-foreground">{formattedDate}</span>}
                                            </TableCell>
                                            <TableCell className="py-2 text-xs font-medium">
                                              {histItem.numeric_value || histItem.result_value} <span className="text-muted-foreground scale-90 inline-block">{histItem.unit}</span>
                                            </TableCell>
                                            <TableCell className="py-2 text-xs">
                                              {diffData ? (
                                                <div className={`flex items-center gap-1 ${diffData.diff > 0 ? "text-rose-500" : diffData.diff < 0 ? "text-emerald-600" : "text-muted-foreground"}`}>
                                                  {diffData.diff > 0 ? <TrendingUp className="w-3 h-3" /> : diffData.diff < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                                                  <span>{Math.abs(diffData.diff).toFixed(1)}</span>
                                                </div>
                                              ) : (
                                                <span className="text-muted-foreground">-</span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-2">
                                              {histItem.flag ? (
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${getFlagColor(histItem.flag)}`}>
                                                  {histItem.flag}
                                                </span>
                                              ) : (
                                                <span className="text-muted-foreground text-[10px]">-</span>
                                              )}
                                            </TableCell>
                                          </TableRow>
                                        );
                                      })}
                                    </TableBody>
                                  </Table>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Delete Button Section */}
        <div className="mt-8 flex justify-end">
          <Button 
            variant="outline" 
            className="gap-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={handleDeleteReport}
          >
            <Trash2 className="w-4 h-4" />
            Delete Report
          </Button>
        </div>

      </main>

      {/* Preview Report Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Report Preview - {uploadedFile?.filename}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0">
            {uploadedFile?.view_url ?(
              <iframe
              src={uploadedFile.view_url}
              className="w-full h-full rounded-lg border"
              title="Report Preview"
            />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 p-6">
                <p className="font-medium">Preview not yet available</p>
                <p className="text-sm text-center">We have requested the backend to prepare a preview for this report. Please wait a moment and try again, or refresh the page.</p>
                <div className="flex gap-2 w-full max-w-sm">
                <Button
  onClick={() => openPreviewAndEnsureFile()}
  className="w-full"
>
  Retry
</Button>

                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ReportDetails;