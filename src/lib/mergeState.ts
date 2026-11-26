/**
 * Junção em 3 vias do estado do app quando outra pessoa alterou a conta enquanto esta aba
 * também tinha alterações: `base` é a última versão que esta aba sabe estar no servidor,
 * `local` é a da aba e `remote` a que está no servidor agora.
 *
 * Por chave de primeiro nível: fica o lado que mudou. Se os dois mudaram uma lista de
 * registros com id (ou produtoId), junta registro a registro; sem como juntar, fica a aba.
 */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Registro = Record<string, unknown>;
const chave = (x: unknown): string | null => {
  if (!x || typeof x !== 'object') return null;
  const r = x as Registro;
  const k = r.id ?? r.produtoId;
  return typeof k === 'string' && k ? k : null;
};

function mergeListas(base: unknown[], local: unknown[], remote: unknown[]): unknown[] {
  if (![base, local, remote].every(lista => lista.every(x => chave(x) !== null))) return local;
  const b = new Map(base.map(x => [chave(x)!, x]));
  const l = new Map(local.map(x => [chave(x)!, x]));
  const out: unknown[] = [];
  for (const r of remote) {
    const k = chave(r)!;
    if (l.has(k)) out.push(b.has(k) && same(l.get(k), b.get(k)) ? r : l.get(k));
    else if (!b.has(k) || !same(r, b.get(k))) out.push(r); // novo no servidor, ou apagado aqui mas alterado lá
  }
  const remotas = new Set(remote.map(x => chave(x)!));
  for (const x of local) {
    const k = chave(x)!;
    if (remotas.has(k)) continue;
    if (!b.has(k) || !same(x, b.get(k))) out.push(x); // novo aqui, ou apagado lá mas alterado aqui
  }
  return out;
}

export function mergeState<T extends object>(base: T, local: T, remote: T): T {
  const out: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)]);
  for (const k of keys) {
    const b = (base as Registro)[k], l = (local as Registro)[k], r = (remote as Registro)[k];
    if (same(l, b)) out[k] = r;
    else if (same(r, b)) out[k] = l;
    else if (Array.isArray(b) && Array.isArray(l) && Array.isArray(r)) out[k] = mergeListas(b, l, r);
    else out[k] = l;
  }
  return out as T;
}
