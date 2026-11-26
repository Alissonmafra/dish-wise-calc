/** Utilitários de Gestão Financeira (Contas a Pagar e Controle de Vendas). */

// Mesmas categorias de saída da planilha "Controle de Vendas" usada pelos clientes.
export const CATEGORIAS_SAIDA = [
  'Custo Fixo', 'Custo Variável', 'Insumos', 'Descartáveis', 'Verduras/Frutas',
  'Produtos de Limpeza', 'Bomboniere', 'Empório', 'Almoço', 'Despesa Extra',
];
export const CATEGORIAS_ENTRADA = ['Vendas', 'Outras entradas'];

export const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export const hojeISO = () => new Date().toLocaleDateString('en-CA');
export const fmtData = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
export const diasAte = (iso: string) =>
  Math.round((Date.parse(iso + 'T12:00:00') - Date.parse(hojeISO() + 'T12:00:00')) / 86400000);

/** Soma meses mantendo o dia (31/01 + 1 mês = 28 ou 29/02). */
export function somarMeses(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const alvo = new Date(y, m - 1 + n, 1);
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d, ultimo));
  return alvo.toLocaleDateString('en-CA');
}

/** "2026-10" -> "Outubro/2026" */
export const nomeDoMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]}/${a}`;
};

/** "2026-02" -> "2026-02-28" */
export const ultimoDiaDoMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return `${mes}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`;
};
