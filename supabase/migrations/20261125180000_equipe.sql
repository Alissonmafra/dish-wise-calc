-- Equipe da Mafra Ads: funcionários são admins (entram em qualquer conta de cliente). Só o
-- dono cadastra, desativa e exclui funcionários, pelo servidor (notifier/equipe.mjs).

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dono BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE public.profiles SET dono = TRUE WHERE id = 'b17d02a2-3b6c-43bf-9805-1c1a02829c6e' AND role = 'admin';

-- Admin desativado perde o acesso aos dados na hora (antes só a tela bloqueava).
CREATE OR REPLACE FUNCTION public.is_admin(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid AND role = 'admin' AND ativo)
$$;

-- Pela API do app ninguém muda papel nem dono, e ninguém ativa/desativa um admin: um
-- funcionário não promove, não derruba colega e não derruba o dono.
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- auth.uid() nulo = SQL direto / service_role: liberado.
  IF auth.uid() IS NOT NULL THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.dono IS DISTINCT FROM OLD.dono THEN
      RAISE EXCEPTION 'O papel da conta não pode ser alterado por aqui';
    END IF;
    IF NEW.ativo IS DISTINCT FROM OLD.ativo AND (OLD.role = 'admin' OR NOT public.is_admin(auth.uid())) THEN
      RAISE EXCEPTION 'Apenas o administrador pode alterar papel ou status da conta';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Admin lê e edita perfis; criar e apagar só pelo cadastro/servidor.
DROP POLICY IF EXISTS admin_all_profiles ON public.profiles;
CREATE POLICY admin_select_profiles ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));
CREATE POLICY admin_update_profiles ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
