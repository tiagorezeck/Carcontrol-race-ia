import React from 'react';
import { ShieldCheck, CarFront } from 'lucide-react';

export function Brand({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative flex items-center justify-center">
        <ShieldCheck className="w-10 h-10 text-primary fill-primary/10" strokeWidth={1.5} />
        <CarFront className="w-5 h-5 text-primary absolute" strokeWidth={2.5} />
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-xl font-black tracking-tighter text-foreground italic">
          CAR<span className="text-primary">CONTROL</span>
        </span>
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/80">
          Management System
        </span>
      </div>
    </div>
  );
}