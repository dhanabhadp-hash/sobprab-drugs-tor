CREATE TABLE public.po_document_cache (
  po_number TEXT PRIMARY KEY,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  item_count INTEGER NOT NULL DEFAULT 0,
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT ALL ON public.po_document_cache TO service_role;

ALTER TABLE public.po_document_cache ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_po_document_cache_last_accessed ON public.po_document_cache (last_accessed_at DESC);