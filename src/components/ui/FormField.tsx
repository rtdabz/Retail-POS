import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-medium text-[#1F2937]"
      >
        {label}
        {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-[#DC2626]">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-[#64748B]">{hint}</p>
      ) : null}
    </div>
  );
}

const INPUT_BASE =
  'w-full rounded-lg border bg-white px-3 text-sm text-[#1F2937] placeholder:text-[#64748B]/70 transition-colors focus:outline-none focus:ring-2';

export function Input({
  hasError = false,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  return (
    <input
      className={`h-10 ${INPUT_BASE} ${
        hasError
          ? 'border-[#DC2626]/60 focus:border-[#DC2626] focus:ring-[#DC2626]/15'
          : 'border-[#E2E8F0] focus:border-[#16A34A] focus:ring-[#16A34A]/15'
      } disabled:bg-[#F0FDF4]/60 disabled:text-[#64748B] ${className}`}
      {...props}
    />
  );
}

export function Select({
  hasError = false,
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }) {
  return (
    <select
      className={`h-10 ${INPUT_BASE} ${
        hasError
          ? 'border-[#DC2626]/60 focus:border-[#DC2626] focus:ring-[#DC2626]/15'
          : 'border-[#E2E8F0] focus:border-[#16A34A] focus:ring-[#16A34A]/15'
      } disabled:bg-[#F0FDF4]/60 disabled:text-[#64748B] ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  hasError = false,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }) {
  return (
    <textarea
      className={`py-2 ${INPUT_BASE} ${
        hasError
          ? 'border-[#DC2626]/60 focus:border-[#DC2626] focus:ring-[#DC2626]/15'
          : 'border-[#E2E8F0] focus:border-[#16A34A] focus:ring-[#16A34A]/15'
      } ${className}`}
      {...props}
    />
  );
}
