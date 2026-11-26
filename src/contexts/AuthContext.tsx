import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export interface Profile {
  id: string;
  nome_restaurante: string;
  role: 'admin' | 'cliente';
  ativo: boolean;
  dono: boolean;
  criado_em: string;
  ultimo_acesso: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Admin: conta de cliente escolhida (tela /contas). Cliente: sempre null. */
  viewingAsUserId: string | null;
  conta: Conta | null;
  setViewingAs: (conta: Conta | null) => void;
  /** Conta cujos dados estão na tela; null = admin que ainda não escolheu. */
  contaId: string | null;
  recarregarPerfil: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
}

export interface Conta { id: string; nome: string }

// A conta escolhida vale para a aba: sobrevive ao recarregar, e cada aba pode ter a sua.
const chaveConta = (userId: string) => `conta-aberta:v1:${userId}`;
function lerConta(userId: string): string | null {
  try { return sessionStorage.getItem(chaveConta(userId)); } catch { return null; }
}
function guardarConta(userId: string, contaId: string | null) {
  try {
    if (contaId) sessionStorage.setItem(chaveConta(userId), contaId);
    else sessionStorage.removeItem(chaveConta(userId));
  } catch { /* sem armazenamento: escolhe de novo ao recarregar */ }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]                     = useState<User | null>(null);
  const [session, setSession]               = useState<Session | null>(null);
  const [profile, setProfile]               = useState<Profile | null>(null);
  const [loading, setLoading]               = useState(true);
  const [conta, setConta]                   = useState<Conta | null>(null);

  // Perfil já carregado (por usuário). Renovação de token e eventos ao voltar para a aba
  // disparam onAuthStateChange de novo; nesses casos não se recarrega nem se mostra
  // "Carregando...", senão a tela inteira some e é remontada.
  const profileUserRef = useRef<string | null>(null);

  useEffect(() => {
    const apply = (session: Session | null) => {
      setSession(session);
      setUser(prev => (prev?.id === session?.user?.id ? prev : session?.user ?? null));
      if (session?.user) {
        if (profileUserRef.current !== session.user.id) loadProfile(session.user.id);
      } else {
        profileUserRef.current = null;
        setProfile(null); setConta(null); setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => apply(session));

    // Chamadas ao supabase dentro do callback podem travar o cliente (lock de sessão);
    // por isso o trabalho roda fora dele.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => apply(session), 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function loadProfile(userId: string) {
    profileUserRef.current = userId;
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (profileUserRef.current !== userId) return;
    // Admin recarregando a página: volta para a conta que estava aberta nesta aba
    let aberta: Conta | null = null;
    const anterior = data?.role === 'admin' && data.ativo ? lerConta(userId) : null;
    if (anterior) {
      const { data: c } = await supabase.from('profiles').select('id, nome_restaurante').eq('id', anterior).maybeSingle();
      if (profileUserRef.current !== userId) return;
      if (c) aberta = { id: c.id, nome: c.id === userId ? 'Conta modelo' : c.nome_restaurante };
    }
    setConta(aberta);
    setProfile(data as Profile | null);
    setLoading(false);
    // Pendente não conta como acesso (é o que separa "pendente" de "suspenso")
    if (data?.ativo) {
      supabase.from('profiles').update({ ultimo_acesso: new Date().toISOString() }).eq('id', userId).then(() => {});
    }
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signOut() {
    setViewingAs(null);
    await supabase.auth.signOut();
  }

  function setViewingAs(nova: Conta | null) {
    if (user) guardarConta(user.id, nova?.id ?? null);
    setConta(nova);
  }

  const isAdmin = profile?.role === 'admin';
  const viewingAsUserId = isAdmin ? conta?.id ?? null : null;
  // Sem perfil carregado ainda não se sabe de quem são os dados: não abre nenhuma conta.
  const contaId = !profile || loading ? null : isAdmin ? viewingAsUserId : user?.id ?? null;

  return (
    <AuthContext.Provider value={{
      user, session, profile, loading,
      viewingAsUserId, conta, setViewingAs, contaId,
      recarregarPerfil: () => { if (user) loadProfile(user.id); },
      signIn, signOut,
      isAdmin,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
