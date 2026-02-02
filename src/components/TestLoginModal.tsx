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
import { Copy, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

interface TestLoginModalProps {
    onTestLogin?: (email: string, password: string) => Promise<void>;
}

const generateRandomUser = () => {
    const randomId = Math.random().toString(36).substring(2, 8);
    const email = `test.user.${randomId}@example.com`;
    const password = `Test@${randomId}123`;
    const name = `Test User ${randomId.toUpperCase()}`;
    const dob = "1990-01-01";
    const mobile = `98${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;

    return { email, password, name, dob, mobile };
};

export function TestLoginModal({ onTestLogin }: TestLoginModalProps) {
    const [open, setOpen] = useState(false);
    const [testUser, setTestUser] = useState(generateRandomUser());
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const { signup, login } = useAuth();

    const handleCopy = async (text: string, field: string) => {
        await navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
        toast.success(`${field} copied!`);
    };

    const handleCreateAndLogin = async () => {
        setIsCreating(true);
        try {
            // Try to create the account using the signup webhook
            try {
                await signup(testUser);
                setOpen(false);
                toast.success("Test account created and logged in!");
            } catch (signupError: any) {
                // If user already exists, try to login
                if (signupError.message?.includes("already exists") || signupError.message?.includes("User already exists")) {
                    await login({ email: testUser.email, password: testUser.password });
                    setOpen(false);
                    toast.success("Logged in with existing test account!");
                } else {
                    throw signupError;
                }
            }
        } catch (error: any) {
            console.error("Test login error:", error);
            toast.error(error.message || "Failed to create test account. Try generating a new one.");
        } finally {
            setIsCreating(false);
        }
    };

    const handleGenerateNew = () => {
        setTestUser(generateRandomUser());
        toast.info("New test credentials generated!");
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                    🧪 Test Login
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Test Login</DialogTitle>
                    <DialogDescription>
                        Automatically create a test account and login. Copy credentials if needed.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Email</label>
                        <div className="flex items-center gap-2">
                            <code className="flex-1 px-3 py-2 bg-muted rounded text-sm">
                                {testUser.email}
                            </code>
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleCopy(testUser.email, "Email")}
                            >
                                {copiedField === "Email" ? (
                                    <Check className="h-4 w-4 text-green-500" />
                                ) : (
                                    <Copy className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Password</label>
                        <div className="flex items-center gap-2">
                            <code className="flex-1 px-3 py-2 bg-muted rounded text-sm">
                                {testUser.password}
                            </code>
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleCopy(testUser.password, "Password")}
                            >
                                {copiedField === "Password" ? (
                                    <Check className="h-4 w-4 text-green-500" />
                                ) : (
                                    <Copy className="h-4 w-4" />
                                )}
                            </Button>
                        </div>
                    </div>

                    <div className="flex gap-2 pt-4">
                        <Button
                            variant="outline"
                            onClick={handleGenerateNew}
                            className="flex-1"
                        >
                            Generate New
                        </Button>
                        <Button
                            onClick={handleCreateAndLogin}
                            disabled={isCreating}
                            className="flex-1"
                        >
                            {isCreating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Creating...
                                </>
                            ) : (
                                "Create & Login"
                            )}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
