-- Controle de Vendas: lançamentos de entradas (vendas) e saídas (gastos) do mês,
-- no formato da planilha "Controle de Vendas" usada pelos clientes. É diferente de
-- contas_pagar (boletos com vencimento e aviso por WhatsApp).
CREATE TABLE IF NOT EXISTS public.lancamentos (
  id         UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID          NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo       TEXT          NOT NULL CHECK (tipo IN ('entrada', 'saida')),
  data       DATE          NOT NULL,
  categoria  TEXT          NOT NULL,
  descricao  TEXT          NOT NULL DEFAULT '',
  valor      NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  observacao TEXT          NOT NULL DEFAULT '',
  criado_em  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lancamentos_user_data ON public.lancamentos (user_id, data);

ALTER TABLE public.lancamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_lancamentos ON public.lancamentos FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY admin_lancamentos ON public.lancamentos FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lancamentos TO authenticated;
