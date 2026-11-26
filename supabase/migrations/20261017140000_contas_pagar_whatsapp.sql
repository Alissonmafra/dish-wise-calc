-- WhatsApp próprio de cada restaurante (instância na Evolution API), usado para
-- enviar os avisos de contas a pagar. Escrito só pelo serviço deploy/notifier,
-- que cria a instância e confere o dono; o app apenas lê.
CREATE TABLE IF NOT EXISTS public.contas_pagar_whatsapp (
  user_id       UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  instance_name TEXT        NOT NULL UNIQUE,
  numero        TEXT,
  conectado     BOOLEAN     NOT NULL DEFAULT FALSE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.contas_pagar_whatsapp ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_whatsapp ON public.contas_pagar_whatsapp FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

GRANT SELECT ON public.contas_pagar_whatsapp TO authenticated;

-- Histórico: de qual número a mensagem saiu.
ALTER TABLE public.contas_pagar_envios ADD COLUMN IF NOT EXISTS remetente TEXT;
