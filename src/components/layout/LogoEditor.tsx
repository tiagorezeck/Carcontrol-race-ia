"use client";

import { useState, useRef, useEffect } from 'react';
import { ZoomIn, ZoomOut, Move, Check, X, RotateCw } from 'lucide-react';

interface LogoEditorProps {
  imageSrc: string;
  onSave: (newSrc: string) => void;
  onCancel: () => void;
}

export function LogoEditor({ imageSrc, onSave, onCancel }: LogoEditorProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleApply = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !imageRef.current) return;

    // Definimos um tamanho padrão para a logo processada (ex: 400x400)
    canvas.width = 400;
    canvas.height = 400;

    ctx.fillStyle = 'white'; // Fundo branco para logos transparentes se preferir, ou manter transparente
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const img = imageRef.current;
    const scale = zoom;
    
    // Calculamos a posição no canvas baseada no offset e zoom
    // O centro do canvas é 200,200
    const drawWidth = img.naturalWidth * (canvas.width / img.naturalWidth) * scale;
    const drawHeight = img.naturalHeight * (canvas.width / img.naturalWidth) * scale;
    
    const x = (canvas.width - drawWidth) / 2 + (offset.x * (canvas.width / (containerRef.current?.offsetWidth || 400)));
    const y = (canvas.height - drawHeight) / 2 + (offset.y * (canvas.height / (containerRef.current?.offsetHeight || 400)));

    ctx.drawImage(img, x, y, drawWidth, drawHeight);
    
    onSave(canvas.toDataURL('image/png'));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/90 backdrop-blur-md p-4">
      <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between bg-secondary/30">
          <h3 className="text-sm font-black text-foreground flex items-center gap-2">
            <Move className="w-4 h-4 text-primary" /> Ajustar Logomarca
          </h3>
          <button onClick={onCancel} className="p-1 hover:bg-secondary rounded-lg transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Preview Area */}
          <div 
            ref={containerRef}
            className="relative w-full aspect-square bg-secondary/50 rounded-xl border-2 border-dashed border-border overflow-hidden cursor-move touch-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <img
              ref={imageRef}
              src={imageSrc}
              alt="Ajuste"
              className="absolute pointer-events-none select-none max-w-none"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                left: '50%',
                top: '50%',
                marginLeft: '-50%',
                marginTop: '-50%',
                width: '100%',
                height: 'auto',
                objectFit: 'contain'
              }}
            />
            <div className="absolute inset-0 pointer-events-none border-2 border-primary/20 rounded-xl" />
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <ZoomOut className="w-4 h-4 text-muted-foreground" />
              <input 
                type="range" 
                min="0.5" 
                max="4" 
                step="0.1" 
                value={zoom} 
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="flex-1 h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <ZoomIn className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-[10px] text-center text-muted-foreground font-bold uppercase">Arraste a imagem para posicionar</p>
          </div>

          <div className="flex gap-3 pt-2">
            <button 
              onClick={onCancel}
              className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-bold text-sm hover:bg-secondary/80 transition-all"
            >
              Cancelar
            </button>
            <button 
              onClick={handleApply}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:opacity-90 shadow-lg shadow-primary/20 transition-all"
            >
              <Check className="w-4 h-4" /> Aplicar Ajuste
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}