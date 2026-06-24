-- Add tenant branding fields (idempotent - columns already exist on VPS)
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS clinic_stamp_url TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#2563eb';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS secondary_color TEXT DEFAULT '#ffffff';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS pdf_header_text TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS pdf_footer_text TEXT;
