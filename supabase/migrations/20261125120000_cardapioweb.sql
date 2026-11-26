-- Integração com a API do Cardápio Web: o dwc_notifier busca os pedidos e grava, por dia,
-- uma entrada "Vendas" e uma saída com as taxas dos entregadores em lancamentos
-- (origem 'cardapioweb'). A API não tem despesas nem sangrias: a taxa do entregador é a
-- única saída que existe lá.
CREATE TABLE IF NOT EXISTS public.cardapioweb_integracao (
  user_id           UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  loja              TEXT        NOT NULL DEFAULT '',
  token             TEXT        NOT NULL,
  ativo             BOOLEAN     NOT NULL DEFAULT TRUE,
  -- Primeiro dia de vendas importado
  sincronizar_desde DATE        NOT NULL,
  -- Primeiro dia das taxas de entregador; null = não importa
  saidas_desde      DATE,
  -- Troca de sistema: até este dia os pedidos do iFood já vieram do sistema antigo
  ignorar_ifood_ate DATE,
  -- Nomes (regex) com que o pagamento ao entregador aparece no Contas a Pagar/lançamento
  -- manual: no dia em que ele foi lançado lá, a taxa do Cardápio Web não é somada de novo
  entregador_nomes  TEXT        NOT NULL DEFAULT 'motoboy|entregador',
  ultima_sync       TIMESTAMPTZ,
  ultima_tentativa  TIMESTAMPTZ,
  ultimo_erro       TEXT,
  backfill_ate      DATE,
  revisao_em        DATE,
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.cardapioweb_integracao ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_cardapioweb ON public.cardapioweb_integracao FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
REVOKE ALL ON public.cardapioweb_integracao FROM anon, authenticated;
GRANT SELECT (user_id, ativo, sincronizar_desde, saidas_desde, ultima_sync, ultima_tentativa, ultimo_erro)
  ON public.cardapioweb_integracao TO authenticated;

-- Pedidos já consultados (sem dado de cliente): o detalhe só é pedido de novo à API quando o
-- pedido muda. Só o dwc_notifier lê e escreve.
CREATE TABLE IF NOT EXISTS public.cardapioweb_pedidos (
  user_id       UUID          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pedido_id     BIGINT        NOT NULL,
  dia           DATE          NOT NULL,
  status        TEXT          NOT NULL,
  canal         TEXT          NOT NULL DEFAULT '',
  valor         NUMERIC(12,2) NOT NULL DEFAULT 0,
  taxa_entrega  NUMERIC(12,2) NOT NULL DEFAULT 0,
  pagamentos    JSONB         NOT NULL DEFAULT '{}',
  atualizado_em TEXT          NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, pedido_id)
);
CREATE INDEX IF NOT EXISTS cardapioweb_pedidos_dia ON public.cardapioweb_pedidos (user_id, dia);
ALTER TABLE public.cardapioweb_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardapioweb_pedidos FROM anon, authenticated;
