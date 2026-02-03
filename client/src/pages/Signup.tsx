
import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { signupSchema, SignupFormData, checkPasswordStrength } from "@/lib/validations";
import { useAuth } from "@/hooks/useAuth";
import AuthLayout from "@/components/AuthLayout";
import { cn } from "@/lib/utils";
import { Check, X } from "lucide-react";
import { TestLoginModal } from "@/components/TestLoginModal";

// CHANGE: Added password visibility toggle and strength indicator
const Signup = () => {
    const { signup } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [passwordStrength, setPasswordStrength] = useState({ strength: "weak" as const, feedback: [] as string[], score: 0 });
    const today = new Date().toISOString().split("T")[0];

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<SignupFormData>({
        resolver: zodResolver(signupSchema),
        defaultValues: {
            name: "",
            dob: "",
            mobile: "",
            email: "",
            password: "",
        },
    });

    // CHANGE: Watch password field to show real-time strength feedback
    const passwordValue = watch("password");

    useState(() => {
        if (passwordValue) {
            const strength = checkPasswordStrength(passwordValue);
            setPasswordStrength(strength);
        }
    }, [passwordValue]);

    const onSubmit = async (data: SignupFormData) => {
        setIsSubmitting(true);
        try {
            await signup(data);
            toast.success("Account created successfully");
        } catch (error: any) {
            console.error("Signup error:", error);
            toast.error(error.message || "Failed to create account");
        } finally {
            setIsSubmitting(false);
        }
    };

    // CHANGE: Get color based on password strength
    const getStrengthColor = () => {
        switch (passwordStrength.strength) {
            case "weak": return "text-destructive";
            case "fair": return "text-yellow-500";
            case "good": return "text-blue-500";
            case "strong": return "text-success";
            default: return "text-muted-foreground";
        }
    };

    // CHANGE: Get progress bar color
    const getProgressColor = () => {
        switch (passwordStrength.strength) {
            case "weak": return "bg-destructive";
            case "fair": return "bg-yellow-500";
            case "good": return "bg-blue-500";
            case "strong": return "bg-success";
            default: return "bg-muted";
        }
    };

    const handleTestLogin = async (email: string, password: string) => {
        setIsSubmitting(true);
        try {
            const { login } = useAuth();
            await login({ email, password });
            toast.success("Logged in with test account!");
        } catch (error: any) {
            toast.error(error.message || "Failed to login");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout
            title="Create an account"
            description="Enter your details to get started"
            headerAction={<TestLoginModal onTestLogin={handleTestLogin} />}
        >
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                        id="name"
                        placeholder="Enter full name"
                        className={cn(errors.name && "border-destructive focus-visible:ring-destructive")}
                        {...register("name")}
                    />
                    {errors.name && (
                        <p className="text-sm text-destructive">{errors.name.message}</p>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="dob">Date of Birth</Label>
                        <Input
                            id="dob"
                            type="date"
                            max={today}
                            className={cn(errors.dob && "border-destructive focus-visible:ring-destructive")}
                            {...register("dob")}
                        />
                        {errors.dob && (
                            <p className="text-sm text-destructive">{errors.dob.message}</p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="mobile">Mobile Number</Label>
                        <Input
                            id="mobile"
                            placeholder="Enter your Mobile Number with country code"
                            className={cn(errors.mobile && "border-destructive focus-visible:ring-destructive")}
                            {...register("mobile")}
                        />
                        {errors.mobile && (
                            <p className="text-sm text-destructive">{errors.mobile.message}</p>
                        )}
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                        id="email"
                        type="email"
                        placeholder="Enter your Email ID"
                        className={cn(errors.email && "border-destructive focus-visible:ring-destructive")}
                        {...register("email")}
                    />
                    {errors.email && (
                        <p className="text-sm text-destructive">{errors.email.message}</p>
                    )}
                </div>

                {/* CHANGE: Enhanced password field with visibility toggle and strength indicator */}
                <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                        <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            className={cn(errors.password && "border-destructive focus-visible:ring-destructive")}
                            {...register("password")}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground text-sm"
                        >
                            {showPassword ? "Hide" : "Show"}
                        </button>
                    </div>
                    {errors.password && (
                        <p className="text-sm text-destructive">{errors.password.message}</p>
                    )}

                    {/* CHANGE: Password strength indicator */}
                    {passwordValue && (
                        <div className="space-y-2 mt-2">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">Strength:</span>
                                <span className={cn("font-medium capitalize", getStrengthColor())}>
                                    {passwordStrength.strength}
                                </span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                                <div
                                    className={cn("h-full rounded-full transition-all", getProgressColor())}
                                    style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                                />
                            </div>
                            {passwordStrength.feedback.length > 0 && (
                                <div className="space-y-1">
                                    {passwordStrength.feedback.map((item, idx) => (
                                        <div key={idx} className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <X className="w-3 h-3 text-destructive" />
                                            <span>Add {item}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {passwordStrength.feedback.length === 0 && (
                                <div className="flex items-center gap-2 text-xs text-success">
                                    <Check className="w-3 h-3" />
                                    <span>Strong password</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? "Creating account..." : "Sign Up"}
                </Button>
                <div className="text-center text-sm">
                    Already have an account?{" "}
                    <Link to="/login" className="text-primary hover:underline">
                        Login
                    </Link>
                </div>
            </form>
        </AuthLayout>
    );
};

export default Signup;
