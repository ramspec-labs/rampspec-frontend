import { cn } from "@/lib/utils";

const styles = { success: "bg-emerald-100 text-emerald-800", warning: "bg-amber-100 text-amber-800", danger: "bg-red-100 text-red-800", info: "bg-cyan-100 text-cyan-800", neutral: "bg-slate-100 text-slate-700" } as const;

export function StatusBadge({ status, children, isLoading }: { status: keyof typeof styles; children: React.ReactNode; isLoading?: boolean }) { 
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold", styles[status])}>
      {isLoading && (
        <svg 
          className="h-3 w-3 animate-spin" 
          xmlns="http://www.w3.org/2000/svg" 
          fill="none" 
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      )}
      {children}
    </span>
  ); 
}
