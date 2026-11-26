-- Saídas da Saipos: despesas pagas registradas no financeiro da loja (na prática, os
-- pagamentos feitos com dinheiro do caixa). Importadas a partir de saidas_desde; null =
-- não importa saídas. Separado de sincronizar_desde porque meses que já têm os gastos
-- lançados à mão (planilha) contariam a mesma despesa duas vezes.
ALTER TABLE public.saipos_integracao ADD COLUMN IF NOT EXISTS saidas_desde DATE;
GRANT SELECT (saidas_desde) ON public.saipos_integracao TO authenticated;
