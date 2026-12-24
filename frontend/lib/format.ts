export const ALL_ROLES = ["owner", "admin", "manager", "staff"] as const;
export const MANAGEMENT_ROLES = ["owner", "admin", "manager"] as const;
export const ADMIN_ROLES = ["owner", "admin"] as const;

export type RoleName = (typeof ALL_ROLES)[number];

export function formatMoney(value: string | number | null | undefined, currency = "INR"): string {
  const numeric = typeof value === "string" ? Number(value) : (value ?? 0);
  if (Number.isNaN(numeric)) return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toFixed(2)}`;
  }
}

export function formatNumber(value: number | string | null | undefined): string {
  const numeric = typeof value === "string" ? Number(value) : (value ?? 0);
  if (Number.isNaN(numeric)) return "—";
  return new Intl.NumberFormat("en-IN").format(numeric);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Pending payment",
  PAYMENT_FAILED: "Payment failed",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const PO_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  ORDERED: "Ordered",
  PARTIALLY_RECEIVED: "Partially received",
  RECEIVED: "Received",
  CANCELLED: "Cancelled",
};

export const MOVEMENT_LABELS: Record<string, string> = {
  OPENING: "Opening stock",
  ADJUSTMENT_IN: "Adjustment in",
  ADJUSTMENT_OUT: "Adjustment out",
  RESERVATION: "Reservation",
  RESERVATION_RELEASE: "Reservation release",
  SALE: "Sale",
  PURCHASE_RECEIPT: "Purchase receipt",
  TRANSFER_OUT: "Transfer out",
  TRANSFER_IN: "Transfer in",
};

export const BUSINESS_TYPE_LABELS: Record<string, string> = {
  retail: "Retail",
  wholesale: "Wholesale",
  distribution: "Distribution",
  ecommerce: "E-commerce",
  other: "Other",
};

export const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  manager: "Manager",
  staff: "Staff",
};

export function statusTone(status: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (status) {
    case "DELIVERED":
    case "RECEIVED":
    case "CONFIRMED":
    case "SUCCEEDED":
      return "success";
    case "SHIPPED":
    case "PARTIALLY_RECEIVED":
    case "PROCESSING":
    case "ORDERED":
      return "info";
    case "PENDING_PAYMENT":
    case "DRAFT":
      return "warning";
    case "PAYMENT_FAILED":
    case "FAILED":
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}

export function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
