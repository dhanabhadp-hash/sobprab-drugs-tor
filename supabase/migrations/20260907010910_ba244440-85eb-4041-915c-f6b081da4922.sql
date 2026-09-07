CREATE TABLE public.po_document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  item_count integer NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (po_number, version)
);

GRANT ALL ON public.po_document_versions TO service_role;

ALTER TABLE public.po_document_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role manages document versions"
ON public.po_document_versions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX po_document_versions_po_idx ON public.po_document_versions (po_number, version DESC);

CREATE TRIGGER update_po_document_versions_updated_at
BEFORE UPDATE ON public.po_document_versions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();