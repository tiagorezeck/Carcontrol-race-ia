"use client";

import { useApp } from '@/contexts/AppContext';
import { Search, Phone, Car, Tag, User, Edit2, Trash2, CheckCircle2, History, XCircle } from 'lucide-react';
import type { Lead, StatusLead, Cliente } from '@/types/mecanicaflow';
import { useMemo, useState, type ComponentType } from 'react';
import { toast } from 'sonner';

interface Props {
  busca: string;
  onEdit: (lead: Lead) => void;
}

const STATUS_CONFIG: Record<StatusLead, { label: string; color: string; icon: ComponentType<{ className?: string }> }> = {
  novo: { label: 'Novo', color: 'bg-primary/10 text-primary', icon: Tag },
  cliente: { label: 'Cliente', color: 'bg-status-success/10 text-status-success', icon: CheckCircle2 },
  recorrente: { label: 'Recorrente', color: 'bg-status-info/10 text-status-info', icon: History },
  excluido: { label: 'Excluído', color: 'bg-muted text-muted-foreground', icon: XCircle },
};

export function LeadsListTab({ busca, onEdit }: Props) {
  const { data, setData } = useApp();
  const [filtroStatus, setFiltroStatus] = useState<StatusLead | 'todos'>('todos');

  const todosContatos = useMemo(() => {
    const leadsAtuais = [...data.leads];
    
    const clientesNaoLeads = data.clientes.filter(c => 
      !leadsAtuais.some(l => l.clienteId === c.id)
    ).map(c => ({
      id: `cli-${c.id}`,
      nome: c.nome,
      telefone: c.telefone,
      email: c.email || '',
      origem: 'Cadastro Direto',
      veiculoInteresse: data.carros.find(car => car.clienteId === c.id)?.modelo || 'Frota do Cliente',
      statusLead: 'cliente' as StatusLead,
      clienteId: c.id,
      dataCriacao: c.criadoEm,
      ultimaInteracao: c.criadoEm,
      noFunil: false,
      statusId: ''
    }));

    return [...leadsAtuais, ...clientesNaoLeads];
  }, [data.leads, data.clientes, data.carros]);

  const leadsFiltrados = useMemo(() => {
    return todosContatos.filter(l => {
      const matchesSearch = l.nome.toLowerCase().includes(busca.toLowerCase()) || 
                           l.telefone.includes(busca) || 
                           l.veiculoInteresse?.toLowerCase().includes(busca.toLowerCase());
      const matchesStatus = filtroStatus === 'todos' || (l.statusLead || 'novo') === filtroStatus;
      return matchesSearch && matchesStatus;
    }).sort((a, b) => new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime());
  }, [todosContatos, busca, filtroStatus]);

  const handleExcluirDefinitivo = (id: string) => {
    if (id.startsWith('cli-')) {
      toast.error("Para excluir um cliente real, use a tela de Cadastros.");
      return;
    }
    if (confirm("Deseja apagar definitivamente este lead da base?")) {
      setData(prev => ({ ...prev, leads: prev.leads.filter(l => l.id !== id) }));
      toast.success("Lead removido com sucesso.");
    }
  };

  const mudarStatus = (id: string, status: StatusLead) => {
    if (id.startsWith('cli-')) {
      toast.info("Status de Cliente Cadastrado é automático.");
      return;
    }
    setData(prev => ({
      ...prev,
      leads: prev.leads.map(l => l.id === id ? { ...l, statusLead: status } : l)
    }));
    toast.success(`Status alterado para ${status.toUpperCase()}`);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300 flex flex-col h-full">
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin shrink-0">
        <button 
          onClick={() => setFiltroStatus('todos')}
          className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${filtroStatus === 'todos' ? 'bg-foreground text-background border-foreground shadow-lg' : 'bg-card text-muted-foreground border-border hover:border-primary'}`}
        >
          Ver Todos ({todosContatos.length})
        </button>
        {(['novo', 'cliente', 'recorrente', 'excluido'] as StatusLead[]).map(s => {
          const cfg = STATUS_CONFIG[s];
          const isActive = filtroStatus === s;
          const count = todosContatos.filter(l => (l.statusLead || 'novo') === s).length;
          
          return (
            <button 
              key={s}
              onClick={() => setFiltroStatus(s)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${isActive ? cfg.color + ' border-current shadow-lg scale-[1.02]' : 'bg-card text-muted-foreground border-border hover:border-primary'}`}
            >
              <cfg.icon className="w-3.5 h-3.5" />
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto rounded-3xl border border-border bg-card shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-secondary/30 text-muted-foreground border-b border-border sticky top-0 z-10 bg-card">
              <th className="p-5 text-left font-black uppercase tracking-widest text-[10px]">Lead / Prospect</th>
              <th className="p-5 text-left font-black uppercase tracking-widest text-[10px]">Contato</th>
              <th className="p-5 text-left font-black uppercase tracking-widest text-[10px]">Veículo</th>
              <th className="p-5 text-left font-black uppercase tracking-widest text-[10px]">Origem</th>
              <th className="p-5 text-center font-black uppercase tracking-widest text-[10px]">Status</th>
              <th className="p-5 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {leadsFiltrados.map(lead => {
              const status = lead.statusLead || 'novo';
              const cfg = STATUS_CONFIG[status];
              const isRealClient = String(lead.id).startsWith('cli-');
              
              return (
                <tr key={lead.id} className="hover:bg-secondary/20 transition-colors group">
                  <td className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                        <User className="w-4 h-4" />
                      </div>
                      <p className="font-bold text-foreground">{lead.nome}</p>
                    </div>
                  </td>
                  <td className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="w-3.5 h-3.5" />
                      <span className="font-mono text-xs">{lead.telefone}</span>
                    </div>
                  </td>
                  <td className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Car className="w-3.5 h-3.5" />
                      <span className="text-xs">{lead.veiculoInteresse || 'Não informado'}</span>
                    </div>
                  </td>
                  <td className="p-5">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Tag className="w-3.5 h-3.5" />
                      <span className="text-xs uppercase font-bold tracking-tighter">{lead.origem}</span>
                    </div>
                  </td>
                  <td className="p-5 text-center">
                    <span className={`status-badge text-[9px] font-black ${cfg.color}`}>
                      {cfg.label.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-5 text-right">
                    <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {!isRealClient && (
                        <>
                          <button 
                            onClick={() => onEdit(lead as Lead)}
                            className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-colors"
                            title="Editar Lead"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          
                          {status !== 'excluido' ? (
                            <button 
                              onClick={() => mudarStatus(lead.id, 'excluido')}
                              className="p-2 hover:bg-status-danger/10 text-muted-foreground hover:text-status-danger rounded-lg transition-colors"
                              title="Mover para Excluídos"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <button 
                              onClick={() => handleExcluirDefinitivo(lead.id)}
                              className="p-2 hover:bg-status-danger text-white rounded-lg transition-colors bg-status-danger"
                              title="Remover Definitivamente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                      {isRealClient && (
                        <div className="flex items-center gap-1.5 px-3 py-1 bg-status-success/5 text-status-success border border-status-success/20 rounded-lg">
                           <CheckCircle2 className="w-3.5 h-3.5" />
                           <span className="text-[10px] font-black uppercase">Ativo</span>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {leadsFiltrados.length === 0 && (
              <tr>
                <td colSpan={6} className="p-20 text-center text-muted-foreground italic">
                  <Search className="w-8 h-8 mx-auto mb-3 opacity-20" />
                  Nenhum contato encontrado nesta categoria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}