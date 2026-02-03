import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, X, FileText } from "lucide-react";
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
import { useProfiles } from "@/hooks/usePatient";
import { api } from "@/lib/api";
import { TestReportsDialog } from "@/components/TestReportsDialog";
import type { PatientProfile, Relation } from "@/types/patient";

const RELATIONS: Relation[] = [
  "self",
  "father",
  "mother",
  "spouse",
  "child",
  "sibling",
  "other",
];

const RELATION_LABELS: Record<Relation, string> = {
  self: "Self",
  father: "Father",
  mother: "Mother",
  spouse: "Spouse",
  child: "Child",
  sibling: "Sibling",
  other: "Other",
};

const MAX_FILES = 3;

interface FormErrors {
  displayName?: string;
  relation?: string;
  files?: string;
}

const Index = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [displayName, setDisplayName] = useState("");
  const [relation, setRelation] = useState<Relation | "">("");
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);

  const { data: profiles = [], isLoading: profilesLoading, refetch: refetchProfiles } = useProfiles();
  const safeProfiles = profiles ?? [];

  const validateField = useCallback(
    (field: keyof FormErrors, value: unknown) => {
      if (field === "files") {
        const fileList = value as File[];
        const error = !fileList || fileList.length === 0
          ? "Please select at least one file"
          : fileList.length > MAX_FILES
            ? `Maximum ${MAX_FILES} files allowed`
            : undefined;
        setErrors((prev) => ({ ...prev, [field]: error }));
        return !error;
      }
      if (field === "displayName") {
        const error =
          !value || (typeof value === "string" && value.trim().length < 2)
            ? "Display name must be at least 2 characters"
            : undefined;
        setErrors((prev) => ({ ...prev, [field]: error }));
        return !error;
      }
      if (field === "relation") {
        const error = !value ? "Please select a relation" : undefined;
        setErrors((prev) => ({ ...prev, [field]: error }));
        return !error;
      }
      return true;
    },
    []
  );

  const handleBlur = (field: keyof FormErrors) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field === "displayName") validateField("displayName", displayName);
    else if (field === "relation") validateField("relation", relation);
    else if (field === "files") validateField("files", files);
  };

  const addFiles = (newFiles: File[]) => {
    setFiles((prev) => {
      const combined = [...prev, ...newFiles];
      // Remove duplicates by name and limit to MAX_FILES
      const unique = combined.filter(
        (file, index, self) =>
          index === self.findIndex((f) => f.name === file.name)
      ).slice(0, MAX_FILES);
      return unique;
    });
    setTouched((prev) => ({ ...prev, files: true }));
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length > 0) {
      addFiles(selectedFiles);
      validateField("files", [...files, ...selectedFiles].slice(0, MAX_FILES));
    }
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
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
    const droppedFiles = Array.from(e.dataTransfer.files);
    if (droppedFiles.length > 0) {
      addFiles(droppedFiles);
      validateField("files", [...files, ...droppedFiles].slice(0, MAX_FILES));
    }
  };

  const handleProfileSelect = (profileId: string) => {
    if (profileId === "new") {
      setSelectedProfileId("");
      setDisplayName("");
      setRelation("");
      setIsCreatingProfile(true);
      return;
    }

    setIsCreatingProfile(false);
    setSelectedProfileId(profileId);
    const profile = safeProfiles.find((p) => p.id === profileId);
    if (profile) {
      setDisplayName(profile.displayName || "");
      setRelation(profile.relation);
    }
  };

  const validateForm = (): boolean => {
    if (!selectedProfileId && !isCreatingProfile) {
      toast.error("Please select a patient profile or create a new one");
      return false;
    }

    if (isCreatingProfile) {
      const displayNameValid = validateField("displayName", displayName);
      const relationValid = validateField("relation", relation);
      const filesValid = validateField("files", files);
      setTouched({ displayName: true, relation: true, files: true });
      return displayNameValid && relationValid && filesValid;
    }

    const filesValid = validateField("files", files);
    setTouched({ files: true });
    return filesValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix the form errors before submitting");
      return;
    }

    if (files.length === 0) return;

    setIsUploading(true);

    try {
      let profileId = selectedProfileId;

      // Create new profile if needed
      if (isCreatingProfile && relation) {
        const newProfile = await api.post<PatientProfile>("/profiles", {
          relation: relation,
          displayName: displayName.trim() || undefined,
        });
        profileId = newProfile.id;
        await refetchProfiles();
      }

      if (!profileId) {
        toast.error("Profile selection required");
        setIsUploading(false);
        return;
      }

      // Get profile info for toast
      const selectedProfile = isCreatingProfile
        ? { displayName: displayName.trim(), relation }
        : safeProfiles.find((p) => p.id === profileId);

      // Store pending uploads for dashboard tracking
      const pendingUploads = files.map((f) => ({
        filename: f.name,
        profileName: selectedProfile?.displayName || RELATION_LABELS[relation as Relation] || "Unknown",
        relation: selectedProfile?.relation || relation,
        uploadTime: new Date().toISOString(),
      }));
      sessionStorage.setItem("pendingUploads", JSON.stringify(pendingUploads));

      // Upload files
      const formData = new FormData();
      files.forEach((file) => {
        formData.append("files", file);
      });
      formData.append("patientProfileId", profileId);

      const response = await api.upload<{
        patientProfileId: string;
        reports: Array<{
          reportId: string;
          filename: string;
          status: "processing" | "error";
          error?: string;
        }>;
      }>("/upload/reports", formData);

      // Show success toast
      const successCount = response.reports.filter((r) => r.status === "processing").length;
      const errorCount = response.reports.filter((r) => r.status === "error").length;

      if (successCount > 0) {
        toast.success(
          `${successCount} report${successCount > 1 ? "s" : ""} uploaded!`,
          {
            duration: 4000,
            description: "Processing will continue in the background.",
          }
        );
      }

      if (errorCount > 0) {
        toast.error(`${errorCount} file${errorCount > 1 ? "s" : ""} failed to upload`, {
          duration: 6000,
        });
      }

      // Store report IDs for tracking
      sessionStorage.setItem(
        "uploadedReports",
        JSON.stringify(response.reports.map((r) => ({
          reportId: r.reportId,
          filename: r.filename,
          status: r.status,
        })))
      );

      // Navigate to dashboard
      sessionStorage.setItem("forceHomeRefresh", "true");
      navigate("/home");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Upload Failed", {
        duration: 6000,
        description:
          error instanceof Error
            ? error.message
            : "Network error occurred. Please try again.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="h-1 bg-primary w-full" />
        <div className="py-6">
          <div className="container flex items-center justify-center">
            <img
              src={`${import.meta.env.BASE_URL}logo-cb.png`}
              alt="CodeByte"
              className="h-10"
            />
          </div>
          <p className="text-center text-muted-foreground mt-2">
            Health Report Monitor - AI-Powered Report Analysis
          </p>
        </div>
      </header>

      <main className="container py-12">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg shadow-sm border border-border p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                Upload Health Report
              </h1>
              <TestReportsDialog
                onFileSelect={(selectedFile) => {
                  addFiles([selectedFile]);
                  validateField("files", [...files, selectedFile].slice(0, MAX_FILES));
                }}
              />
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {/* Profile Selection */}
              <div className="space-y-2">
                <Label htmlFor="profile" className="text-foreground">
                  Select Patient <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={selectedProfileId || (isCreatingProfile ? "new" : "")}
                  onValueChange={handleProfileSelect}
                  disabled={profilesLoading}
                >
                  <SelectTrigger className="h-12">
                    <SelectValue
                      placeholder={
                        profilesLoading
                          ? "Loading profiles..."
                          : "Select a patient profile"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border border-border z-50">
                    {safeProfiles.map((profile) => (
                      <SelectItem key={profile.id} value={profile.id}>
                        {profile.displayName || RELATION_LABELS[profile.relation]}{" "}
                        ({RELATION_LABELS[profile.relation]})
                      </SelectItem>
                    ))}
                    <SelectItem value="new" className="text-primary font-medium">
                      + Create New Profile
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* New Profile Fields */}
              {isCreatingProfile && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border border-dashed border-border rounded-lg bg-muted/30">
                  <div className="space-y-2">
                    <Label htmlFor="displayName" className="text-foreground">
                      Display Name
                    </Label>
                    <Input
                      id="displayName"
                      type="text"
                      placeholder="e.g., Mom, Dad, John"
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (touched.displayName)
                          validateField("displayName", e.target.value);
                      }}
                      onBlur={() => handleBlur("displayName")}
                      className={cn(
                        "h-12",
                        touched.displayName &&
                        errors.displayName &&
                        "border-destructive focus-visible:ring-destructive"
                      )}
                    />
                    {touched.displayName && errors.displayName && (
                      <p className="text-sm text-destructive">
                        {errors.displayName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="relation" className="text-foreground">
                      Relation <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={relation}
                      onValueChange={(value: Relation) => {
                        setRelation(value);
                        setTouched((prev) => ({ ...prev, relation: true }));
                        validateField("relation", value);
                      }}
                    >
                      <SelectTrigger
                        className={cn(
                          "h-12",
                          touched.relation &&
                          errors.relation &&
                          "border-destructive focus-visible:ring-destructive"
                        )}
                      >
                        <SelectValue placeholder="Select relation" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border border-border z-50">
                        {RELATIONS.map((rel) => (
                          <SelectItem key={rel} value={rel}>
                            {RELATION_LABELS[rel]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {touched.relation && errors.relation && (
                      <p className="text-sm text-destructive">{errors.relation}</p>
                    )}
                  </div>
                </div>
              )}

              {/* File Upload */}
              <div className="space-y-2">
                <Label className="text-foreground">
                  Patient's Reports (PDF/Image){" "}
                  <span className="text-destructive">*</span>
                  <span className="text-muted-foreground text-sm font-normal ml-2">
                    (Max {MAX_FILES} files)
                  </span>
                </Label>
                <div
                  onClick={() => files.length < MAX_FILES && fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={cn(
                    "border-2 border-dashed rounded-lg p-6 text-center transition-colors",
                    files.length >= MAX_FILES
                      ? "cursor-not-allowed opacity-50"
                      : "cursor-pointer",
                    isDragging
                      ? "border-primary bg-primary/5"
                      : files.length > 0
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50",
                    touched.files && errors.files && "border-destructive bg-destructive/5"
                  )}
                  role="button"
                  tabIndex={0}
                  aria-label="Upload files"
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && files.length < MAX_FILES) {
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                  {files.length === 0 ? (
                    <>
                      <p className="text-foreground">
                        Click to upload or{" "}
                        <span className="text-primary">drag and drop</span>
                      </p>
                      <p className="text-muted-foreground text-sm mt-1">
                        PDF or images up to 10MB each
                      </p>
                    </>
                  ) : files.length < MAX_FILES ? (
                    <p className="text-muted-foreground text-sm">
                      Click or drop to add more files ({files.length}/{MAX_FILES})
                    </p>
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      Maximum files reached ({MAX_FILES}/{MAX_FILES})
                    </p>
                  )}
                </div>

                {/* File List */}
                {files.length > 0 && (
                  <div className="space-y-2 mt-3">
                    {files.map((file, index) => (
                      <div
                        key={`${file.name}-${index}`}
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border border-border"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="h-5 w-5 text-primary flex-shrink-0" />
                          <span className="text-sm text-foreground truncate">
                            {file.name}
                          </span>
                          <span className="text-xs text-muted-foreground flex-shrink-0">
                            ({(file.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive flex-shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFile(index);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {touched.files && errors.files && (
                  <p className="text-sm text-destructive">{errors.files}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isUploading || profilesLoading || files.length === 0}
                className="w-full h-14 text-lg font-semibold bg-primary hover:bg-primary/90"
              >
                {isUploading
                  ? "Uploading..."
                  : files.length === 0
                    ? "Select Files to Upload"
                    : `Upload ${files.length} Report${files.length > 1 ? "s" : ""}`}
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
