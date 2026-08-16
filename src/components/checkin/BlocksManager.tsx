"use client";

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Clock, Trash2, ShieldAlert, History } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import type { OrdemServico, OSBlock, CategoriaBloqueio } from '@/types/mecanicaflow';
import { format, parseISO, differenceInHours } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

interface Props {
  os: OrdemServico;
}

const CATEGORIAS: { val: CategoriaBloqueio; label: string; icon: string }[] = [
  { val: 'terceiro', label: 'Dependência de Terceiro', icon: '🏢' },
  { val: 'falta_peca', label: 'Falta de Peça', icon: '📦' },
  { val: 'erro_diagnostico', label: 'Erro de Diagnóstico', icon: '🔍' },
  { val: 'aprovacao_pendente', label: 'Aguardando Aprovação', icon: '⏳' },
  { val: 'problema_tecnico', label: 'Dificuldade Técnica', icon: '⚙️' },
  { val: 'outro', label: 'Outro Motivo', icon: '📝' },
];

export function BlocksManager({ os }: Props) {
  const { setData } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [newBlock, setNewBlock] = useState({ categoria: 'terceiro' as CategoriaBloqueio, descricao: '' });

  const bloqueios = os.bloqueios || [];
  const ativos = bloqueios.filter(b => !b.resolvido);
  const resolvidos = bloqueios.filter(b => b.resolvido);

  const handleAdd = () => {
    if (!newBlock.descricao.trim()) return;

    const block: OSBlock = {
      id: crypto.randomUUID(),
      categoria: newBlock.categoria,
      descricao: newBlock.descricao,
      dataInicio: new Date().toISOString(),
      resolvido: false,
    };

    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => 
        o.id === os.id ? { ...o, bloqueios: [...(o.bloqueios || []), block] } : o
      )
    }));

    setNewBlock({ categoria: 'terceiro', descricao: '' });
    setShowAdd(false);
    toast.error("Impedimento registrado na OS.");
  };

  const resolverBloqueio = (id: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => 
        o.id === os.id ? { 
          ...o, 
          bloqueios: (o.bloqueios || []).map(b => 
            b.id === id ? { ...b, resolvido: true, dataResolucao: new Date().toISOString() } : b
          )
        } : o
      )
    }));
    toast.success("Bloqueio removido. Fluxo liberado!");
  };

  const removerRegistro = (id: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(o => 
        o.id === os.id ? { ...o, bloqueios: (o.bloqueios || []).filter(b => b.id !== id) } : o
      )
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-status-danger/10 rounded-xl">
            <ShieldAlert className="w-5 h-5 text-status-danger" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground uppercase tracking-tight">Impedimentos e Atrasos</h2>
            <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">Registre por que este serviço parou ou atrasou</p>
          </div>
        </div>
        {!showAdd && (
          <button 
            onClick={() => setShowAdd(true)}
            className="touch-button flex items-center gap-2 px-4 py-2 bg-status-danger text-white rounded-xl font-bold text-xs shadow-lg shadow-status-danger/20"
          >
            <Plus className="w-4 h-4" /> Registrar Problema
          </button>
        )}
      </div>

      {showAdd && (
        <div className="bg-card border-2 border-status-danger/20 rounded-[2rem] p-6 shadow-xl animate-in zoom-in-95 duration-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Categoria do Problema</label>
              <select 
                value={newBlock.categoria}
                onChange={e => setNewBlock({...newBlock, categoria: e.target.value as 'mecanica' | 'funilaria' | 'eletrica' | 'financeiro' | 'cliente' | 'outro'})}
                className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm font-bold outline-none"
              >
                {CATEGORIAS.map(c => <option key={c.val} value={c.val}>{c.icon} {c.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Descrição / Justificativa</label>
              <input 
                value={newBlock.descricao}
                onChange={e => setNewBlock({...newBlock, descricao: e.target.value})}
                placeholder="Ex: Retífica atrasou entrega do cabeçote"
                className="w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm focus:ring-2 ring-status-danger/20 outline-none"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowAdd(false)} className="flex-1 py-3 bg-secondary text-muted-foreground rounded-xl text-xs font-bold uppercase">Cancelar</button>
            <button onClick={handleAdd} className="flex-[2] py-3 bg-status-danger text-white rounded-xl text-xs font-black uppercase shadow-lg shadow-status-danger/20">Registrar Bloqueio</button>
          </div>
        </div>
      )}

      {ativos.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] font-black text-status-danger uppercase tracking-widest ml-1">⚠️ Bloqueios Ativos (Carro Parado)</p>
          {ativos.map(b => (
            <div key={b.id} className="bg-status-danger/5 border-2 border-status-danger/10 rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="text-2xl">{CATEGORIAS.find(c => c.val === b.categoria)?.icon}</div>
                <div>
                  <p className="text-sm font-black text-foreground">{b.descricao}</p>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase">Iniciado em: {format(parseISO(b.dataInicio), "dd/MM 'às' HH:mm")}</p>
                </div>
              </div>
              <button 
                onClick={() => resolverBloqueio(b.id)}
                className="px-4 py-2 bg-status-success text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-status-success/20 hover:scale-105 transition-all"
              >
                Resolvido
              </button>
            </div>
          ))}
        </div>
      )}

      {resolvidos.length > 0 && (
        <div className="space-y-3 opacity-60">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1 flex items-center gap-2">
            <History className="w-3 h-3" /> Histórico de Problemas Resolvidos
          </p>
          <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
            {resolvidos.map(b => {
              const horasParado = b.dataResolucao ? differenceInHours(parseISO(b.dataResolucao), parseISO(b.dataInicio)) : 0;
              return (
                <div key={b.id} className="p-4 flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-status-success" />
                    <div>
                      <p className="text-xs font-bold text-foreground">{b.descricao}</p>
                      <p className="text-[9px] text-muted-foreground uppercase">Tempo de parada: <strong>{horasParado} horas</strong></p>
                    </div>
                  </div>
                  <button onClick={() => removerRegistro(b.id)} className="p-2 text-muted-foreground hover:text-status-danger opacity-0 group-hover:opacity-100 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}