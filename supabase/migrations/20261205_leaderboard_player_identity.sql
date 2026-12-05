-- Execute no SQL Editor do projeto Supabase antes de habilitar a identidade completa no ranking.
ALTER TABLE public.leaderboard
  ADD COLUMN IF NOT EXISTS player_id text,
  ADD COLUMN IF NOT EXISTS country_code text;

CREATE INDEX IF NOT EXISTS leaderboard_player_id_idx
  ON public.leaderboard (player_id);

COMMENT ON COLUMN public.leaderboard.player_id IS 'Identificador público de cinco dígitos salvo no navegador do jogador.';
COMMENT ON COLUMN public.leaderboard.country_code IS 'Código de país aproximado a partir do idioma/região do navegador.';
