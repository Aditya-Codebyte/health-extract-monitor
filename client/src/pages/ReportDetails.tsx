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
  History,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  TrendingDown,
  Minus,
  Trash2,
  PlusCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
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
  DialogFooter,
  DialogTrigger,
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
import { useReports } from "@/hooks/useReports";
import { useFormValidation } from "@/hooks/useFormValidation";
import { extraInfoSchema } from "@/lib/validations";
import { api } from "@/lib/api";
import type { Report } from "@/types/report";
import type { TestResult } from "@/types/testResult";
import type { PatientProfile, UpdatePatientProfileDto } from "@/types/patient";
import type { ReportListItem } from "@/types/reportList";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

interface UploadedFile {
  id: string;
  view_url: string;
  filename: string;
}

const getGroupingKey = (test: TestResult): string | null => {
  if (test.groupingKey) {
    return test.groupingKey;
  }
  if (test.canonicalTestKey) {
    return `CANON:${test.canonicalTestKey}`;
  }
  if (test.loincCode) {
    return `LOINC:${test.loincCode}`;
  }
  return null;
};

interface TrendDataPoint {
  date: string;
  value: number;
  label: string;
}

const TrendChart = ({
  data,
  height = 80,
  compact = false,
  refLow,
  refHigh,
}: {
  data: TrendDataPoint[];
  height?: number;
  compact?: boolean;
  refLow?: number | null;
  refHigh?: number | null;
}) => {
  if (data.length < 2)
    return (
      <div className="text-xs text-muted-foreground h-10 flex items-center justify-center">
        Not enough data for trend
      </div>
    );

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = (max - min) * 0.1 || 1;
  const yMin = Math.floor(min - padding);
  const yMax = Math.ceil(max + padding);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 5, left: compact ? -20 : 0, bottom: 5 }}>
        {!compact && (
          <XAxis
            dataKey="label"
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
          />
        )}
        {!compact && (
          <YAxis
            domain={[yMin, yMax]}
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={35}
          />
        )}
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(var(--popover))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "6px",
            fontSize: "12px",
          }}
          labelStyle={{ fontWeight: 600 }}
          formatter={(value: number) => [value.toFixed(2), "Value"]}
        />
        {refLow && (
          <ReferenceLine
            y={refLow}
            stroke="hsl(var(--destructive))"
            strokeDasharray="3 3"
            strokeOpacity={0.5}
          />
        )}
        {refHigh && (
          <ReferenceLine
            y={refHigh}
            stroke="hsl(var(--destructive))"
            strokeDasharray="3 3"
            strokeOpacity={0.5}
          />
        )}
        <Line
          type="monotone"
          dataKey="value"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          dot={{ fill: "hsl(var(--primary))", strokeWidth: 0, r: compact ? 3 : 4 }}
          activeDot={{ r: compact ? 4 : 6, fill: "hsl(var(--primary))" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

const ReportDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: report, isLoading: reportLoading } = useReport(id);
  const { data: testResults = [], isLoading: testsLoading } = useTestResults(id);
  const { data: patient, isLoading: patientLoading } = usePatient(
    report?.patientProfileId
  );
  const { data: dashboardData } = useReports(user?.id);
  const patientReports = useMemo(() => {
    if (!dashboardData?.reports || !report?.patientProfileId) return [];
    return dashboardData.reports.filter(
      (r) => r.patientProfileId === report.patientProfileId
    );
  }, [dashboardData?.reports, report?.patientProfileId]);

  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [historyData, setHistoryData] = useState<Record<string, TestResult[]>>(
    {}
  );
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);
  const [isExtraInfoOpen, setIsExtraInfoOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const {
    values: formValues,
    setValues: setFormValues,
    errors,
    handleChange,
    validate,
  } = useFormValidation(
    {
      phone: "",
      email: "",
      emergencyContact: "",
      bloodGroup: "",
      allergies: "",
      notes: "",
    },
    extraInfoSchema
  );

  const loading =
    reportLoading ||
    testsLoading ||
    (!!report?.patientProfileId && patientLoading);

  useEffect(() => {
    if (patient) {
      const clean = (val: any) =>
        val === null || val === "null" || val === undefined ? "" : String(val);

      setFormValues({
        phone: clean(patient.phone),
        email: clean(patient.email),
        emergencyContact: clean(patient.emergencyContact),
        bloodGroup: clean(patient.bloodGroup),
        allergies: clean(patient.allergies),
        notes: clean(patient.notes),
      });
    }
  }, [patient]);

  const displayableExtraInfo = useMemo(() => {
    if (!patient) return [];

    const labels: Record<string, string> = {
      phone: "Phone Number",
      email: "Email Address",
      emergencyContact: "Emergency Contact",
      bloodGroup: "Blood Group",
      allergies: "Allergies",
      notes: "Notes",
    };

    const fields = ["phone", "email", "emergencyContact", "bloodGroup", "allergies", "notes"] as const;

    return fields
      .filter((key) => {
        const value = patient[key];
        return (
          labels[key] &&
          value !== null &&
          value !== undefined &&
          String(value).trim() !== "" &&
          String(value).toLowerCase() !== "null"
        );
      })
      .map((key) => ({
        label: labels[key],
        value: patient[key] as string,
      }));
  }, [patient]);

  const handleSaveExtraInfo = async () => {
    if (!validate()) {
      toast.error("Please fix the errors in the form");
      return;
    }

    if (!report?.patientProfileId) {
      toast.error("Patient profile not linked");
      return;
    }

    setIsSaving(true);

    const payload: UpdatePatientProfileDto = {
      phone: formValues.phone || undefined,
      email: formValues.email || undefined,
      emergencyContact: formValues.emergencyContact || undefined,
      bloodGroup: formValues.bloodGroup || undefined,
      allergies: formValues.allergies || undefined,
      notes: formValues.notes || undefined,
    };

    try {
      await api.patch(`/profiles/${report.patientProfileId}`, payload);
      toast.success("Information saved successfully");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.patient(report.patientProfileId),
      });
      setIsExtraInfoOpen(false);
    } catch (error) {
      console.error("Extra-info error:", error);
      toast.error("Failed to save information");
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (patient && testResults.length > 0 && patientReports.length > 1) {
      fetchHistoryData();
    }
  }, [patient, testResults, patientReports]);

  const fetchHistoryData = async () => {
    if (!testResults.length || !patientReports.length || !report?.patientProfileId) return;

    const historyReportIds = patientReports
      .filter((r) => r.id !== id)
      .map((r) => r.id);

    if (historyReportIds.length === 0) return;

    try {
      const allHistoryResults: TestResult[] = [];
      for (const reportId of historyReportIds) {
        const results = await api.get<TestResult[]>(
          `/reports/${reportId}/test-results`
        );
        allHistoryResults.push(...results);
      }

      const grouped: Record<string, TestResult[]> = {};

      allHistoryResults.forEach((res) => {
        const key = getGroupingKey(res);
        if (!key) return;

        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(res);
      });

      setHistoryData(grouped);
    } catch (error) {
      console.error("Failed to fetch history data:", error);
    }
  };

  const getFlagColor = (flag: string | null) => {
    if (!flag) return "";
    const lowerFlag = flag.toLowerCase();
    if (
      lowerFlag === "high" ||
      lowerFlag === "h" ||
      lowerFlag === "critical high"
    ) {
      return "bg-destructive/10 text-destructive";
    }
    if (
      lowerFlag === "low" ||
      lowerFlag === "l" ||
      lowerFlag === "critical low"
    ) {
      return "bg-yellow-100 text-yellow-700";
    }
    if (lowerFlag === "normal" || lowerFlag === "n") {
      return "bg-success/10 text-success";
    }
    return "bg-yellow-100 text-yellow-700";
  };

  const formatReferenceRange = (
    low: number | null,
    high: number | null
  ) => {
    if (!low && !high) return "-";
    if (low && high) return `${low} - ${high}`;
    if (low) return `> ${low}`;
    if (high) return `< ${high}`;
    return "-";
  };

  const getHistoryDate = (result: TestResult) => {
    if (result.testDate) return result.testDate;
    const r = patientReports.find((pr) => pr.id === result.reportId);
    return (
      r?.collectionDate ||
      r?.reportDate ||
      r?.createdAt?.split("T")[0] ||
      "Unknown Date"
    );
  };

  const getDiff = (current: number, previous: number) => {
    const diff = current - previous;
    const percent = previous !== 0 ? (diff / previous) * 100 : 0;
    return { diff, percent };
  };

  const handleDeleteReport = async () => {
    if (
      !window.confirm(
        "Are you sure you want to delete this report? This action cannot be undone."
      )
    ) {
      return;
    }

    try {
      await api.delete(`/reports/${id}`);
      toast.success("Report deleted successfully");
      sessionStorage.removeItem("uploadData");
      sessionStorage.setItem("forceHomeRefresh", "true");
      navigate("/home", { replace: true });
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to delete report"
      );
    }
  };

  const openPreviewAndEnsureFile = async () => {
    try {
      const result = await api.get<{ url: string }>(
        `/upload/view/${id}`
      );

      if (result.url) {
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

  const displayNickname = patient?.displayName || "Health Report";
  const displayName =
    report.extractedPatientName || patient?.displayName || "Patient";
  const displayAge = patient?.approximateAge;
  const displayGender = patient?.gender;
  const displayRelation = patient?.relation;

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

        <div className="bg-card border border-border rounded-lg p-4 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">
                {displayNickname}'s Report
              </h1>
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {report.originalFilename}
              </p>
            </div>
            {patientReports.length > 1 && (
              <Select
                value={id}
                onValueChange={(newReportId) => {
                  if (newReportId !== id) {
                    navigate(`/report/${newReportId}`);
                  }
                }}
              >
                <SelectTrigger className="w-full sm:w-[180px] h-9">
                  <History className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm font-medium truncate">Previous Reports</span>
                </SelectTrigger>
                <SelectContent>
                  {patientReports.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      <div className="flex flex-col text-left max-w-[240px]">
                        <span className="font-medium truncate">
                          {r.originalFilename || "Health Report"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {r.collectionDate ||
                            r.reportDate ||
                            (r.createdAt
                              ? new Date(r.createdAt).toLocaleDateString(
                                  "en-US",
                                  {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  }
                                )
                              : "Unknown date")}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div>
            <h2 className="text-base sm:text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
              <User className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
              Patient's Information:
            </h2>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {displayName && (
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    Name (in Report)
                  </p>
                  <p className="text-sm font-medium">{displayName}</p>
                </div>
              </div>
            )}

            {displayNickname && (
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Display Name</p>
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-6">
          <div className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-3 mb-4">
              <h2 className="text-base sm:text-lg font-semibold text-foreground flex items-center gap-2">
                <Building className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                Lab Information
              </h2>

              <Button
                variant="outline"
                size="sm"
                onClick={() => openPreviewAndEnsureFile()}
                className="gap-2 w-full xs:w-auto"
              >
                <Eye className="w-4 h-4" />
                Preview Report
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {report.labName && (
                <div>
                  <p className="text-xs text-muted-foreground">Lab</p>
                  <p className="font-medium">{report.labName}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Lab No.</p>
                <p className="font-medium">{report.labNo || "-"}</p>
              </div>
              {report.collectionDate && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    Collection Date
                  </p>
                  <p className="font-medium">{report.collectionDate}</p>
                </div>
              )}
              {report.reportDate && (
                <div>
                  <p className="text-xs text-muted-foreground">Report Date</p>
                  <p className="font-medium">{report.reportDate}</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg p-4 sm:p-6">
            <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-3 mb-4">
              <h2 className="text-base sm:text-lg font-semibold text-foreground flex items-center gap-2">
                <Building className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                Additional Information
              </h2>

              <Dialog open={isExtraInfoOpen} onOpenChange={setIsExtraInfoOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 w-full xs:w-auto">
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
                          {errors.phone && (
                            <p className="text-[10px] text-red-500">
                              {errors.phone}
                            </p>
                          )}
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
                          {errors.email && (
                            <p className="text-[10px] text-red-500">
                              {errors.email}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label htmlFor="emergencyContact">
                            Emergency Contact
                          </Label>
                          <Input
                            id="emergencyContact"
                            name="emergencyContact"
                            value={formValues.emergencyContact}
                            onChange={handleChange}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="bloodGroup">Blood Group</Label>
                          <Input
                            id="bloodGroup"
                            name="bloodGroup"
                            placeholder="e.g., O+, A-"
                            value={formValues.bloodGroup}
                            onChange={handleChange}
                            className={
                              errors.bloodGroup ? "border-red-500" : ""
                            }
                          />
                          {errors.bloodGroup && (
                            <p className="text-[10px] text-red-500">
                              {errors.bloodGroup}
                            </p>
                          )}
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
                        {isSaving && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Save Information
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
            </div>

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

        <div className="bg-card border border-border rounded-lg p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Test Results
          </h2>
          {testResults.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No test results available yet
            </p>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {testResults.map((test) => {
                  const groupingKey = getGroupingKey(test);
                  const hasHistory =
                    groupingKey &&
                    historyData[groupingKey] &&
                    historyData[groupingKey].length > 0;
                  const isExpanded = expandedTestId === test.id;
                  const historyItems = hasHistory ? historyData[groupingKey] : [];

                  // Build chart data for mobile view
                  const currentTestDate =
                    test.testDate ||
                    report.collectionDate ||
                    report.reportDate ||
                    report.createdAt ||
                    new Date().toISOString();

                  const currentTestObj: TestResult = { ...test, testDate: currentTestDate };
                  const allInstances = [currentTestObj, ...historyItems];
                  const sortedHistory = allInstances.sort((a, b) => {
                    const dateA = getHistoryDate(a);
                    const dateB = getHistoryDate(b);
                    return new Date(dateA).getTime() - new Date(dateB).getTime();
                  });

                  const mobileChartData: TrendDataPoint[] = sortedHistory
                    .map((h) => {
                      const dateStr = getHistoryDate(h);
                      const value = parseFloat(h.numericValue?.toString() || "0");
                      return {
                        date: dateStr,
                        value: isNaN(value) ? 0 : value,
                        label: new Date(dateStr).toLocaleDateString("en-US", {
                          month: "short",
                          year: "2-digit",
                        }),
                      };
                    })
                    .filter((d) => !isNaN(d.value));

                  return (
                    <div
                      key={test.id}
                      className={`border border-border rounded-lg p-4 ${
                        hasHistory ? "cursor-pointer" : ""
                      }`}
                      onClick={() => {
                        if (hasHistory) {
                          setExpandedTestId(isExpanded ? null : test.id);
                        }
                      }}
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-foreground">{test.testName}</p>
                          {test.matchColor === "green" && test.loincCode && (
                            <p className="text-xs text-emerald-600">LOINC: {test.loincCode}</p>
                          )}
                          {test.matchColor === "blue" && (
                            <p className="text-xs text-blue-600">Canonical Match</p>
                          )}
                          {test.testCategory && (
                            <p className="text-xs text-muted-foreground">{test.testCategory}</p>
                          )}
                        </div>
                        {test.flag && (
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${getFlagColor(test.flag)}`}
                          >
                            {test.flag.toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-xs text-muted-foreground">Result</p>
                          <p className="font-semibold text-primary">
                            {test.resultValue || test.numericValue || "-"} {test.unit && <span className="text-muted-foreground font-normal">{test.unit}</span>}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Reference</p>
                          <p className="text-foreground">{formatReferenceRange(test.refLow, test.refHigh)}</p>
                        </div>
                      </div>

                      {hasHistory && (
                        <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <History className="w-3 h-3" />
                            {historyData[groupingKey!].length} previous record{historyData[groupingKey!].length > 1 ? "s" : ""}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      )}

                      {isExpanded && hasHistory && (
                        <div className="mt-3 pt-3 border-t border-border space-y-3">
                          {/* Compact trend chart for mobile */}
                          <div className="bg-muted/30 rounded-lg p-3">
                            <p className="text-xs font-medium text-muted-foreground mb-2">Trend</p>
                            <div className="h-[60px]">
                              <TrendChart
                                data={mobileChartData}
                                height={60}
                                compact={true}
                                refLow={test.refLow}
                                refHigh={test.refHigh}
                              />
                            </div>
                          </div>
                          {/* History list */}
                          <div className="space-y-2">
                            {historyItems.slice(0, 3).map((histItem) => (
                              <div key={histItem.id} className="flex justify-between text-xs bg-muted/50 rounded p-2">
                                <span className="text-muted-foreground">
                                  {new Date(getHistoryDate(histItem)).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })}
                                </span>
                                <span className="font-medium">
                                  {histItem.numericValue || histItem.resultValue} {histItem.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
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
                    const historyItems = hasHistory
                      ? historyData[groupingKey]
                      : [];

                    const currentTestDate =
                      test.testDate ||
                      report.collectionDate ||
                      report.reportDate ||
                      report.createdAt ||
                      new Date().toISOString();

                    const currentTestObj: TestResult = {
                      ...test,
                      testDate: currentTestDate,
                    };

                    const allInstances = [currentTestObj, ...historyItems];

                    const sortedHistoryDesc = allInstances.sort((a, b) => {
                      const dateA = getHistoryDate(a);
                      const dateB = getHistoryDate(b);
                      return (
                        new Date(dateB).getTime() - new Date(dateA).getTime()
                      );
                    });

                    const chartData: TrendDataPoint[] = [...sortedHistoryDesc]
                      .reverse()
                      .map((h) => {
                        const dateStr = getHistoryDate(h);
                        const value = parseFloat(h.numericValue?.toString() || "0");
                        return {
                          date: dateStr,
                          value: isNaN(value) ? 0 : value,
                          label: new Date(dateStr).toLocaleDateString("en-US", {
                            month: "short",
                            year: "2-digit",
                          }),
                        };
                      })
                      .filter((d) => !isNaN(d.value));

                    return (
                      <Fragment key={test.id}>
                        <TableRow
                          className={`group transition-colors ${
                            hasHistory
                              ? "cursor-pointer hover:bg-muted/50"
                              : ""
                          }`}
                          onClick={() => {
                            if (hasHistory) {
                              setExpandedTestId(isExpanded ? null : test.id);
                            } else if (!test.loincCode) {
                              toast.info(
                                "Standard code (LOINC) missing for this test, cannot track history."
                              );
                            } else {
                              toast.info(
                                "No previous records found for this test."
                              );
                            }
                          }}
                        >
                          <TableCell>
                            {hasHistory ? (
                              isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground opacity-50 group-hover:opacity-100" />
                              )
                            ) : (
                              <Minus className="h-4 w-4 text-muted-foreground opacity-20" />
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            <div>
                              <p>{test.testName}</p>

                              {test.matchColor === "green" && test.loincCode && (
                                <p className="text-xs font-medium text-emerald-600">
                                  LOINC: {test.loincCode}
                                </p>
                              )}

                              {test.matchColor === "blue" && (
                                <p className="text-xs font-medium text-blue-600">
                                  Canonical Match
                                </p>
                              )}

                              {test.matchColor === "yellow" && (
                                <p className="text-xs font-medium text-yellow-600">
                                  Fuzzy Match
                                </p>
                              )}
                            </div>
                          </TableCell>

                          <TableCell>{test.testCategory || "-"}</TableCell>
                          <TableCell className="font-semibold">
                            {test.resultValue || test.numericValue || "-"}
                          </TableCell>
                          <TableCell>{test.unit || "-"}</TableCell>
                          <TableCell>
                            {formatReferenceRange(test.refLow, test.refHigh)}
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

                        {isExpanded && hasHistory && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={7} className="p-0">
                              <div className="p-4 pl-6 lg:pl-12 grid grid-cols-1 lg:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-200">
                                <div className="bg-card border rounded-md p-4 flex flex-col overflow-hidden">
                                  <div className="mb-2">
                                    <h4 className="text-sm font-semibold text-muted-foreground">
                                      Trend Analysis
                                    </h4>
                                    <p className="text-xs text-muted-foreground">
                                      Last {chartData.length} records
                                    </p>
                                  </div>
                                  <div className="flex-1 min-h-[100px]">
                                    <TrendChart
                                      data={chartData}
                                      height={100}
                                      refLow={test.refLow}
                                      refHigh={test.refHigh}
                                    />
                                  </div>
                                </div>

                                <div className="lg:col-span-2 border rounded-md overflow-hidden bg-card">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="bg-muted/50">
                                        <TableHead className="h-8 text-xs">
                                          Date
                                        </TableHead>
                                        <TableHead className="h-8 text-xs">
                                          Result
                                        </TableHead>
                                        <TableHead className="h-8 text-xs">
                                          Comparison
                                        </TableHead>
                                        <TableHead className="h-8 text-xs">
                                          Status
                                        </TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {sortedHistoryDesc.map((histItem, idx) => {
                                        const isCurrentReport =
                                          histItem.id === test.id;
                                        const previousItem =
                                          sortedHistoryDesc[idx + 1];

                                        const thisVal = parseFloat(
                                          histItem.numericValue?.toString() ||
                                            "0"
                                        );
                                        const prevVal = previousItem
                                          ? parseFloat(
                                              previousItem.numericValue?.toString() ||
                                                "0"
                                            )
                                          : NaN;

                                        const diffData =
                                          !isNaN(thisVal) && !isNaN(prevVal)
                                            ? getDiff(thisVal, prevVal)
                                            : null;

                                        const displayDate =
                                          getHistoryDate(histItem);
                                        const formattedDate = new Date(
                                          displayDate
                                        ).toLocaleDateString("en-US", {
                                          year: "numeric",
                                          month: "short",
                                          day: "numeric",
                                        });

                                        return (
                                          <TableRow
                                            key={histItem.id}
                                            className={`hover:bg-transparent ${
                                              isCurrentReport
                                                ? "bg-primary/5"
                                                : ""
                                            }`}
                                          >
                                            <TableCell className="py-2 text-xs">
                                              <span
                                                className={
                                                  isCurrentReport
                                                    ? "font-semibold text-foreground"
                                                    : "text-muted-foreground"
                                                }
                                              >
                                                {isCurrentReport
                                                  ? "Current"
                                                  : formattedDate}
                                              </span>
                                              {isCurrentReport && (
                                                <span className="block text-[10px] text-muted-foreground">
                                                  {formattedDate}
                                                </span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-2 text-xs font-medium">
                                              {histItem.numericValue ||
                                                histItem.resultValue}{" "}
                                              <span className="text-muted-foreground scale-90 inline-block">
                                                {histItem.unit}
                                              </span>
                                            </TableCell>
                                            <TableCell className="py-2 text-xs">
                                              {diffData ? (
                                                <div
                                                  className={`flex items-center gap-1 ${
                                                    diffData.diff > 0
                                                      ? "text-rose-500"
                                                      : diffData.diff < 0
                                                      ? "text-emerald-600"
                                                      : "text-muted-foreground"
                                                  }`}
                                                >
                                                  {diffData.diff > 0 ? (
                                                    <TrendingUp className="w-3 h-3" />
                                                  ) : diffData.diff < 0 ? (
                                                    <TrendingDown className="w-3 h-3" />
                                                  ) : (
                                                    <Minus className="w-3 h-3" />
                                                  )}
                                                  <span>
                                                    {Math.abs(
                                                      diffData.diff
                                                    ).toFixed(1)}
                                                  </span>
                                                </div>
                                              ) : (
                                                <span className="text-muted-foreground">
                                                  -
                                                </span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-2">
                                              {histItem.flag ? (
                                                <span
                                                  className={`text-[10px] px-1.5 py-0.5 rounded ${getFlagColor(
                                                    histItem.flag
                                                  )}`}
                                                >
                                                  {histItem.flag}
                                                </span>
                                              ) : (
                                                <span className="text-muted-foreground text-[10px]">
                                                  -
                                                </span>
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
            </>
          )}
        </div>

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

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="w-[95vw] max-w-4xl h-[85vh] sm:h-[80vh] flex flex-col p-4 sm:p-6">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="text-base sm:text-lg truncate pr-8">
              Report Preview
              {uploadedFile?.filename && (
                <span className="hidden sm:inline text-muted-foreground font-normal"> - {uploadedFile.filename}</span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 mt-2">
            {uploadedFile?.view_url ? (
              <iframe
                src={uploadedFile.view_url}
                className="w-full h-full rounded-lg border"
                title="Report Preview"
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 p-4 sm:p-6">
                <p className="font-medium text-sm sm:text-base">Preview not yet available</p>
                <p className="text-xs sm:text-sm text-center">
                  We have requested the backend to prepare a preview for this
                  report. Please wait a moment and try again.
                </p>
                <Button
                  onClick={() => openPreviewAndEnsureFile()}
                  className="w-full max-w-[200px]"
                  size="sm"
                >
                  Retry
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ReportDetails;
