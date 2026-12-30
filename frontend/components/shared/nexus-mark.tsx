import { cn } from "@/lib/utils";

/** NEXUS mark in the bento-04 style: an ink tile with four rounded cells, two in the orange accent. */
export function NexusMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-8 shrink-0 grid-cols-2 gap-[3px] rounded-[10px] bg-[var(--ink)] p-[6px]",
        className,
      )}
      aria-hidden
    >
      <span className="rounded-[3px] bg-[var(--brand)]" />
      <span className="rounded-full bg-white/90" />
      <span className="rounded-full bg-white/90" />
      <span className="rounded-[3px] bg-[var(--brand)]" />
    </span>
  );
}
