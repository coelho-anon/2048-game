-- Execute no Supabase SQL Editor para aplicar a validação no banco.
-- O trigger protege INSERT/UPDATE mesmo quando alguém ignora o formulário do jogo.
-- Não altera políticas RLS nem permissões da tabela.

create or replace function public.reject_offensive_leaderboard_nickname()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_text text;
  v_token text;
  v_compact text;
  v_blocked text[] := array[
    'arombado','arombada','arombados','arombadas',
    'buceta','bucetao','bucetinha','bucetuda',
    'caralho','carai','krl','krlh','cacete','arombado',
    'corno','cornos','cornuda','cornudo',
    'desgraca','desgracado','desgracada',
    'fdp','filhadaputa','foda','fodase','foder','fode','fodendo',
    'fodido','fodida','fudido','fudida',
    'merda','merdas','piranha','pora','porada','poras',
    'puta','puto','putas','putos','putaria','putaso','putasa','ashole','bulshit','niger','niga','putinha','putona',
    'retardado','retardada','retardados','retardadas',
    'bundao','bondao','bunduda','bundudo','viado','viada','viadinho',
    'vagabundo','vagabunda','bosta','bostao','bostinha','cuzao','cuzinho',
    'pqp','vsf','tnc','bct',
    'bitch','fuck','fucker','fucking','motherfucker','shit','bulshit','bullshit',
    'ashole','asshole','bastard','slut','whore','niger','niga','nigger','nigga'
  ];
begin
  v_text := lower(coalesce(new.nickname, ''));
  -- Diacríticos latinos, homoglyphs cirílicos/greco e leetspeak comuns.
  v_text := translate(v_text, 'áàãâäéèêëíìîïóòõôöúùûüç', 'aaaaaeeeeiiiiooooouuuuc');
  v_text := translate(v_text, '01345789@$!|', 'oieastbgasii');
  v_text := translate(v_text, 'аеорсхуіјктмвнαβεικορτυχ', 'aeopcxyijktmbhabeikoptyx');
  v_text := replace(v_text, chr(8203), '');
  v_text := replace(v_text, chr(8204), '');
  v_text := replace(v_text, chr(8205), '');
  v_text := replace(v_text, chr(65279), '');
  v_text := regexp_replace(v_text, '[^a-z0-9]+', ' ', 'g');
  v_text := regexp_replace(v_text, '([a-z0-9])\1+', '\1', 'g');
  v_text := btrim(regexp_replace(v_text, '\s+', ' ', 'g'));
  -- Mantém a expressão técnica "análise FODA" fora da lista de bloqueio.
  v_text := regexp_replace(v_text, '(^| )analise foda( |$)', ' ', 'g');
  v_text := btrim(regexp_replace(v_text, '\s+', ' ', 'g'));

  foreach v_token in array regexp_split_to_array(v_text, ' ') loop
    if v_token = any(v_blocked) then
      raise exception 'Este apelido não pode ser registrado. Escolha outro, sem palavras ofensivas.'
        using errcode = 'check_violation';
    end if;
  end loop;

  -- Se o apelido inteiro foi digitado letra a letra, a forma compacta
  -- também é comparada por igualdade, nunca por substring.
  v_compact := replace(v_text, ' ', '');
  if v_compact = any(v_blocked) then
    raise exception 'Este apelido não pode ser registrado. Escolha outro, sem palavras ofensivas.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists leaderboard_nickname_moderation on public.leaderboard;
create trigger leaderboard_nickname_moderation
before insert or update of nickname on public.leaderboard
for each row
execute function public.reject_offensive_leaderboard_nickname();
