import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hojeISO, nomeDoMes, somarMeses } from '@/lib/financeiro';

/** Seletor de mês "‹ Outubro/2026 ›"; clicar no nome volta para o mês atual. Valor no formato "YYYY-MM". */
export default function MonthNavigator({ value, onChange }: { value: string; onChange: (mes: string) => void }) {
  return (
    <div className="flex items-center rounded-md border bg-background">
      <Button variant="ghost" size="icon" className="h-9 w-9" title="Mês anterior"
        onClick={() => onChange(somarMeses(`${value}-01`, -1).slice(0, 7))}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <button type="button" className="px-2 text-sm font-medium whitespace-nowrap min-w-[130px] text-center"
        title="Voltar para o mês atual" onClick={() => onChange(hojeISO().slice(0, 7))}>
        {nomeDoMes(value)}
      </button>
      <Button variant="ghost" size="icon" className="h-9 w-9" title="Próximo mês"
        onClick={() => onChange(somarMeses(`${value}-01`, 1).slice(0, 7))}>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
