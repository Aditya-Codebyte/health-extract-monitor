import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, FileText, Loader2, CheckCircle, AlertCircle, RefreshCw, User, LogOut, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useReports } from "@/hooks/useReports";
import { navigateToPath } from "@/lib/navigation";
import { api } from "@/lib/api";
import { toast } from "sonner";
import type { ReportListItem } from "@/types/reportList";

const POLL_INTERVAL = 5000;

const RELATION_LABELS: Record<string, string> = {
  self: "Self",
  father: "Father",
  mother: "Mother",
  spouse: "Spouse",
  child: "Child",
  sibling: "Sibling",
  other: "Other",
};

const RELATION_ORDER = ["self", "father", "mother", "spouse", "child", "sibling", "other"];

interface PendingUpload {
  filename: string;
  profileName: string;
  relation: string;
  uploadTime: string;
}

interface GroupedReports {
  relation: string;
  displayName: string;
  reports: ReportListItem[];
  processingCount: number;
}

const Home = () => {
  const navigate = useNavigate();
  const { user, logout, deleteAccount } = useAuth();

  const { data, isLoading, refetch } = useReports(user?.id);
  const reports = useMemo(() => data?.reports || [], [data?.reports]);

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const previousReportsRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const force = sessionStorage.getItem("forceHomeRefresh");
    if (force === "true") {
      refetch();
      sessionStorage.removeItem("forceHomeRefresh");
    }
  }, [refetch]);

  // Load pending uploads from sessionStorage
  useEffect(() => {
    const pendingStr = sessionStorage.getItem("pendingUploads");
    if (pendingStr) {
      try {
        const pending = JSON.parse(pendingStr) as PendingUpload[];
        const now = Date.now();
        // Filter out uploads older than 5 minutes
        const validPending = pending.filter((p) => {
          const uploadTime = new Date(p.uploadTime).getTime();
          return now - uploadTime < 5 * 60 * 1000;
        });
        setPendingUploads(validPending);
        if (validPending.length !== pending.length) {
          sessionStorage.setItem("pendingUploads", JSON.stringify(validPending));
        }
      } catch (e) {
        console.error("Error parsing pendingUploads", e);
      }
    }
  }, [reports]);

  // Clear pending uploads that now exist in reports
  useEffect(() => {
    if (pendingUploads.length === 0) return;

    const reportFilenames = new Set(reports.map((r) => r.originalFilename));
    const stillPending = pendingUploads.filter((p) => !reportFilenames.has(p.filename));

    if (stillPending.length !== pendingUploads.length) {
      setPendingUploads(stillPending);
      if (stillPending.length === 0) {
        sessionStorage.removeItem("pendingUploads");
      } else {
        sessionStorage.setItem("pendingUploads", JSON.stringify(stillPending));
      }
    }
  }, [reports, pendingUploads]);

  // Toast notifications for completed reports
  useEffect(() => {
    const currentReports = new Map(reports.map((r) => [r.id, r.processingState]));

    currentReports.forEach((state, id) => {
      const previousState = previousReportsRef.current.get(id);
      if (previousState && previousState !== state) {
        const report = reports.find((r) => r.id === id);
        if (report) {
          if (state === "success") {
            toast.success(`Report ready: ${report.originalFilename}`, {
              duration: 5000,
              description: "Click to view details",
              action: {
                label: "View",
                onClick: () => navigate(`/report/${id}`),
              },
            });
          } else if (state === "error") {
            toast.error(`Processing failed: ${report.originalFilename}`, {
              duration: 6000,
            });
          }
        }
      }
    });

    previousReportsRef.current = currentReports;
  }, [reports, navigate]);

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
      await deleteAccount();
      sessionStorage.clear();
      localStorage.clear();
      navigateToPath("/");
    } catch (err) {
      console.error("Delete account failed:", err);
      alert("Failed to delete account. Please try again.");
    }
  };

  const isProcessing = (status: string | null) => {
    return status !== "success" && status !== "error";
  };

  const processingCount = useMemo(() => {
    return reports.filter((r) => isProcessing(r.processingState)).length + pendingUploads.length;
  }, [reports, pendingUploads]);

  // Group reports by relation
  const groupedReports = useMemo<GroupedReports[]>(() => {
    const groups = new Map<string, GroupedReports>();

    reports.forEach((report) => {
      const relation = report.profileRelation || "other";
      if (!groups.has(relation)) {
        groups.set(relation, {
          relation,
          displayName: report.profileDisplayName || RELATION_LABELS[relation] || relation,
          reports: [],
          processingCount: 0,
        });
      }
      const group = groups.get(relation)!;
      group.reports.push(report);
      if (isProcessing(report.processingState)) {
        group.processingCount++;
      }
    });

    // Sort reports within each group by date (newest first)
    groups.forEach((group) => {
      group.reports.sort((a, b) => {
        const dateA = new Date(a.collectionDate || a.reportDate || a.createdAt || 0).getTime();
        const dateB = new Date(b.collectionDate || b.reportDate || b.createdAt || 0).getTime();
        return dateB - dateA;
      });
    });

    // Sort groups by relation order
    return Array.from(groups.values()).sort((a, b) => {
      const indexA = RELATION_ORDER.indexOf(a.relation);
      const indexB = RELATION_ORDER.indexOf(b.relation);
      return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
    });
  }, [reports]);

  useEffect(() => {
    if (processingCount === 0) return;

    const pollInterval = setInterval(() => {
      refetch();
    }, POLL_INTERVAL);

    return () => clearInterval(pollInterval);
  }, [processingCount, refetch]);

  const toggleGroup = (relation: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(relation)) {
        next.delete(relation);
      } else {
        next.add(relation);
      }
      return next;
    });
  };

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
    });
  };

  const handleOpenReport = (report: ReportListItem) => {
    navigate(`/report/${report.id}`);
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleDeleteReport = async (reportId: string, reportName: string | null, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!window.confirm(`Are you sure you want to delete "${reportName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await api.delete(`/reports/${reportId}`);
      toast.success("Report deleted successfully");
      await refetch();
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to delete report");
    }
  };

  const renderReportCard = (report: ReportListItem) => {
    const processing = isProcessing(report.processingState);
    const displayDate = report.reportDate || report.collectionDate || report.createdAt || new Date().toISOString();

    return (
      <div
        key={report.id}
        onClick={() => !processing && handleOpenReport(report)}
        className={`bg-card border border-border rounded-lg p-4 transition-all relative overflow-hidden ${
          processing ? "cursor-not-allowed" : "cursor-pointer hover:border-primary hover:shadow-md"
        }`}
      >
        {processing && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex items-center justify-center">
            <div className="flex flex-col items-center gap-1">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
              <span className="text-xs font-medium text-primary">Processing...</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-8 h-8 text-muted-foreground flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {report.originalFilename}
              </p>
              <p className="text-xs text-muted-foreground">
                {report.labName && `${report.labName} • `}
                {formatDate(displayDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="flex items-center gap-1.5">
              {getStatusIcon(report.processingState)}
              <span
                className={`text-xs font-medium ${
                  report.processingState === "success"
                    ? "text-success"
                    : report.processingState === "error"
                      ? "text-destructive"
                      : "text-muted-foreground"
                }`}
              >
                {getStatusText(report.processingState)}
              </span>
            </div>
            {!processing && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={(e) => handleDeleteReport(report.id, report.originalFilename, e)}
                title="Delete report"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPendingCard = (pending: PendingUpload, index: number) => {
    return (
      <div
        key={`pending-${index}`}
        className="bg-card border border-border rounded-lg p-4 relative overflow-hidden cursor-not-allowed"
      >
        <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex items-center justify-center">
          <div className="flex flex-col items-center gap-1">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <span className="text-xs font-medium text-primary">Uploading...</span>
          </div>
        </div>
        <div className="flex items-center gap-3 opacity-50">
          <FileText className="w-8 h-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">{pending.filename}</p>
            <p className="text-xs text-muted-foreground">{formatDate(pending.uploadTime)}</p>
          </div>
        </div>
      </div>
    );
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">Your Reports</h1>
            {processingCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 bg-primary/10 text-primary text-xs sm:text-sm rounded-full">
                <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
                {processingCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isLoading} className="h-9 w-9">
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <Button onClick={() => navigate("/")} className="gap-2 h-9 text-sm">
              <Plus className="w-4 h-4" />
              <span className="hidden xs:inline">Upload</span>
              <span className="hidden sm:inline">Reports</span>
            </Button>
            <Button variant="outline" onClick={() => logout()} className="gap-2 h-9 text-sm">
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : groupedReports.length === 0 && pendingUploads.length === 0 ? (
          <div className="text-center py-20 bg-card rounded-lg border border-border">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No Reports Yet</h2>
            <p className="text-muted-foreground mb-6">
              Upload your first health report to get started
            </p>
            <Button onClick={() => navigate("/")}>Upload Reports</Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Pending Uploads Section */}
            {pendingUploads.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading {pendingUploads.length} file{pendingUploads.length > 1 ? "s" : ""}...</span>
                </div>
                <div className="grid gap-3">
                  {pendingUploads.map((pending, index) => renderPendingCard(pending, index))}
                </div>
              </div>
            )}

            {/* Grouped Reports */}
            {groupedReports.map((group) => {
              const isCollapsed = collapsedGroups.has(group.relation);

              return (
                <div key={group.relation} className="border border-border rounded-lg overflow-hidden">
                  {/* Group Header */}
                  <button
                    onClick={() => toggleGroup(group.relation)}
                    className="w-full flex items-center justify-between p-4 bg-muted/50 hover:bg-muted/70 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isCollapsed ? (
                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-muted-foreground" />
                      )}
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold text-foreground">
                          {group.displayName}
                          <span className="ml-2 text-sm font-normal text-muted-foreground">
                            ({RELATION_LABELS[group.relation] || group.relation})
                          </span>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {group.reports.length} report{group.reports.length !== 1 ? "s" : ""}
                          {group.processingCount > 0 && (
                            <span className="ml-2 text-primary">
                              • {group.processingCount} processing
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </button>

                  {/* Group Content */}
                  {!isCollapsed && (
                    <div className="p-4 bg-background">
                      <div className="grid gap-3">
                        {group.reports.map((report) => renderReportCard(report))}
                      </div>
                    </div>
                  )}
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
