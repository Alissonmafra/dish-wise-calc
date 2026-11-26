import { ArrowUpDown, ArrowDownAZ, ArrowUpZA } from 'lucide-react';
import { compareNames } from '@/lib/alphabetical';

/** Ordem só de exibição das linhas de uma tabela: a sequência salva não muda. */
export type OrdemNome = 'lancamento' | 'az' | 'za';

const proxima: Record<OrdemNome, OrdemNome> = { lancamento: 'az', az: 'za', za: 'lancamento' };
const dica: Record<OrdemNome, string> = {
  lancamento: 'Ordenar de A a Z',
  az: 'Ordenar de Z a A',
  za: 'Voltar à ordem de lançamento',
};

/** Cópia ordenada pelo nome; linhas sem nome (ainda sem produto) ficam sempre no fim. */
export function ordenarPorNome<T>(itens: readonly T[], ordem: OrdemNome, nome: (item: T) => string): T[] {
  if (ordem === 'lancamento') return [...itens];
  return [...itens].sort((a, b) => {
    const na = nome(a);
    const nb = nome(b);
    if (!na || !nb) return Number(!na) - Number(!nb);
    const cmp = compareNames(na, nb);
    return ordem === 'az' ? cmp : -cmp;
  });
}

/** Título de coluna clicável: lançamento → A-Z → Z-A → lançamento. */
export function OrdemPorNomeBotao({
  label,
  ordem,
  onChange,
}: {
  label: string;
  ordem: OrdemNome;
  onChange: (ordem: OrdemNome) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(proxima[ordem])}
      className="inline-flex items-center gap-1 hover:text-foreground"
      title={dica[ordem]}
    >
      {label}
      {ordem === 'az' ? (
        <ArrowDownAZ className="h-4 w-4 text-primary" />
      ) : ordem === 'za' ? (
        <ArrowUpZA className="h-4 w-4 text-primary" />
      ) : (
        <ArrowUpDown className="h-4 w-4" />
      )}
    </button>
  );
}
