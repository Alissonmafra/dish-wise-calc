import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';

/** Quantidade editável numa linha de ficha técnica. Guarda o texto digitado para não apagar "0," no meio da digitação. */
export default function QuantidadeInput({ value, onChange }: { value: number; onChange: (quantidade: number) => void }) {
  const [texto, setTexto] = useState(String(value));

  useEffect(() => {
    if ((parseFloat(texto) || 0) !== value) setTexto(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Input
      type="number"
      min="0"
      step="any"
      aria-label="Quantidade"
      className="w-24 ml-auto text-right"
      value={texto}
      onChange={e => {
        setTexto(e.target.value);
        onChange(parseFloat(e.target.value) || 0);
      }}
    />
  );
}
