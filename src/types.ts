export type Status = "pendiente" | "entregado" | "cancelado";
export type Role = "admin" | "empleado";

export type Product = {
  id: string;
  name: string;
  price: number;
  active: boolean;
  stock: number;
  min_stock: number;
};

export type OrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

export type Order = {
  id: string;
  customer_name: string;
  phone: string | null;
  notes: string | null;
  status: Status;
  total: number;
  created_at: string;
  order_items?: OrderItem[];
};

export type Profile = { email: string | null; role: Role };
