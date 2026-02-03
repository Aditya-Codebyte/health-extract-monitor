import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";

interface TestReport {
    name: string;
    category: string;
    description: string;
    filename: string;
}

const TEST_REPORTS: TestReport[] = [
    {
        name: "Lipid Profile Test",
        category: "Standard Test",
        description: "Basic lipid panel with cholesterol, HDL, LDL, triglycerides",
        filename: "lipid-profile-test.pdf",
    },
    {
        name: "Long PDF Test",
        category: "Stress Test",
        description: "19-page comprehensive report to test OCR and processing",
        filename: "long-pdf-test.pdf",
    },
    {
        name: "Trend Analysis - Report 1",
        category: "Trend Analysis",
        description: "First report for testing historical trends (Nov 2022)",
        filename: "CBCReportYearNov2022.png",
    },
    {
        name: "Trend Analysis - Report 2",
        category: "Trend Analysis",
        description: "Second report for testing historical trends (Dec 2022)",
        filename: "CBCReportYearDec2022.png",
    },
    {
        name: "Trend Analysis - Report 3",
        category: "Trend Analysis",
        description: "Third report for testing historical trends (Dec 2023)",
        filename: "CBCReportYearDec2023.png",
    },
];

interface TestReportsDialogProps {
    onFileSelect?: (file: File) => void;
}

export function TestReportsDialog({ onFileSelect }: TestReportsDialogProps) {
    const [open, setOpen] = useState(false);

    const handleDownload = async (report: TestReport) => {
        try {
            const response = await fetch(`${import.meta.env.BASE_URL}test-reports/${report.filename}`);
            if (!response.ok) {
                throw new Error("Report not found");
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = report.filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            toast.success(`Downloaded ${report.name}`);
        } catch (error) {
            toast.error("Failed to download report. Make sure test files are in /public/test-reports/");
        }
    };

    const handleUseReport = async (report: TestReport) => {
        try {
            const response = await fetch(`${import.meta.env.BASE_URL}test-reports/${report.filename}`);
            if (!response.ok) {
                throw new Error("Report not found");
            }

            const blob = await response.blob();
            // Use the blob's actual MIME type, or detect from filename
            const mimeType = blob.type || (report.filename.endsWith('.png') ? 'image/png' : 'application/pdf');
            const file = new File([blob], report.filename, { type: mimeType });

            if (onFileSelect) {
                onFileSelect(file);
                setOpen(false);
                toast.success(`Selected ${report.name}`);
            }
        } catch (error) {
            toast.error("Failed to load report");
        }
    };

    const groupedReports = TEST_REPORTS.reduce((acc, report) => {
        if (!acc[report.category]) {
            acc[report.category] = [];
        }
        acc[report.category].push(report);
        return acc;
    }, {} as Record<string, TestReport[]>);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                    🧪 Test Reports
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Test Reports</DialogTitle>
                    <DialogDescription>
                        Download or use sample reports for testing the upload and processing flow.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                    {Object.entries(groupedReports).map(([category, reports]) => (
                        <div key={category} className="space-y-3">
                            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                                {category}
                            </h3>
                            <div className="space-y-2">
                                {reports.map((report) => (
                                    <div
                                        key={report.filename}
                                        className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                                    >
                                        <FileText className="h-5 w-5 text-primary mt-0.5" />
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-medium text-sm">{report.name}</h4>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                {report.description}
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => handleDownload(report)}
                                                className="gap-1"
                                            >
                                                <Download className="h-3 w-3" />
                                                Download
                                            </Button>
                                            {onFileSelect && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleUseReport(report)}
                                                >
                                                    Use
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

            </DialogContent>
        </Dialog>
    );
}
