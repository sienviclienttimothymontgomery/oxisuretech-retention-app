export type Profile = {
  id?: string;
  email?: string | null;
  auth_provider?: string | null;
  user_type: string | null;
  path_type: string | null;
  product_sku: string | null;
  quantity: number | null;
  onboarding_completed: boolean | null;
  order_verified?: boolean | null;
  order_id?: string | null;
  is_admin?: boolean | null;
  push_token?: string | null;
  notifications_push: boolean | null;
  notifications_email: boolean | null;
  created_at: string | null;
  tracker_started_at: string | null;
  updated_at?: string | null;
};

export type Dependent = {
  id: string;
  caregiver_id?: string;
  name: string;
  product_sku: string | null;
  quantity: number | null;
  last_replaced_at: string | null;
  notes: string | null;
  created_at: string | null;
};

export type DiscountTier = {
  code: string;
  percent: number;
  label: string;
  message: string;
};

export type ReorderSource = 'web' | 'mobile' | 'email' | 'push';
