"use client";

import { useState, useMemo } from 'react';
import { X, Save, User, Phone, Mail, Car, DollarSign, Tag, UserCheck, Search, CheckCircle2, Activity } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import type { Lead, Usuario, Cliente, StatusLead } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface LeadModalProps {
  lead?: Lead;
  origens: string[];
  vendedores: Usuario[];
  onSave: (lead: Partial<Lead>) => void;
  onClose: () => void;
}

export function LeadModal({ lead, origens, vendedores, onSave, onClose }: LeadModalProps) {
  const { data } = useApp();
  const [buscaCliente, setBuscaCliente] = useState('');
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [showResultados, setShowResultados] = useState(false);

  const [formData, setFormData] = useState({
    nome: lead?.nome || '',
    telefone: lead?.telefone || '',
    email: lead?.email || '',
    veiculoInteresse: lead?.veiculoInteresse || '',
    origem: lead?.origem || origens[0] || 'WhatsApp',
    valorEstimado: lead?.valorEstimado || 0,
    vendedorResponsavel: lead?.vendedorResponsavel || '',
    observacoes: lead?.observacoes || '',
    clienteId: lead?.clienteId || '',
    statusLead: lead?.statusLead || 'novo' as StatusLead
  });

  const clientesFiltrados = useMemo(() => {
    if (!buscaCliente.trim()) return [];
    return data.clientes.filter(c => 
      c.nome.toLowerCase().includes(buscaCliente.toLowerCase()) || 
      c.telefone.includes(buscaCliente)
    ).slice(0, 5);
  }, [data.clientes, buscaCliente]);

  const selecionarCliente = (c: Cliente) => {
    setClienteSelecionado(c);
    setFormData({
      ...formData,
      nome: c.nome,
      telefone: c.telefone,
      email: c.email || '',
      clienteId: c.id,
      statusLead: 'cliente'
    });
    setBuscaCliente('');
    setShowResultados(false);
    toast.success(`Cliente "${c.nome}" vinculado!`);
  };

  const limparSelecao = () => {
    setClienteSelecionado(null);
    setFormData({ ...formData, clienteId: '', nome: '', telefone: '', email: '', statusLead: 'novo' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Validação de obrigatoriedade conforme solicitado
    if (!formData.nome.trim()) {
      toast.error("O campo Nome é obrigatório.");
      return;
    }
    if (!formData.telefone.trim()) {
      toast.error("O campo Contato é obrigatório.");
      return;
    }
    
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-8 border-b border-border bg-secondary/10">
          <div>
            <h2 className="text-2xl font-black text-foreground">{lead ? 'Editar' : 'Novo'} Lead</h2>
            <p className="text-sm text-muted-foreground">Registre novos contatos e prospecções</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-secondary text-muted-foreground transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto">
          {/* Busca de Cliente Existente */}
          {!lead && (
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-primary ml-1">Vincular a Cliente Existente?</label>
              {clienteSelecionado ? (
                <div className="flex items-center justify-between p-3 bg-primary/10 border-2 border-primary/20 rounded-2xl animate-in slide-in-from-left-2">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                    <div>
                      <p className="text-sm font-bold text-foreground">{clienteSelecionado.nome}</p>
                      <p className="text-[10px] text-muted-foreground">{clienteSelecionado.telefone}</p>
                    </div>
                  </div>
                  <button type="button" onClick={limparSelecao} className="p-2 hover:bg-primary/10 rounded-lg text-primary"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input 
                    type="text"
                    value={buscaCliente}
                    onChange={e => { setBuscaCliente(e.target.value); setShowResultados(true); }}
                    onFocus={() => setShowResultados(true)}
                    className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none"
                    placeholder="Pesquisar por nome ou celular..."
                  />
                  {showResultados && clientesFiltrados.length > 0 && (
                    <div className="absolute z-10 top-full mt-2 w-full bg-card border border-border rounded-2xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2">
                      {clientesFiltrados.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selecionarCliente(c)}
                          className="w-full text-left px-4 py-3 hover:bg-primary/5 border-b border-border last:border-0 flex flex-col"
                        >
                          <span className="font-bold text-sm text-foreground">{c.nome}</span>
                          <span className="text-[10px] text-muted-foreground">{c.telefone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Status do Lead *</label>
                <div className="relative">
                  <Activity className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                  <select 
                    value={formData.statusLead}
                    onChange={e => setFormData({...formData, statusLead: e.target.value as StatusLead})}
                    className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none appearance-none font-bold"
                  >
                    <option value="novo">Novo</option>
                    <option value="cliente">Cliente</option>
                    <option value="recorrente">Recorrente</option>
                    <option value="excluido">Excluído</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Origem</label>
                <div className="relative">
                  <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                  <select 
                    value={formData.origem}
                    onChange={e => setFormData({...formData, origem: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none appearance-none"
                  >
                    {origens.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Nome Completo *</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input 
                  required
                  readOnly={!!clienteSelecionado}
                  value={formData.nome}
                  onChange={e => setFormData({...formData, nome: e.target.value})}
                  className={`w-full pl-11 pr-4 py-3 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none ${clienteSelecionado ? 'bg-muted text-muted-foreground' : 'bg-secondary/50'}`}
                  placeholder="Nome do Lead"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Contato / Celular *</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input 
                    required
                    readOnly={!!clienteSelecionado}
                    value={formData.telefone}
                    onChange={e => setFormData({...formData, telefone: e.target.value})}
                    className={`w-full pl-11 pr-4 py-3 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none ${clienteSelecionado ? 'bg-muted text-muted-foreground' : 'bg-secondary/50'}`}
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Vendedor</label>
                <div className="relative">
                  <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                  <select 
                    value={formData.vendedorResponsavel}
                    onChange={e => setFormData({...formData, vendedorResponsavel: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none appearance-none"
                  >
                    <option value="">Livre...</option>
                    {vendedores.map(v => <option key={v.id} value={v.nome}>{v.nome}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-1">Veículo / Interesse</label>
              <div className="relative">
                <Car className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                <input 
                  value={formData.veiculoInteresse}
                  onChange={e => setFormData({...formData, veiculoInteresse: e.target.value})}
                  className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none"
                  placeholder="Ex: Revisão Corolla 2020"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 py-4 bg-secondary text-muted-foreground rounded-2xl font-bold hover:text-foreground transition-colors">
              Cancelar
            </button>
            <button type="submit" className="flex-1 py-4 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all">
              <Save className="w-5 h-5 inline-block mr-2" /> Salvar Lead
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}