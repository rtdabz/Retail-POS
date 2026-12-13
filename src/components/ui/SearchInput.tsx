import { Search, X } from 'lucide-react';

interface SearchInputProps {
  inputRef?: React.Ref<HTMLInputElement>;
  autoFocus?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}

export function SearchInput({
  inputRef,
  autoFocus,
  value,
  onChange,
  placeholder = 'Search…',
  ariaLabel,
  className = 'w-64 sm:w-72',
  onKeyDown,
}: SearchInputProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B]" />
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-8 pr-7 text-sm text-[#1F2937] placeholder:text-[#64748B]/70 transition-colors focus:border-[#16A34A] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/15"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
