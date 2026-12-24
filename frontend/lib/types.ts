export type Role = "owner" | "admin" | "manager" | "staff";

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  date_joined: string;
}

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  business_type: string;
  currency_code: string;
  timezone: string;
  role: Role;
  is_active: boolean;
}

export interface Me extends User {
  organizations: OrgSummary[];
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  business_type: string;
  logo: string | null;
  timezone: string;
  currency_code: string;
  is_active: boolean;
  role: Role | null;
  created_at: string;
  updated_at: string;
}

export interface Membership {
  id: string;
  user: User;
  role: Role;
  status: string;
  joined_at: string;
}

export interface Invitation {
  id: string;
  email: string;
  role: Role;
  expires_at: string;
  accepted_at: string | null;
  invited_by_name: string | null;
  invite_url: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  created_at: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string;
  category: string;
  category_detail: CategorySummary;
  cost_price: string;
  selling_price: string;
  reorder_level: number;
  image: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  sku: string;
  reorder_level: number;
  is_active: boolean;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WarehouseSummary {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

export interface InventoryBalance {
  id: string;
  warehouse: WarehouseSummary;
  product: ProductSummary;
  on_hand_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  updated_at: string;
}

export type MovementType =
  | "OPENING"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "RESERVATION"
  | "RESERVATION_RELEASE"
  | "SALE"
  | "PURCHASE_RECEIPT"
  | "TRANSFER_OUT"
  | "TRANSFER_IN";

export interface InventoryMovement {
  id: string;
  warehouse: WarehouseSummary;
  product: ProductSummary;
  movement_type: MovementType;
  on_hand_delta: number;
  reserved_delta: number;
  reference_type: string;
  reference_id: string;
  reason: string;
  performed_by: string | null;
  performed_by_name: string | null;
  created_at: string;
}

export interface Address {
  id?: string;
  address_type: "SHIPPING" | "BILLING";
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  addresses: Address[];
  orders_count: number;
  created_at: string;
  updated_at: string;
}

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PAYMENT_FAILED"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export interface OrderItem {
  id: string;
  product: ProductSummary;
  sku_snapshot: string;
  name_snapshot: string;
  unit_price_snapshot: string;
  quantity: number;
  line_subtotal: string;
}

export interface Payment {
  id: string;
  order: string;
  provider: string;
  status: "PENDING" | "SUCCEEDED" | "FAILED";
  amount: string;
  currency_code: string;
  provider_reference: string;
  idempotency_key: string;
  failure_reason: string;
  created_at: string;
  updated_at: string;
}

export interface OrderListItem {
  id: string;
  order_number: string;
  customer: { id: string; name: string; email: string };
  warehouse: WarehouseSummary;
  status: OrderStatus;
  currency_code: string;
  grand_total: string;
  item_count: number;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer: { id: string; name: string; email: string; phone: string };
  warehouse: WarehouseSummary;
  status: OrderStatus;
  currency_code: string;
  subtotal: string;
  discount_total: string;
  tax_total: string;
  grand_total: string;
  notes: string;
  created_by: string | null;
  created_by_name: string | null;
  items: OrderItem[];
  payments: Payment[];
  allowed_transitions: OrderStatus[];
  is_cancellable: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PurchaseOrderStatus =
  | "DRAFT"
  | "ORDERED"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CANCELLED";

export interface PurchaseOrderItem {
  id: string;
  product: ProductSummary;
  quantity_ordered: number;
  quantity_received: number;
  quantity_outstanding: number;
  unit_cost_snapshot: string;
  line_total: string;
}

export interface PurchaseOrderListItem {
  id: string;
  purchase_order_number: string;
  supplier: { id: string; name: string };
  warehouse: WarehouseSummary;
  status: PurchaseOrderStatus;
  expected_delivery_date: string | null;
  subtotal: string;
  item_count: number;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  purchase_order_number: string;
  supplier: { id: string; name: string; email: string; phone: string; is_active: boolean };
  warehouse: WarehouseSummary;
  status: PurchaseOrderStatus;
  expected_delivery_date: string | null;
  subtotal: string;
  notes: string;
  created_by: string | null;
  created_by_name: string | null;
  items: PurchaseOrderItem[];
  created_at: string;
  updated_at: string;
}

export interface GoodsReceiptItem {
  id: string;
  product: ProductSummary;
  quantity: number;
  unit_cost_snapshot: string;
}

export interface GoodsReceipt {
  id: string;
  purchase_order: string;
  idempotency_key: string;
  notes: string;
  received_by_name: string | null;
  received_at: string;
  items: GoodsReceiptItem[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  related_resource_type: string;
  related_resource_id: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor: string | null;
  actor_email: string | null;
  actor_name: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface LowStockRow {
  product_id: string;
  name: string;
  sku: string;
  reorder_level: number;
  on_hand_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  locations: {
    warehouse_id: string;
    warehouse_name: string;
    on_hand_quantity: number;
    reserved_quantity: number;
  }[];
}

export interface AnalyticsRange {
  key: string;
  date_from: string;
  date_to: string;
  timezone?: string;
}

export interface AnalyticsOverview {
  range: AnalyticsRange & { timezone: string };
  metrics: {
    revenue: string;
    orders_count: number;
    qualifying_orders_count: number;
    average_order_value: string;
    successful_payments_total: string;
    low_stock_count: number;
    inventory_valuation: string;
  };
  definitions: Record<string, string>;
  order_status_breakdown: { status: OrderStatus; count: number }[];
  recent_orders: {
    id: string;
    order_number: string;
    customer_name: string;
    warehouse_code: string;
    status: OrderStatus;
    grand_total: string;
    currency_code: string;
    created_at: string;
  }[];
  low_stock: LowStockRow[];
}

export interface RevenuePoint {
  date: string;
  revenue: string;
  orders: number;
}

export interface TopProduct {
  product_id: string;
  name: string;
  sku: string;
  quantity_sold: number;
  revenue: string;
}

export interface Onboarding {
  has_product: boolean;
  has_warehouse: boolean;
  has_opening_inventory: boolean;
  has_customer: boolean;
  has_order: boolean;
  completed: number;
}
