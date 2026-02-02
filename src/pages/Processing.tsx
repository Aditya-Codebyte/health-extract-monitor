import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Loader2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { extraInfoSchema } from "@/lib/validations";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/hooks/useAuth";

const PROCESSING_STEPS = [
  { id: 1, label: "Upload received", description: "We accepted your file and started processing" },
  { id: 2, label: "Detecting file type", description: "Checking whether the document is PDF or image" },
  { id: 3, label: "Extracting text (OCR)", description: "Running OCR or text extraction from pages" },
  { id: 4, label: "Initial AI extraction", description: "Extracting structured fields using AI" },
  { id: 5, label: "Preparing & sending to backend", description: "Packaging the extracted report" },
  { id: 6, label: "Lookup & map tests to LOINC", description: "Finding standard codes for each test" },
  { id: 7, label: "Saving to database", description: "Inserting patient, report, and test results" },
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Unknown"];

type FormErrors = Partial<Record<keyof typeof extraInfoSchema.shape, string>>;

const Processing = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [isComplete, setIsComplete] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [extraInfoSubmitted, setExtraInfoSubmitted] = useState(false);
  const [uploadData, setUploadData] = useState<any>(null);
  const [remainingTime, setRemainingTime] = useState<number | null>(null);
  const [canGoToDashboard, setCanGoToDashboard] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [patientId, setPatientId] = useState<string | null>(null); // Added state for patientId
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showDashboardOption, setShowDashboardOption] = useState(false);
  
  const startTimeRef = useRef<number>(Date.now());
  const processedRef = useRef(false);
  const stepIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const responseIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const elapsedTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  // NEW: Ref to hold extra info data while waiting for IDs
  const pendingExtraInfoRef = useRef<any>(null);

  // Extra info form state
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [allergies, setAllergies] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validateField = useCallback((field: string, value: string) => {
    const result = extraInfoSchema.shape[field as keyof typeof extraInfoSchema.shape].safeParse(value);
    const error = result.success ? undefined : result.error.errors[0]?.message;
    setErrors((prev) => ({ ...prev, [field]: error }));
    return !error;
  }, []);

  const handleBlur = (field: string, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, value);
  };

  const validateAllFields = (): boolean => {
    const formData = {
      phone,
      email,
      address,
      emergencyContact,
      bloodGroup: bloodGroup || undefined,
      allergies,
      notes,
    };

    const result = extraInfoSchema.safeParse(formData);

    if (result.success) {
      setErrors({});
      return true;
    }

    const newErrors: Record<string, string> = {};
    result.error.errors.forEach((err) => {
      if (err.path[0]) {
        newErrors[err.path[0] as string] = err.message;
      }
    });

    setErrors(newErrors);
    return false;
  };

  // Helper function to insert extra info into db
  const insertExtraInfoViaWebhook = async (
    patientId: string,
    reportId: string,
    infoData: any
  ) => {
    try {
      const resp = await fetch(import.meta.env.VITE_WEBHOOK_EXTRA_INFO, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patient_id: patientId,
          report_id: reportId || null,
          phone: infoData.phone || null,
          email: infoData.email || null,
          address: infoData.address || null,
          emergency_contact: infoData.emergencyContact || null,
          blood_group: infoData.bloodGroup || null,
          allergies: infoData.allergies || null,
          notes: infoData.notes || null,
        }),
      });
  
      if (!resp.ok) {
        throw new Error(`Extra-info webhook failed: ${resp.status}`);
      }
  
      return true;
    } catch (error) {
      console.error("Extra info webhook error:", error);
      toast.error("Failed to save additional patient information");
      return false;
    }
  };
  

  useEffect(() => {
    const data = sessionStorage.getItem("uploadData");
    if (data) {
      setUploadData(JSON.parse(data));
    }

    stepIntervalRef.current = setInterval(() => {
      setCurrentStep((prev) => {
        if (prev >= PROCESSING_STEPS.length) {
          if (stepIntervalRef.current) clearInterval(stepIntervalRef.current);
          return prev;
        }
        return prev + 1;
      });
    }, 6400);

    const checkResponse = async () => {
      const response = sessionStorage.getItem("backendResponse");
      const uploadReportResponse = sessionStorage.getItem("uploadReportWebhookResponse");

      if (!response || processedRef.current) return;

      try {
        const data = JSON.parse(response);

        // Error Handling
        if (
          (data.httpStatus && (data.httpStatus < 200 || data.httpStatus >= 300)) ||
          data.message === "Error in workflow" ||
          data.error ||
          data.backend_status === "error"
        ) {
          processedRef.current = true;
          setHasError(true);
          setCanGoToDashboard(true);
          clearAllTimers();
          toast.error("Processing Error", {
            duration: 6000,
            description: data.error || data.message || "An error occurred.",
          });
          return;
        }

        // Logic to extract IDs
        let extractedPatientId = data.patient_id;
        let extractedReportId = data.report_id;

        // Fallback extraction
        if (uploadReportResponse && !extractedReportId) {
          try {
            const uploadData = JSON.parse(uploadReportResponse);
            extractedReportId = uploadData.report_id || extractedReportId;
          } catch (e) {
            console.error("Error parsing uploadReportWebhookResponse:", e);
          }
        }

        // Success Case
        if (extractedPatientId && extractedReportId) {
          processedRef.current = true;
          setIsComplete(true);
          setCurrentStep(PROCESSING_STEPS.length);
          setCanGoToDashboard(true);
          clearAllTimers();
          
          setReportId(extractedReportId);
          setPatientId(extractedPatientId);

          // CRITICAL FIX: Check if we have pending extra info to save
          if (pendingExtraInfoRef.current) {
            toast.info("Linking additional information...");
            await insertExtraInfoViaWebhook(extractedPatientId, extractedReportId, pendingExtraInfoRef.current);
            toast.success("Report and information processed successfully!");
          } else {
            toast.success("Report processed successfully!");
          }

          if (user?.id) {
            queryClient.invalidateQueries({
              queryKey: queryKeys.reportList(user.id)
            });
          }

          setTimeout(() => {
            navigate(`/report/${extractedReportId}`);
          }, 1500);
        }

      } catch (e) {
        console.error("Error parsing backend response:", e);
        processedRef.current = true;
        setHasError(true);
        setCanGoToDashboard(true);
        clearAllTimers();
        toast.error("System Error", { description: "Invalid response format" });
      }
    };

    responseIntervalRef.current = setInterval(checkResponse, 1000);

    return () => clearAllTimers();
  }, [navigate, isComplete, hasError]);

  const clearAllTimers = () => {
    if (stepIntervalRef.current) clearInterval(stepIntervalRef.current);
    if (responseIntervalRef.current) clearInterval(responseIntervalRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
  };

  // ... (Keep existing Timer useEffects for elapsedSeconds and remainingTime) ...
  useEffect(() => {
    if (isComplete || hasError) {
      if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
      return;
    }
    elapsedTimerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setElapsedSeconds(elapsed);
      if (elapsed >= 15 && !showDashboardOption) setShowDashboardOption(true);
    }, 1000);
    return () => { if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current); };
  }, [isComplete, hasError, showDashboardOption]);

  useEffect(() => {
    if (!extraInfoSubmitted || isComplete) return;
    const elapsedMs = Date.now() - startTimeRef.current;
    const remainingMs = Math.max(0, 300000 - elapsedMs);
    if (remainingMs <= 0) return;
    setRemainingTime(Math.ceil(remainingMs / 1000));
    const timerInterval = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timerInterval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerInterval);
  }, [extraInfoSubmitted, isComplete]);

  // Modified Submit Handler
  const handleExtraInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setTouched({
      phone: true, email: true, address: true,
      emergencyContact: true, allergies: true, notes: true,
    });

    if (!validateAllFields()) {
      toast.error("Please fix the validation errors");
      return;
    }

    const infoData = {
      phone, email, address, emergencyContact, bloodGroup, allergies, notes
    };

    // Store in Ref immediately so the polling loop can pick it up
    pendingExtraInfoRef.current = infoData;
    setExtraInfoSubmitted(true); // Update UI to show "Saved" checkmark

    // If IDs are ALREADY available (rare race condition), save immediately
    if (reportId && patientId) {
      await insertExtraInfoViaWebhook(patientId, reportId, infoData);
    } else {
      // Otherwise, the polling loop (checkResponse) will see 'pendingExtraInfoRef.current'
      // when it detects success and do the insert then.
      console.log("IDs not ready yet. Queued extra info for save.");
    }
  };

  const handleContinue = () => {
    if (reportId) {
      navigate(`/report/${reportId}`);
    } else {
      navigate("/home");
    }
  };

  const handleRetry = () => {
    sessionStorage.clear(); // Clear all session data
    navigate("/");
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // ... (Return JSX is identical to before, no visual changes needed) ...
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="h-1 bg-primary w-full" />
        <div className="py-6">
          <div className="container flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo-cb.png`} alt="CodeByte" className="h-10" />
          </div>
          <p className="text-center text-muted-foreground mt-2">
            Processing Your Health Report
          </p>
        </div>
      </header>

      <main className="container py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left - Progress Steps */}
          <div className="bg-card rounded-lg shadow-sm border border-border p-6">
            <h2 className="text-xl font-bold text-foreground mb-6">Processing Status</h2>

            {uploadData && (
              <div className="mb-6 p-4 bg-secondary rounded-lg">
                <p className="text-sm text-muted-foreground">File: {uploadData.fileName}</p>
                <p className="text-sm text-muted-foreground">Submitted by: {uploadData.name}</p>
              </div>
            )}

            {!hasError && (
              <div className="space-y-4">
                {PROCESSING_STEPS.map((step) => {
                  const isActive = currentStep === step.id;
                  const isCompleted = currentStep > step.id || isComplete;

                  return (
                    <div
                      key={step.id}
                      className={`flex items-start gap-4 p-3 rounded-lg transition-colors ${isActive ? "bg-primary/10" : isCompleted ? "bg-success/10" : ""
                        }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${isCompleted
                          ? "bg-success text-success-foreground"
                          : isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                          }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4" />
                        ) : isActive ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span className="text-sm">{step.id}</span>
                        )}
                      </div>
                      <div>
                        <p className={`font-medium ${isActive ? "text-primary" : "text-foreground"}`}>
                          {step.label}
                        </p>
                        <p className="text-sm text-muted-foreground">{step.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!isComplete && !hasError && (
              <div className="mt-6 p-4 bg-secondary/50 rounded-lg border border-border">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Processing time:</span>
                  <span className="text-sm font-medium text-foreground">
                    {Math.floor(elapsedSeconds / 60)}:{(elapsedSeconds % 60).toString().padStart(2, '0')}
                  </span>
                </div>

                {showDashboardOption && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <p className="text-sm text-muted-foreground mb-3">
                      Taking longer than expected? You can continue to your dashboard while we process your report in the background.
                    </p>
                    <Button
                      onClick={() => navigate('/home')}
                      variant="outline"
                      className="w-full"
                    >
                      Continue to Dashboard
                    </Button>
                  </div>
                )}
              </div>
            )}

            {hasError && (
              <div className="mt-6 p-4 bg-destructive/10 rounded-lg">
                <p className="text-destructive font-medium">An error occurred during processing.</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Please check the error message above and try uploading again.
                </p>
              </div>
            )}

            {hasError && (
              <div className="flex gap-3 mt-6">
                <Button onClick={handleRetry} variant="outline" className="flex-1">
                  Try Again
                </Button>
                <Button onClick={handleContinue} className="flex-1">
                  Continue to Dashboard
                </Button>
              </div>
            )}

            {isComplete && !hasError && (
              <Button onClick={handleContinue} className="w-full mt-6">
                {reportId ? "View Report" : "Continue to Dashboard"}
              </Button>
            )}
          </div>

          {/* Right - Extra Info Form */}
          <div className="bg-card rounded-lg shadow-sm border border-border p-6">
            <h2 className="text-xl font-bold text-foreground mb-6">
              Additional Patient Information
            </h2>
            <p className="text-muted-foreground mb-6 text-sm">
              While we process your report, you can add additional details (optional)
            </p>

            {extraInfoSubmitted ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-success/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-success" />
                </div>
                <p className="text-foreground font-medium">Information saved successfully!</p>
                <p className="text-xs text-muted-foreground mt-2">(Will be linked once processing completes)</p>

                {remainingTime !== null && remainingTime > 0 && !isComplete && !hasError ? (
                  <div className="mt-6">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground mb-3">
                      <Clock className="w-5 h-5" />
                      <span className="text-sm">Waiting for processing to complete...</span>
                    </div>
                    <div className="text-3xl font-bold text-primary mb-2">
                      {formatTime(remainingTime)}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      Time remaining before auto-redirect
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleExtraInfoSubmit} className="space-y-4" noValidate>
                 {/* ... Form fields remain exactly the same as your original code ... */}
                 {/* I have omitted repeating the Input fields here to save space, but you should keep them all. */}
                 {/* JUST COPY THE FORM INPUTS FROM YOUR ORIGINAL FILE HERE */}
                 
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input id="phone" type="tel" placeholder="Enter phone number" value={phone} onChange={(e) => { setPhone(e.target.value); if (touched.phone) validateField("phone", e.target.value); }} onBlur={() => handleBlur("phone", phone)} className={cn(touched.phone && errors.phone && "border-destructive focus-visible:ring-destructive")} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input id="email" type="email" placeholder="Enter email address" value={email} onChange={(e) => { setEmail(e.target.value); if (touched.email) validateField("email", e.target.value); }} onBlur={() => handleBlur("email", email)} className={cn(touched.email && errors.email && "border-destructive focus-visible:ring-destructive")} />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" type="text" placeholder="Enter full address" value={address} onChange={(e) => { setAddress(e.target.value); if (touched.address) validateField("address", e.target.value); }} onBlur={() => handleBlur("address", address)} className={cn(touched.address && errors.address && "border-destructive focus-visible:ring-destructive")} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="emergencyContact">Emergency Contact</Label>
                    <Input id="emergencyContact" type="text" placeholder="Name - Phone" value={emergencyContact} onChange={(e) => { setEmergencyContact(e.target.value); if (touched.emergencyContact) validateField("emergencyContact", e.target.value); }} onBlur={() => handleBlur("emergencyContact", emergencyContact)} className={cn(touched.emergencyContact && errors.emergencyContact && "border-destructive focus-visible:ring-destructive")} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bloodGroup">Blood Group</Label>
                    <Select value={bloodGroup} onValueChange={setBloodGroup}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select blood group" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border border-border z-50">
                        {BLOOD_GROUPS.map((bg) => (<SelectItem key={bg} value={bg}>{bg}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="allergies">Known Allergies</Label>
                  <Input id="allergies" type="text" placeholder="e.g., Pollen, Penicillin" value={allergies} onChange={(e) => { setAllergies(e.target.value); if (touched.allergies) validateField("allergies", e.target.value); }} onBlur={() => handleBlur("allergies", allergies)} className={cn(touched.allergies && errors.allergies && "border-destructive focus-visible:ring-destructive")} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Additional Notes</Label>
                  <Textarea id="notes" placeholder="Any additional medical history..." value={notes} onChange={(e) => { setNotes(e.target.value); if (touched.notes) validateField("notes", e.target.value); }} onBlur={() => handleBlur("notes", notes)} className={cn(touched.notes && errors.notes && "border-destructive focus-visible:ring-destructive")} rows={3} />
                </div>

                <Button type="submit" className="w-full">
                  Save Information
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Processing;