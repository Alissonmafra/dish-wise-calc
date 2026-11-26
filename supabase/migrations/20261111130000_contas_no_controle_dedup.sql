-- Correção de 20261111120000: a conta só "consome" uma saída duplicada da Saipos quando é
-- criada ou quando muda de valor/vencimento. Antes, qualquer gravação (ex.: marcar como paga)
-- apagava mais uma saída da Saipos de mesmo valor. A sincronização (saipos.mjs) refaz o
-- pareamento um para um e devolve o que tiver sido apagado a mais.
-- Valor igual com tolerância de R$ 0,10 (ex.: 127,73 no Contas a Pagar × 127,75 na Saipos).

DROP FUNCTION IF EXISTS public.conta_para_controle(public.contas_pagar);

CREATE OR REPLACE FUNCTION public.conta_para_controle(c public.contas_pagar, deduplicar BOOLEAN)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  desde DATE;
  dup UUID;
BEGIN
  SELECT contas_no_controle_desde INTO desde FROM profiles WHERE id = c.user_id;
  IF desde IS NULL OR c.vencimento < desde THEN
    DELETE FROM lancamentos WHERE user_id = c.user_id AND chave_externa = 'conta:' || c.id;
    RETURN;
  END IF;

  INSERT INTO lancamentos (user_id, tipo, data, categoria, descricao, valor, observacao, origem, chave_externa)
  VALUES (
    c.user_id, 'saida', c.vencimento, c.categoria,
    c.fornecedor || CASE WHEN btrim(c.descricao) <> '' THEN ' — ' || btrim(c.descricao) ELSE '' END,
    c.valor,
    concat_ws(' · ', 'Contas a Pagar',
      CASE WHEN c.pago_em IS NOT NULL THEN 'pago em ' || to_char(c.pago_em, 'DD/MM') ELSE 'em aberto' END,
      NULLIF(c.forma_pagamento, '')),
    'contas_pagar', 'conta:' || c.id)
  ON CONFLICT (user_id, chave_externa) WHERE chave_externa IS NOT NULL
  DO UPDATE SET data = excluded.data, categoria = excluded.categoria, descricao = excluded.descricao,
                valor = excluded.valor, observacao = excluded.observacao;

  IF NOT deduplicar THEN RETURN; END IF;
  -- A saída da Saipos do mesmo pagamento (a mais próxima na data), se ainda estiver lá
  SELECT id INTO dup FROM lancamentos
   WHERE user_id = c.user_id AND origem = 'saipos' AND tipo = 'saida'
     AND abs(valor - c.valor) <= 0.10 AND abs(data - c.vencimento) <= 4
   ORDER BY abs(data - c.vencimento), abs(valor - c.valor), data
   LIMIT 1;
  IF dup IS NOT NULL THEN
    DELETE FROM lancamentos WHERE id = dup;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.contas_pagar_controle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM lancamentos WHERE user_id = OLD.user_id AND chave_externa = 'conta:' || OLD.id;
    RETURN OLD;
  END IF;
  PERFORM conta_para_controle(NEW,
    TG_OP = 'INSERT' OR NEW.valor IS DISTINCT FROM OLD.valor OR NEW.vencimento IS DISTINCT FROM OLD.vencimento);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.conta_para_controle(public.contas_pagar, BOOLEAN) FROM PUBLIC, anon, authenticated;
