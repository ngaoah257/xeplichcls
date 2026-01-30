-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create Users Table
CREATE TABLE IF NOT EXISTS public.medlink_users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'doctor', 'radiology', 'yhhn', 'settings', 'nspq')),
    phone TEXT,
    department TEXT,
    cchn TEXT,
    is_approved BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create Orders Table
CREATE TABLE IF NOT EXISTS public.cls_orders (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    patient_name TEXT NOT NULL,
    patient_id TEXT NOT NULL,
    doctor_id TEXT NOT NULL, -- References ID from medlink_users or auth.users
    doctor_name TEXT NOT NULL,
    test_type TEXT NOT NULL,
    clinical_diagnosis TEXT,
    urgency TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Chờ tiếp nhận',
    scheduled_time TIMESTAMP WITH TIME ZONE,
    room_number TEXT,
    department_name TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Create Order Logs Table
CREATE TABLE IF NOT EXISTS public.order_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    order_id UUID REFERENCES public.cls_orders(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    changed_by TEXT NOT NULL,
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) - Optional for initial setup but recommended
ALTER TABLE public.medlink_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cls_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_logs ENABLE ROW LEVEL SECURITY;

-- Creating simple policies for demonstration (ALLOW ALL for now to match current client-side logic)
-- In production, you would want stricter policies based on auth.uid()
CREATE POLICY "Enable all access for all users" ON public.medlink_users FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for all users" ON public.cls_orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Enable all access for all users" ON public.order_logs FOR ALL USING (true) WITH CHECK (true);


-- Enable Realtime (Safe Mode)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'medlink_users'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.medlink_users;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'cls_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cls_orders;
  END IF;
END $$;

