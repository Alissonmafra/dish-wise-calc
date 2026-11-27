import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import AjudaBotao from '@/components/AjudaBotao';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ArrowLeftRight, Bike, Calculator, LogOut, ShieldCheck, Store, Users } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, signOut, isAdmin, contaId, conta, setViewingAs } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  const admin = isAdmin && profile?.ativo;
  const atalho = (rota: string, rotulo: string, Icone: typeof Users) => (
    <Button
      variant={pathname === rota ? 'secondary' : 'ghost'}
      size="sm"
      className="h-7 text-xs gap-1 px-2 sm:px-3"
      title={rotulo}
      onClick={() => navigate(rota)}
    >
      <Icone className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">{rotulo}</span>
    </Button>
  );

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        {contaId && <AppSidebar />}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-12 flex items-center border-b bg-card px-4 shrink-0 gap-1 sm:gap-2">
            {contaId ? <SidebarTrigger className="mr-2" /> : (
              <span className="h-7 w-7 rounded-md bg-primary flex items-center justify-center mr-1 shrink-0">
                <Calculator className="h-4 w-4 text-primary-foreground" />
              </span>
            )}
            <span className="text-sm font-medium text-muted-foreground flex-1 truncate">
              {profile?.nome_restaurante || 'Sistema de Precificação'}
            </span>
            <AjudaBotao admin={isAdmin} />
            {admin && !contaId && pathname === '/calculadora-marketplace' && atalho('/calculadora-marketplace', 'Calculadora', Bike)}
            {admin && atalho('/contas', 'Contas', Store)}
            {admin && profile.dono && atalho('/equipe', 'Equipe', Users)}
            {admin && atalho('/admin', 'Admin', ShieldCheck)}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1 px-2 sm:px-3 text-muted-foreground"
              title="Sair"
              onClick={handleSignOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </header>

          {/* Admin dentro da conta de um cliente */}
          {conta && contaId && isAdmin && (
            <div data-conta-aberta className="flex items-center gap-3 bg-yellow-50 border-b border-yellow-200 px-4 py-1.5 text-xs text-yellow-800">
              <Store className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 min-w-0">
                Conta aberta: <strong>{conta.nome || 'sem nome'}</strong>
                <span className="hidden sm:inline">. Tudo o que você mudar fica salvo nesta conta.</span>
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-xs py-0 shrink-0"
                onClick={() => { setViewingAs(null); navigate('/contas'); }}
              >
                <ArrowLeftRight className="h-3 w-3 mr-1" />
                Trocar de conta
              </Button>
            </div>
          )}

          <main className="flex-1 overflow-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
