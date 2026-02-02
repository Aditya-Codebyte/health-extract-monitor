import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText, Loader2, CheckCircle, AlertCircle, RefreshCw, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useReports } from "@/hooks/useReports";

interface Report {
  id: string;
  original_filename: string | null;
  processing_state: string | null;
  created_at: string | null;
  collection_date: string | null;
  report_date: string | null;
  submitter_name: string;
  lab_name: string | null;
  patient_id: string | null;
}

interface DashboardPatient {
  patient_id: string;
  patients_nickname: string;
  relation: string;
  latest_date: string;
}

const POLL_INTERVAL = 5000;

const Home = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  // Use React Query hook for reports
  const { data, isLoading, refetch } = useReports(user?.id);
  const reports = data?.reports || [];
  const patients = data?.patients || new Map();

  // 🔥 Force dashboard refresh after report deletion
  useEffect(() => {
    const force = sessionStorage.getItem("forceHomeRefresh");
    if (force === "true") {
      refetch();
      sessionStorage.removeItem("forceHomeRefresh");
    }
  }, [refetch]);


  const handleDeleteAccount = async () => {
    const firstConfirm = window.confirm(
      "This will permanently delete your account and all reports. Do you want to continue?"
    );
    if (!firstConfirm) return;
  
    const secondConfirm = window.confirm(
      "This action CANNOT be undone. Are you absolutely sure?"
    );
    if (!secondConfirm) return;
  
    try {
      const response = await fetch(
        import.meta.env.VITE_WEBHOOK_DELETE_ACCOUNT,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: user?.id,
          }),
        }
      );
  
      if (!response.ok) {
        throw new Error("Failed to delete account");
      }
  
      // Clear all local/session storage
      sessionStorage.clear();
      localStorage.clear();
  
      // Logout user
      await logout();
  
      // Redirect to landing page
      window.location.href = "/";
    } catch (err) {
      console.error("Delete account failed:", err);
      alert("Failed to delete account. Please try again.");
    }
  };
  


  // Helper function to check if a report is processing
  const isProcessing = (status: string | null) => {
    return status !== "success" && status !== "error";
  };

  // Track processing reports
  const processingReportIds = useMemo(() => {
    const processing = new Set<string>();
    reports.forEach((report) => {
      if (isProcessing(report.processing_state)) {
        processing.add(report.id);
      }
    });
    return processing;
  }, [reports]);

  // New state for handling local "ghost" uploads that aren't in DB yet
  const [localPending, setLocalPending] = useState<any>(null);

  // Check for local pending uploads from sessionStorage (Ghost Card Logic)
  useEffect(() => {
    const checkLocalPending = () => {
      const uploadDataStr = sessionStorage.getItem("uploadData");
      if (uploadDataStr) {
        try {
          const uploadData = JSON.parse(uploadDataStr);
          const uploadTime = new Date(uploadData.uploadTime).getTime();
          const now = Date.now();

          // Only show local pending if upload was < 5 minutes ago
          if (now - uploadTime < 5 * 60 * 1000) {
            // Check if this file has appeared in the real reports list yet
            // (Simple check by filename match)
            const exists = reports.some(r => r.original_filename === uploadData.fileName);

            if (!exists) {
              setLocalPending(uploadData);
            } else {
              setLocalPending(null);
              // Report appeared in DB, we can clear local storage
              sessionStorage.removeItem("uploadData");
            }
          } else {
            // Expired local data
            setLocalPending(null);
            sessionStorage.removeItem("uploadData");
          }
        } catch (e) {
          console.error("Error parsing uploadData", e);
        }
      }
    };

    checkLocalPending();
  }, [reports]);

  useEffect(() => {
    if (reports.length === 0) {
      sessionStorage.removeItem("uploadData");
      setLocalPending(null);
    }
  }, [reports.length]);


  // ✅ ALL reports sorted chronologically (latest → oldest)
  const sortedReports = useMemo<Report[]>(() => {
    return [...reports].sort((a, b) => {
      const dateA = new Date(
        a.collection_date || a.report_date || a.created_at || 0
      ).getTime();

      const dateB = new Date(
        b.collection_date || b.report_date || b.created_at || 0
      ).getTime();

      return dateB - dateA; // newest first
    });
  }, [reports]);



  // Background polling for processing reports - React Query will handle this
  // We just need to refetch when there are processing reports
  useEffect(() => {
    if (processingReportIds.size === 0 && !localPending) return;

    const pollInterval = setInterval(() => {
      refetch();
    }, POLL_INTERVAL);

    return () => clearInterval(pollInterval);
}, [
  processingReportIds.size,
  localPending,
  reports.length, // 🔥 critical
  refetch,
]);


  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case "success":
        return <CheckCircle className="w-5 h-5 text-success" />;
      case "error":
        return <AlertCircle className="w-5 h-5 text-destructive" />;
      default:
        return <Loader2 className="w-5 h-5 text-primary animate-spin" />;
    }
  };

  const getStatusText = (status: string | null) => {
    switch (status) {
      case "success":
        return "Ready";
      case "error":
        return "Error";
      default:
        return "Processing";
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Unknown date";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: undefined,
      minute: undefined,
    });
  };

  const getPatientDisplayInfo = (patientId: string | null) => {
    if (!patientId) {
      return { nickname: "Unknown Patient", relation: null };
    }
  
    const patient = patients.get(patientId);
  
    return {
      nickname: patient?.patients_nickname ?? "Unknown Patient",
      relation: patient?.relation ?? null,
    };
  };
  
  const handleOpenReport = async (report: Report) => {
    try {
      const form = new FormData();
      form.append("report_id", report.id);
      if (report.patient_id) form.append("patient_id", report.patient_id);
  
      // Fire-and-forget webhook (optional trigger)
      fetch(import.meta.env.VITE_WEBHOOK_URL_REPORT, {
        method: "POST",
        body: form,
      }).catch(() => {
        // silent fail – navigation still happens
      });
  
      navigate(`/report/${report.id}`);
    } catch (err) {
      console.error("handleOpenReport error:", err);
      navigate(`/report/${report.id}`);
    }
  };
  

  const handleRefresh = () => {
    refetch(); // Use React Query refetch
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="h-1 bg-primary w-full" />
        <div className="py-6">
          <div className="container flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo-cb.png`} alt="CodeByte" className="h-10" />
          </div>
          <p className="text-center text-muted-foreground mt-2">
            Health Report Monitor Dashboard
          </p>
        </div>
      </header>

      <main className="container py-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-foreground">Your Patients</h1>
            {(processingReportIds.size > 0 || localPending) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary text-sm rounded-full">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {processingReportIds.size + (localPending ? 1 : 0)} processing
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <Button onClick={() => navigate("/")} className="gap-2">
              <Plus className="w-4 h-4" />
              Upload New Report
            </Button>
            <Button variant="outline" onClick={() => logout()} className="gap-2">
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : sortedReports.length === 0 && !localPending ? (
          <div className="text-center py-20 bg-card rounded-lg border border-border">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No Reports Yet</h2>
            <p className="text-muted-foreground mb-6">
              Upload your first health report to get started
            </p>
            <Button onClick={() => navigate("/")}>Upload Report</Button>
          </div>
        ) : (
          <div className="grid gap-4">

            {/* Ghost Card for Pending Upload (Not yet in DB) */}
            {localPending && (
              <div className="bg-card border border-border rounded-lg p-6 relative overflow-hidden cursor-not-allowed">
                <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="w-8 h-8 text-primary animate-spin" />
                    <span className="text-sm font-medium text-primary">Processing...</span>
                    <span className="text-xs text-muted-foreground">This may take a few minutes</span>
                  </div>
                </div>
                <div className="flex items-center justify-between opacity-50">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center">
                      <User className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      {/* Try to show nickname if available in localPending (from Index.tsx update), else fallback to name */}
                      <h3 className="font-semibold text-foreground">{localPending.nickname || localPending.name}</h3>
                      {localPending.relation && (
                         <span className="text-sm text-muted-foreground"> ({localPending.relation})</span>
                      )}
                      <p className="text-sm text-muted-foreground">
                        Submitted by {localPending.name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatDate(localPending.uploadTime)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {sortedReports.map((report) => {
              const processing = isProcessing(report.processing_state);
              const { nickname, relation } = getPatientDisplayInfo(report.patient_id);
              
              const displayDate =  report.report_date || report.collection_date || report.created_at || new Date().toISOString();

              return (
                <div
                  key={report.id}
                  onClick={() => !processing && handleOpenReport(report)}
                  className={`bg-card border border-border rounded-lg p-6 transition-all relative overflow-hidden ${processing
                    ? "cursor-not-allowed"
                    : "cursor-pointer hover:border-primary hover:shadow-md"
                    }`}
                >
                  {processing && (
                    <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex items-center justify-center">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 text-primary animate-spin" />
                        <span className="text-sm font-medium text-primary">Processing...</span>
                        <span className="text-xs text-muted-foreground">This may take a few minutes</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center">
                        <User className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                      <h3 className="font-semibold text-foreground">
                        {nickname}
                        {relation && (
                          <span className="ml-2 text-sm font-normal text-muted-foreground">
                            ({relation})
                          </span>
                        )}
                      </h3>

                        <p className="text-sm text-muted-foreground">
                          Submitted by {report.submitter_name}
                          {report.lab_name && ` • ${report.lab_name}`}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatDate(displayDate)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(report.processing_state)}
                      <span
                        className={`text-sm font-medium ${report.processing_state === "success"
                          ? "text-success"
                          : report.processing_state === "error"
                            ? "text-destructive"
                            : "text-muted-foreground"
                          }`}
                      >
                        {getStatusText(report.processing_state)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="mt-12 flex justify-center">
  <Button
    variant="outline"
    className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
    onClick={handleDeleteAccount}
  >
    Delete Account
  </Button>
</div>

      </main>
    </div>
  );
};

export default Home;