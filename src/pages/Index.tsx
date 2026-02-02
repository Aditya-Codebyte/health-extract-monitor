import { useState, useRef, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { uploadFormSchema } from "@/lib/validations";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { TestReportsDialog } from "@/components/TestReportsDialog";

const RELATIONS = [
  "Self",
  "Parent",
  "Mother",
  "Father",
  "Spouse",
  "Child",
  "Son",
  "Daughter",
  "Sibling",
  "Brother",
  "Sister",
  "Grandparent",
  "Grandchild",
  "Friend",
  "Other",
];

interface FormErrors {
  name?: string;
  patients_nickname?: string;
  relation?: string;
  file?: string;
}

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [patientNickname, setPatientNickname] = useState("");
  const [relation, setRelation] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [existingPatients, setExistingPatients] = useState<any[]>([]);


  // Auto-fill name from logged-in user
  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
  
    const fetchPatients = async () => {
      try {
        const res = await fetch(
          import.meta.env.VITE_WEBHOOK_USER_PATIENTS,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_id: user.id }),
          }
        );
  
        if (!res.ok) throw new Error("Failed to fetch patients");
  
        const patients = await res.json();
        setExistingPatients(patients || []);
      } catch (err) {
        console.error("Failed to fetch existing patients:", err);
        setExistingPatients([]);
      }
    };
  
    fetchPatients();
  }, [user?.id]);
  
  

  const validateField = useCallback((field: keyof FormErrors, value: unknown) => {
    const fieldSchema = uploadFormSchema.shape[field];
    const result = fieldSchema.safeParse(value);
    const error = result.success ? undefined : result.error.errors[0]?.message;
    setErrors((prev) => ({ ...prev, [field]: error }));
    return !error;
  }, []);

  const handleBlur = (field: keyof FormErrors) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "name") validateField("name", name);
    else if (field === "relation") validateField("relation", relation);
    else if (field === "file") validateField("file", file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setTouched((prev) => ({ ...prev, file: true }));
      validateField("file", selectedFile);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      setTouched((prev) => ({ ...prev, file: true }));
      validateField("file", droppedFile);
    }
  };

  const validateForm = (): boolean => {
    const result = uploadFormSchema.safeParse({ name, relation, patients_nickname: patientNickname, file });

    if (result.success) {
      setErrors({});
      return true;
    }

    const newErrors: FormErrors = {};
    result.error.errors.forEach((err) => {
      const field = err.path[0] as keyof FormErrors;
      if (!newErrors[field]) {
        newErrors[field] = err.message;
      }
    });
    setErrors(newErrors);
    setTouched({ name: true, relation: true, file: true });
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the form errors before submitting");
      return;
    }

    if (!file) return;

    setIsUploading(true);

    const formData = new FormData();
    formData.append("Name", name.trim());
    formData.append("Relation", relation);
    // CHANGE: Added patients_nickname to formData so n8n receives it
    formData.append("patients_nickname", patientNickname.trim());
    formData.append("Enter_report", file);
    if (user?.id) {
      formData.append("user_id", user.id); 
    }
    // Save upload metadata so Processing page can show it immediately
    sessionStorage.setItem(
      "uploadData",
      JSON.stringify({
        name: name.trim(),
        // CHANGE: Added nickname to sessionStorage for the Dashboard Ghost Card
        nickname: patientNickname.trim(),
        relation,
        fileName: file.name,
        uploadTime: new Date().toISOString(),
      })
    );

    // Mark backend as pending so Processing shows "in progress"
    sessionStorage.setItem("backendResponse", JSON.stringify({ backend_status: "pending" }));

    // Navigate immediately to processing page (do not wait for the webhook)
    navigate("/processing");

    // Fire the webhook in background: update sessionStorage when it completes
    (async () => {
      try {
        const response = await fetch(import.meta.env.VITE_WEBHOOK_UPLOAD_REPORT, {
          method: "POST",
          body: formData,
        });

        let data;
        try {
          data = await response.json();
          // Add HTTP status to the data
          data.httpStatus = response.status;
          data.statusText = response.statusText;
        } catch (err) {
          data = {
            backend_status: response.ok ? "received" : "error",
            httpStatus: response.status,
            statusText: response.statusText
          };
        }

        // 1. HTTP Response Status Checking
        if (!response.ok) {
          toast.error(`Upload failed: ${response.statusText || "Server error"}`, {
            duration: 6000,
            description: "Please try uploading again or contact support if the issue persists.",
          });
          // Save the error response
          sessionStorage.setItem("backendResponse", JSON.stringify(data));
          return; // Don't proceed further
        }

        // 2. Response Structure Validation - Check for explicit error states
        if (data.message === "Error in workflow" || data.error || data.backend_status === "error") {
          toast.error("Processing Error", {
            duration: 6000,
            description: data.error || data.message || "An error occurred while processing your report.",
          });
          sessionStorage.setItem("backendResponse", JSON.stringify(data));
          return;
        }

        // Validate required fields
        if (!data.patient_id || !data.report_id) {
          toast.error("Incomplete Response", {
            duration: 6000,
            description: "Server response missing required information. Please try again.",
          });
          sessionStorage.setItem("backendResponse", JSON.stringify({
            ...data,
            backend_status: "error",
            error: "Missing patient_id or report_id"
          }));
          return;
        }

        // Success case
        toast.success("Report uploaded successfully!", {
          duration: 4000,
          description: "Your report is being processed.",
        });


        // Save actual backend response
        sessionStorage.setItem("backendResponse", JSON.stringify(data));

      } catch (error) {
        console.error("Upload error:", error);
        toast.error("Upload Failed", {
          duration: 6000,
          description: error instanceof Error ? error.message : "Network error occurred. Please check your connection and try again.",
        });
        sessionStorage.setItem("backendResponse", JSON.stringify({ message: "Error in workflow" }));
      } finally {
        try {
          setIsUploading(false);
        } catch (e) {
          // component may be unmounted after navigate; ignore
        }
      }
    })();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="h-1 bg-primary w-full" />
        <div className="py-6">
          <div className="container flex items-center justify-center">
            {/* <img src="public/logo-cb.png" alt="CodeByte" className="h-10" /> */}
            <img src={`${import.meta.env.BASE_URL}logo-cb.png`} alt="CodeByte" className="h-10" />
          </div>
          <p className="text-center text-muted-foreground mt-2">
            Health Report Monitor - AI-Powered Report Analysis
          </p>
        </div>
      </header>

      <main className="container py-12">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg shadow-sm border border-border p-8">
            <div className="flex items-center justify-between mb-7">
              <h1 className="text-2xl font-bold text-foreground">
                Upload Health Report
              </h1>
              <TestReportsDialog onFileSelect={(selectedFile) => {
                setFile(selectedFile);
                setTouched((prev) => ({ ...prev, file: true }));
                validateField("file", selectedFile);
              }} />
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-foreground">
                    Your Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (touched.name) validateField("name", e.target.value);
                    }}
                    onBlur={() => handleBlur("name")}
                    className={cn(
                      "h-12",
                      touched.name && errors.name && "border-destructive focus-visible:ring-destructive"
                    )}
                    aria-invalid={touched.name && !!errors.name}
                    aria-describedby={errors.name ? "name-error" : undefined}
                  />
                  {touched.name && errors.name && (
                    <p id="name-error" className="text-sm text-destructive" role="alert">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
  <Label htmlFor="patientNickname" className="text-foreground">
    Patient's Nickname <span className="text-destructive">*</span>
  </Label>

  <div className="flex gap-2">
    <Input
      id="patientNickname"
      type="text"
      placeholder="Enter patient's nickname"
      value={patientNickname}
      onChange={(e) => setPatientNickname(e.target.value)}
      className="h-12 flex-1"
    />

    {existingPatients.length > 0 && (
      <Select
        onValueChange={(patientId) => {
          const selected = existingPatients.find(p => p.id === patientId);
          if (selected) {
            setPatientNickname(selected.patients_nickname);
            setRelation(selected.relation);
          }
        }}
      >
        <SelectTrigger className="h-12 w-[100px]">
          <SelectValue placeholder="Select Patient" />
        </SelectTrigger>
        <SelectContent>
          {existingPatients.map((p) => (
            <SelectItem key={p.id} value={p.id}>
            {p.patients_nickname} ({p.relation})
          </SelectItem>          
          ))}
        </SelectContent>
      </Select>
    )}
  </div>

  {touched.patients_nickname && errors.patients_nickname && (
    <p className="text-sm text-destructive">
      {errors.patients_nickname}
    </p>
  )}
</div>

              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="relation" className="text-foreground">
                    Relation with Patient <span className="text-destructive">*</span>
                  </Label>
                  <Select
  value={relation}
  onValueChange={(value) => {
    setRelation(value);
    setTouched((prev) => ({ ...prev, relation: true }));
    validateField("relation", value);
  }}
>

                    <SelectTrigger
                      className={cn(
                        "h-12",
                        touched.relation && errors.relation && "border-destructive focus-visible:ring-destructive"
                      )}
                      aria-invalid={touched.relation && !!errors.relation}
                    >
                      <SelectValue placeholder="Select relation" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border border-border z-50">
                      {RELATIONS.map((rel) => (
                        <SelectItem key={rel} value={rel}>
                          {rel}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {touched.relation && errors.relation && (
                    <p className="text-sm text-destructive" role="alert">
                      {errors.relation}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-foreground">
                  Patient's Report (PDF) <span className="text-destructive">*</span>
                </Label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={cn(
                    "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
                    isDragging
                      ? "border-primary bg-primary/5"
                      : file
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50",
                    touched.file && errors.file && "border-destructive bg-destructive/5"
                  )}
                  role="button"
                  tabIndex={0}
                  aria-label="Upload file"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-describedby={errors.file ? "file-error" : undefined}
                  />
                  <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                  {file ? (
                    <p className="text-foreground font-medium">{file.name}</p>
                  ) : (
                    <>
                      <p className="text-foreground">
                        Click to upload or <span className="text-primary">drag and drop</span>
                      </p>
                      <p className="text-muted-foreground text-sm mt-1">PDF up to 10MB</p>
                    </>
                  )}
                </div>
                {touched.file && errors.file && (
                  <p id="file-error" className="text-sm text-destructive" role="alert">
                    {errors.file}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isUploading}
                className="w-full h-14 text-lg font-semibold bg-primary hover:bg-primary/90"
              >
                {isUploading ? "Uploading..." : "Upload Report"}
              </Button>
              <p className="mt-4 text-center">
                <span
                  className="text-primary hover:underline cursor-pointer"
                  onClick={() => navigate("/home")}
                  role="link"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") navigate("/home");
                  }}
                >
                  Go to Dashboard
                </span>
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;