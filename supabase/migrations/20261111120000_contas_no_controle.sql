-- Contas a Pagar → saídas do Controle de Vendas, na hora em que a conta é lançada,
-- editada ou excluída. Ligado por conta (profiles.contas_no_controle_desde: só contas com
-- vencimento a partir dessa data; null = desligado). A saída fica com origem
-- 'contas_pagar' e chave 'conta:<id>', na data do vencimento.
--
-- Sem duplicar com a Saipos: o mesmo pagamento de caixa costuma ser lançado nos dois.
-- Uma conta "cobre" UMA saída da Saipos de mesmo valor (±R$ 0,10, digitação) com até 4 dias
-- de diferença: aqui
-- essa saída é apagada quando a conta é lançada, e a sincronização (saipos.mjs) não a
-- importa de novo enquanto a conta existir.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS contas_no_controle_desde DATE;

CREATE OR REPLACE FUNCTION public.conta_para_controle(c public.contas_pagar)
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
  PERFORM conta_para_controle(NEW);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contas_pagar_controle ON public.contas_pagar;
CREATE TRIGGER contas_pagar_controle
  AFTER INSERT OR UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.contas_pagar_controle();

REVOKE ALL ON FUNCTION public.conta_para_controle(public.contas_pagar) FROM PUBLIC, anon, authenticated;
