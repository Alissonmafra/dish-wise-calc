import {
  LayoutDashboard, DollarSign, Package, BookOpen, Calculator, Layers, Receipt, ClipboardList, ChefHat, TrendingUp, BarChart3, Target, PieChart, Stethoscope, ShoppingCart, Gift, CalendarClock, ArrowLeftRight, GitCompareArrows, LifeBuoy, Map, Bike,
} from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { useLocation } from 'react-router-dom';
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, useSidebar,
} from '@/components/ui/sidebar';

const items = [
  { title: 'Dashboard', url: '/', icon: LayoutDashboard },
  { title: 'Financeiro', url: '/financeiro', icon: DollarSign },
  { title: 'Insumos', url: '/insumos', icon: Package },
  { title: 'Itens do Cardápio', url: '/itens-cardapio', icon: ClipboardList },
  { title: 'Itens Manipulados', url: '/itens-manipulados', icon: ChefHat },
  { title: 'Ficha Técnica Manipulação', url: '/ficha-manipulacao', icon: BookOpen },
  { title: 'Ficha Técnica Produto', url: '/ficha-produto', icon: BookOpen },
  { title: 'Lucro Atual', url: '/lucro-atual', icon: TrendingUp },
  { title: 'Preço de Venda (PV)', url: '/precificacao', icon: Calculator },
  { title: 'PV × Preço Atual', url: '/comparativo-precos', icon: GitCompareArrows },
  { title: 'Calculadora Marketplaces', url: '/calculadora-marketplace', icon: Bike },
  { title: 'Combos', url: '/combos', icon: Layers },
  { title: 'Vendas do Dia', url: '/vendas', icon: ShoppingCart },
  { title: 'Página de Ofertas', url: '/ofertas', icon: Gift },
  { title: 'Fechamento', url: '/fechamento', icon: Receipt },
  { title: 'DRE Anual', url: '/dre', icon: BarChart3 },
  { title: 'Painel de Metas', url: '/painel-metas', icon: Target },
  { title: 'Mini-DRE Produto', url: '/mini-dre', icon: PieChart },
  { title: 'Diagnóstico', url: '/diagnostico', icon: Stethoscope },
];

// Gestão financeira do restaurante, separada dos módulos de precificação e vendas.
const financeiroItems = [
  { title: 'Contas a Pagar', url: '/contas-pagar', icon: CalendarClock },
  { title: 'Controle de Vendas', url: '/controle-vendas', icon: ArrowLeftRight },
];

const ajudaItems = [
  { title: 'Central de Ajuda', url: '/ajuda', icon: LifeBuoy, end: true },
  { title: 'Atlas do Sistema', url: '/ajuda/atlas', icon: Map },
];

const groups: { label: string; items: { title: string; url: string; icon: typeof Map; end?: boolean }[] }[] = [
  { label: 'Módulos', items },
  { label: 'Gestão Financeira', items: financeiroItems },
  { label: 'Ajuda', items: ajudaItems },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const location = useLocation();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <Calculator className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-sidebar-foreground">PrecifiQ</h2>
              <p className="text-[10px] text-sidebar-foreground/60">Gestão & Precificação</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center mx-auto">
            <Calculator className="h-4 w-4 text-primary-foreground" />
          </div>
        )}
      </SidebarHeader>
      <SidebarContent>
        {groups.map(group => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.end || item.url === '/'}
                        className="hover:bg-sidebar-accent"
                        activeClassName="bg-sidebar-accent text-primary font-medium"
                      >
                        <item.icon className="mr-2 h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
