-- Integração com a API de Dados da Saipos (sistema de PDV do restaurante): o dwc_notifier
-- busca as vendas de cada dia e grava uma entrada "Vendas" por dia em lancamentos.

-- Origem do lançamento: 'manual' (digitado na tela ou importado de planilha) ou 'saipos'.
-- chave_externa identifica o registro de origem para a sincronização atualizar no lugar
-- em vez de duplicar (ex.: 'saipos:vendas:2026-11-03').
ALTER TABLE public.lancamentos ADD COLUMN IF NOT EXISTS origem TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE public.lancamentos ADD COLUMN IF NOT EXISTS chave_externa TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS lancamentos_user_chave_externa
  ON public.lancamentos (user_id, chave_externa) WHERE chave_externa IS NOT NULL;

-- Um token por conta. O token nunca é lido pelo app: authenticated só enxerga as colunas
-- de status (grant por coluna); quem lê o token é o dwc_notifier (supabase_admin).
CREATE TABLE IF NOT EXISTS public.saipos_integracao (
  user_id             UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  token               TEXT        NOT NULL,
  ativo               BOOLEAN     NOT NULL DEFAULT TRUE,
  -- Primeiro dia (shift_date) importado; dias anteriores ficam com os lançamentos manuais
  sincronizar_desde   DATE        NOT NULL,
  ultima_sync         TIMESTAMPTZ,
  ultima_tentativa    TIMESTAMPTZ,
  ultimo_erro         TEXT,
  -- Até onde a carga inicial (sincronizar_desde → hoje) já chegou
  backfill_ate        DATE,
  -- Dia da última revisão diária (reimporta os últimos 8 dias: atrasos D+1 e cancelamentos)
  revisao_em          DATE,
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.saipos_integracao ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_saipos ON public.saipos_integracao FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

REVOKE ALL ON public.saipos_integracao FROM anon, authenticated;
GRANT SELECT (user_id, ativo, sincronizar_desde, ultima_sync, ultima_tentativa, ultimo_erro)
  ON public.saipos_integracao TO authenticated;
