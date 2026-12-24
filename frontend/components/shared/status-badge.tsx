import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const DOT_TONES: Record<string, string> = {
  neutral: "bg-zinc-400",
  info: "bg-blue-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
};

export function StatusBadge({
  label,
  tone = "neutral",
  className,
}: {
  label: string;
  tone?: keyof typeof DOT_TONES;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-auto gap-1.5 rounded-md border-0 bg-transparent px-0 py-0 text-xs font-medium text-secondary-foreground shadow-none",
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT_TONES[tone])} aria-hidden />
      {label}
    </Badge>
  );
}
