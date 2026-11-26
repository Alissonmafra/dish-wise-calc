import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ArrowLeft, ZoomIn } from 'lucide-react';
import { ARQ, type Foto } from '@/ajuda/util';

export function Figura({ foto, alt }: { foto: Foto; alt: string }) {
  const [zoom, setZoom] = useState(false);
  const imagem = (
    <span className="relative block">
      <img src={ARQ + foto.src} width={foto.w} height={foto.h} alt={alt} loading="lazy" className="block w-full h-auto" />
      {foto.marks.map((m, i) => (
        <span key={i} className="absolute rounded border-2 border-red-600" style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}>
          <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">{i + 1}</span>
        </span>
      ))}
    </span>
  );
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} title="Ampliar imagem" className="group relative block w-full max-w-3xl rounded-lg border overflow-hidden text-left bg-card">
        {imagem}
        <span className="absolute bottom-2 right-2 rounded bg-foreground/70 text-background p-1 opacity-0 group-hover:opacity-100"><ZoomIn className="h-4 w-4" /></span>
      </button>
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-[96vw] max-h-[94vh] overflow-auto p-3" aria-describedby={undefined}>
          <DialogTitle className="text-sm pr-8">{alt}</DialogTitle>
          {imagem}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Voltar({ para = '/ajuda', texto = 'Central de Ajuda' }: { para?: string; texto?: string }) {
  return <Link to={para} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> {texto}</Link>;
}
