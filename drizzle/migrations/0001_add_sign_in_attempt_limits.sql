CREATE TABLE public.sign_in_attempts (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sign_in_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sign_in_attempts FROM anon, authenticated;
GRANT ALL ON public.sign_in_attempts TO service_role;

CREATE FUNCTION public.take_sign_in_attempt(_key text, _limit integer, _window interval)
RETURNS boolean
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO public.sign_in_attempts AS a (key, attempts) VALUES (_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start < now() - _window THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start < now() - _window THEN now() ELSE a.window_start END
  RETURNING a.attempts <= _limit;
$$;
REVOKE EXECUTE ON FUNCTION public.take_sign_in_attempt(text, integer, interval) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_sign_in_attempt(text, integer, interval) TO service_role;

CREATE FUNCTION public.return_sign_in_attempt(_key text)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  UPDATE public.sign_in_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _key;
$$;
REVOKE EXECUTE ON FUNCTION public.return_sign_in_attempt(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.return_sign_in_attempt(text) TO service_role;