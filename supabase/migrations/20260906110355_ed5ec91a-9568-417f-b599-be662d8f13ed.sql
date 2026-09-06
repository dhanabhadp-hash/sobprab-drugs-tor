CREATE TABLE public.drug_catalog (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  match_key text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  form text NOT NULL DEFAULT '',
  strength text NOT NULL DEFAULT '',
  spec text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'sheet',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.drug_catalog TO service_role;
ALTER TABLE public.drug_catalog ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.purchase_orders (
  po_number text NOT NULL PRIMARY KEY,
  title text NOT NULL DEFAULT '',
  item_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.po_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  po_number text NOT NULL REFERENCES public.purchase_orders(po_number) ON DELETE CASCADE,
  seq integer NOT NULL DEFAULT 0,
  match_key text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  form text NOT NULL DEFAULT '',
  strength text NOT NULL DEFAULT '',
  spec text NOT NULL DEFAULT '',
  matched boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX po_items_po_number_idx ON public.po_items (po_number, seq);
GRANT ALL ON public.po_items TO service_role;
ALTER TABLE public.po_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.doc_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key text NOT NULL,
  setting_value text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX doc_settings_key_idx ON public.doc_settings (setting_key, sort_order);
GRANT ALL ON public.doc_settings TO service_role;
ALTER TABLE public.doc_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_drug_catalog_updated_at BEFORE UPDATE ON public.drug_catalog
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_po_items_updated_at BEFORE UPDATE ON public.po_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_doc_settings_updated_at BEFORE UPDATE ON public.doc_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();