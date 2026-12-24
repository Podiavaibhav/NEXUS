import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function DataTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border bg-card", className)}>
      <Table className="min-w-[640px]">{children}</Table>
    </div>
  );
}

export { TableBody, TableCell, TableHead, TableHeader, TableRow };
