import { useState, useCallback, ChangeEvent } from "react";
import { z } from "zod";

interface ValidationErrors {
  [key: string]: string | undefined;
}

// Updated hook to manage state, changes, and validation
export const useFormValidation = <T extends z.ZodRawShape>(
  initialValues: z.infer<z.ZodObject<T>>,
  schema: z.ZodObject<T>
) => {
  const [values, setValues] = useState<z.infer<z.ZodObject<T>>>(initialValues);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validateField = useCallback(
    (name: string, value: unknown): string | undefined => {
      const fieldSchema = schema.shape[name];
      if (!fieldSchema) return undefined;

      const result = fieldSchema.safeParse(value);
      if (result.success) return undefined;
      return result.error.errors[0]?.message;
    },
    [schema]
  );

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { name, value } = e.target;
      
      // Update value
      setValues((prev) => ({ ...prev, [name]: value }));
      
      // Validate on change
      const error = validateField(name, value);
      setErrors((prev) => ({ ...prev, [name]: error }));
      setTouched((prev) => ({ ...prev, [name]: true }));
    },
    [validateField]
  );

  // Alias for validateAll that uses internal values
  const validate = useCallback((): boolean => {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return true;
    }

    const newErrors: ValidationErrors = {};
    result.error.errors.forEach((err) => {
      const field = err.path[0] as string;
      if (!newErrors[field]) {
        newErrors[field] = err.message;
      }
    });
    setErrors(newErrors);
    return false;
  }, [schema, values]);

  const resetValidation = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  return {
    values,
    setValues,
    errors,
    touched,
    handleChange,
    validate,
    validateField,
    resetValidation,
  };
};