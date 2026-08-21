"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { Plus, Search, LayoutGrid, List, Zap, Flame } from 'lucide-react';
import { toast } from 'sonner';
import { LeadModal } from '@/components/crm/LeadModal';
import { ClienteModal } from '@/components/cadastros/ClienteModal';
import { CRMKanban } from '@/components/crm/CRMKanban';
import { LeadsListTab } from '@/components/crm/LeadsListTab';
import { CotacaoAvulsaManager } from '@/components/cotacao-avulsa/CotacaoAvulsaManager';
import type { Lead, Cliente, Carro } from '@/types/mecanicaflow';

const CRMPage = () => {
  const { data, setData } = useApp();
  const [tab, setTab] = useState<'funil' | 'base' | 'cotacoes'>('funil');
  const [busca, setBusca] = useState('');
  const [showLeadModal, setShowLeadModal] = useState<{show: boolean, lead?: Lead}>({ show: false });
  const [showClienteModal, setShowClienteModal] = useState<{show: boolean, optId?: string}>({ show: false });

  const vendedores = useMemo(() => data.usuarios.filter(u => u.ativo && ['admin', 'gerente', 'caixa'].includes(u.perfil)), [data.usuarios]);

  const leadsQuentesCount = useMemo(() => {
    return (data.cotacoesAvulsas || []).filter(c => c.status === 'novo' || c.status === 'em_negociacao').length;
  }, [data.cotacoesAvulsas]);

  const handleSaveLead = (leadData: Partial<Lead>) => {
    const id = leadData.id || crypto.randomUUID();
    const now = new Date().toISOString();
    
    const novoLead: Lead = {
      id,
      nome: leadData.nome!,
      telefone: leadData.telefone!,
      email: leadData.email || '',
      origem: leadData.origem || data.origensLead[0],
      veiculoInteresse: leadData.veiculoInteresse || '',
      statusId: leadData.statusId || data.crmStages[0].id,
      noFunil: leadData.noFunil ?? false,
      statusLead: leadData.statusLead || 'novo',
      dataCriacao: leadData.dataCriacao || now,
      ultimaInteracao: now,
      vendedorResponsavel: leadData.vendedorResponsavel,
      valorEstimado: leadData.valorEstimado || 0,
      clienteId: leadData.clienteId
    };

    setData(prev => ({
      ...prev,
      leads: leadData.id ? prev.leads.map(l => l.id === id ? novoLead : l) : [...prev.leads, novoLead]
    }));

    setShowLeadModal({ show: false });
    toast.success(leadData.id ? 'Registro atualizado!' : 'Novo lead cadastrado!');
  };

  const handleLinkCliente = (clienteData: Omit<Cliente, 'id' | 'criadoEm'>, veiculosData: Array<Omit<Carro, 'id' | 'clienteId'>>) => {
    if (!showClienteModal.optId) return;

    const clienteId = crypto.randomUUID();
    const novoCliente: Cliente = { id: clienteId, ...clienteData, criadoEm: new Date().toISOString() };
    const novosCarros: Carro[] = veiculosData.map(v => ({ id: crypto.randomUUID(), ...v, clienteId }));

    setData(prev => ({
      ...prev,
      clientes: [...prev.clientes, novoCliente],
      carros: [...prev.carros, ...novosCarros],
      oportunidades: prev.oportunidades.map(o => 
        o.id === showClienteModal.optId 
          ? { ...o, clienteId, carroId: novosCarros[0]?.id } 
          : o
      )
    }));

    setShowClienteModal({ show: false });
    toast.success("Cadastro vinculado com sucesso!");
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-6 overflow-hidden">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
        <div className="flex items-center gap-4">
          <h1 className="text-3xl font-black text-foreground tracking-tight">Comercial</h1>
          
          <div className="flex bg-muted/50 p-1 rounded-xl border border-border shadow-inner">
             <button 
               onClick={() => setTab('funil')}
               className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'funil' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
             >
               <LayoutGrid className="w-3.5 h-3.5" /> Funil
             </button>
             <button 
               onClick={() => setTab('base')}
               className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'base' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
             >
               <List className="w-3.5 h-3.5" /> Base de Leads
             </button>
             <button 
               onClick={() => setTab('cotacoes')}
               className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'cotacoes' ? 'bg-amber-500 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
             >
               <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500 group-hover:text-amber-600" />
               <span>Cotações Rápidas</span>
               {leadsQuentesCount > 0 && (
                 <span className="px-1.5 py-0.2 text-[9px] rounded-full bg-white/20 font-mono font-bold">
                   {leadsQuentesCount}
                 </span>
               )}
             </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input type="text" placeholder="Buscar..." value={busca} onChange={e => setBusca(e.target.value)} className="w-full pl-11 pr-4 py-3 bg-secondary/50 border border-border rounded-2xl text-sm outline-none" />
          </div>
          <button onClick={() => setShowLeadModal({ show: true })} className="bg-primary text-white p-3 rounded-2xl shadow-lg hover:scale-105 active:scale-95 transition-all"><Plus className="w-6 h-6" /></button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'funil' ? (
          <CRMKanban 
            busca={busca} 
            onLinkCliente={(optId) => setShowClienteModal({ show: true, optId })}
          />
        ) : tab === 'base' ? (
          <LeadsListTab 
            busca={busca} 
            onEdit={(lead) => setShowLeadModal({ show: true, lead })}
          />
        ) : (
          <div className="p-1">
            <CotacaoAvulsaManager buscaInicial={busca} />
          </div>
        )}
      </div>

      {showLeadModal.show && (
        <LeadModal
          lead={showLeadModal.lead}
          origens={data.origensLead}
          vendedores={vendedores}
          onSave={handleSaveLead}
          onClose={() => setShowLeadModal({ show: false })}
        />
      )}

      {showClienteModal.show && (
        <ClienteModal 
          onSave={handleLinkCliente}
          onClose={() => setShowClienteModal({ show: false })}
        />
      )}
    </div>
  );
};

export default CRMPage;