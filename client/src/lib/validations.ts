import { z } from "zod";

// Upload form validation schema
export const uploadFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(100, "Display name must be less than 100 characters")
    .optional(),
  relation: z.string().min(1, "Please select a relation"),
  file: z
    .instanceof(File, { message: "Please upload a report file" })
    .refine(
      (file) => file.size <= 10 * 1024 * 1024,
      "File size must be less than 10MB"
    )
    .refine(
      (file) => file.type === "application/pdf" || file.type.startsWith("image/"),
      "Only PDF and image files are accepted"
    ),
});

export type UploadFormData = z.infer<typeof uploadFormSchema>;

/**
 * Reusable Password Strength Schema
 * Requires 8+ chars, uppercase, lowercase, number, and special character.
 */
export const passwordStrengthSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

export const extraInfoSchema = z.object({
  phone: z
    .string()
    .regex(/^\d+$/, "Phone must contain only numbers")
    .min(10, "Phone number must be at least 10 digits")
    .max(15, "Phone number is too long")
    .optional()
    .or(z.literal("")),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  emergencyContact: z
    .string()
    .regex(/^\d+$/, "Must be numbers only")
    .min(10, "Must be at least 10 digits")
    .optional()
    .or(z.literal("")),
  bloodGroup: z
    .string()
    .regex(/^(A|B|AB|O)[+-]$/, "Invalid blood group (e.g. A+, O-)")
    .optional()
    .or(z.literal("")),
  allergies: z.string().optional(),
  notes: z.string().optional(),
});

export type ExtraInfoFormData = z.infer<typeof extraInfoSchema>;

// Validation helper for conditional fields
export const validateFieldIfFilled = (
  value: string,
  schema: z.ZodSchema
): { isValid: boolean; error?: string } => {
  if (!value || value.trim() === "") {
    return { isValid: true };
  }

  const result = schema.safeParse(value);
  if (result.success) {
    return { isValid: true };
  }

  return { isValid: false, error: result.error.errors[0]?.message };
};

// Login validation schema
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export type LoginFormData = z.infer<typeof loginSchema>;

// Signup validation schema
export const signupSchema = z.object({
  firstName: z
    .string()
    .min(2, "First name must be at least 2 characters")
    .max(64, "First name must be less than 64 characters")
    .optional(),
  lastName: z
    .string()
    .min(2, "Last name must be at least 2 characters")
    .max(64, "Last name must be less than 64 characters")
    .optional(),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Invalid email address"),
  password: passwordStrengthSchema,
});

export type SignupFormData = z.infer<typeof signupSchema>;

/**
 * Password strength checker utility
 * Returns strength level and feedback for UI display
 */
export const checkPasswordStrength = (
  password: string
): {
  strength: "weak" | "fair" | "good" | "strong";
  feedback: string[];
  score: number;
} => {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push("At least 8 characters");
  }

  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push("One uppercase letter");
  }

  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push("One lowercase letter");
  }

  if (/[0-9]/.test(password)) {
    score += 1;
  } else {
    feedback.push("One number");
  }

  if (/[^A-Za-z0-9]/.test(password)) {
    score += 1;
  } else {
    feedback.push("One special character");
  }

  let strength: "weak" | "fair" | "good" | "strong";
  if (score <= 2) {
    strength = "weak";
  } else if (score === 3) {
    strength = "fair";
  } else if (score === 4) {
    strength = "good";
  } else {
    strength = "strong";
  }

  return {
    strength,
    feedback: feedback.length ? feedback : ["Strong password"],
    score,
  };
};
