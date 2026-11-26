-- Contas a pagar (boletos de fornecedores) + aviso de vencimento por WhatsApp.
-- Ficam em tabelas próprias (fora do app_state) porque o serviço de avisos
-- (deploy/notifier) precisa consultá-las no servidor.

CREATE TABLE IF NOT EXISTS public.contas_pagar (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID          NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  fornecedor      TEXT          NOT NULL,
  descricao       TEXT          NOT NULL DEFAULT '',
  categoria       TEXT          NOT NULL DEFAULT 'Insumos',
  valor           NUMERIC(12,2) NOT NULL CHECK (valor >= 0),
  vencimento      DATE          NOT NULL,
  pago_em         DATE,
  forma_pagamento TEXT          NOT NULL DEFAULT 'Boleto',
  codigo_barras   TEXT          NOT NULL DEFAULT '',
  observacao      TEXT          NOT NULL DEFAULT '',
  criado_em       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS contas_pagar_user_venc ON public.contas_pagar (user_id, vencimento);

-- Uma configuração de aviso por conta de restaurante.
CREATE TABLE IF NOT EXISTS public.contas_pagar_alerta_config (
  user_id         UUID        PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  telefone        TEXT        NOT NULL DEFAULT '',
  ativo           BOOLEAN     NOT NULL DEFAULT FALSE,
  dias_antes      INT         NOT NULL DEFAULT 3 CHECK (dias_antes BETWEEN 1 AND 30),
  avisar_no_dia   BOOLEAN     NOT NULL DEFAULT TRUE,
  avisar_vencidas BOOLEAN     NOT NULL DEFAULT TRUE,
  atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Controle do que já foi avisado (cada conta recebe no máximo um aviso de cada tipo).
CREATE TABLE IF NOT EXISTS public.contas_pagar_avisos (
  conta_id   UUID        NOT NULL REFERENCES public.contas_pagar(id) ON DELETE CASCADE,
  tipo       TEXT        NOT NULL CHECK (tipo IN ('antecedencia', 'dia', 'vencida')),
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conta_id, tipo)
);

-- Histórico de mensagens enviadas (mostrado na tela).
CREATE TABLE IF NOT EXISTS public.contas_pagar_envios (
  id        BIGSERIAL   PRIMARY KEY,
  user_id   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  telefone  TEXT        NOT NULL,
  mensagem  TEXT        NOT NULL,
  ok        BOOLEAN     NOT NULL,
  erro      TEXT,
  teste     BOOLEAN     NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS contas_pagar_envios_user ON public.contas_pagar_envios (user_id, criado_em DESC);

ALTER TABLE public.contas_pagar               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar_alerta_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar_avisos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar_envios        ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_contas ON public.contas_pagar FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY admin_contas ON public.contas_pagar FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY own_alerta_config ON public.contas_pagar_alerta_config FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY admin_alerta_config ON public.contas_pagar_alerta_config FOR ALL TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- Avisos e envios são escritos só pelo serviço; o app apenas lê.
CREATE POLICY own_avisos ON public.contas_pagar_avisos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = conta_id AND (c.user_id = auth.uid() OR public.is_admin(auth.uid()))));
CREATE POLICY own_envios ON public.contas_pagar_envios FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contas_pagar, public.contas_pagar_alerta_config TO authenticated;
GRANT SELECT ON public.contas_pagar_avisos, public.contas_pagar_envios TO authenticated;

-- Se a data de vencimento muda ou a conta volta a ficar em aberto, os avisos
-- daquela conta são liberados de novo.
CREATE OR REPLACE FUNCTION public.contas_pagar_reset_avisos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.vencimento IS DISTINCT FROM OLD.vencimento
     OR (OLD.pago_em IS NOT NULL AND NEW.pago_em IS NULL) THEN
    DELETE FROM public.contas_pagar_avisos WHERE conta_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contas_pagar_reset_avisos ON public.contas_pagar;
CREATE TRIGGER contas_pagar_reset_avisos
  AFTER UPDATE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.contas_pagar_reset_avisos();
