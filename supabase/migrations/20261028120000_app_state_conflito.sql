-- Todo o dado de um restaurante fica num único JSON (app_state.state), e cada gravação
-- substitui o JSON inteiro. Sem esta trava, uma aba aberta antes de outra pessoa (o admin,
-- ou o próprio cliente em outro aparelho) alterar a conta grava por cima e apaga as
-- alterações dela.
--
-- Cada UPDATE precisa informar em base_updated_at o updated_at da versão em que se baseou;
-- se a linha mudou desde então, a gravação é recusada (o app busca a versão nova, junta as
-- alterações e grava de novo). Versões antigas do app não enviam a coluna e também são
-- recusadas. A cópia de dados do Painel Admin, que substitui tudo de propósito, envia
-- 'infinity'.

ALTER TABLE public.app_state ADD COLUMN IF NOT EXISTS base_updated_at timestamptz;

CREATE OR REPLACE FUNCTION public.app_state_conflito()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.base_updated_at IS DISTINCT FROM 'infinity'::timestamptz
     AND NEW.base_updated_at IS DISTINCT FROM OLD.updated_at THEN
    RAISE EXCEPTION 'app_state_conflict' USING ERRCODE = 'P0409',
      HINT = 'Os dados foram alterados em outro acesso; recarregue antes de gravar.';
  END IF;
  -- Não guarda o valor: um UPDATE que não envie a coluna herdaria o da gravação anterior.
  NEW.base_updated_at := NULL;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS app_state_conflito ON public.app_state;
CREATE TRIGGER app_state_conflito
  BEFORE UPDATE ON public.app_state
  FOR EACH ROW EXECUTE FUNCTION public.app_state_conflito();
