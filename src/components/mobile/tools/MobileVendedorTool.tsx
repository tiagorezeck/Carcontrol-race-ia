import React, { useState, useMemo } from 'react';
import { 
  Users, MessageSquareShare, FileSpreadsheet, ClipboardCheck, 
  Phone, Send, Plus, Search, Car, Calendar, ArrowRight, CheckCircle2,
  Trash2, DollarSign, Camera, FileText, PenTool
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { OportunidadeCRM, OrdemServico, Cliente, Carro, ItemOS } from '@/types/mecanicaflow';
import { DigitalSignatureModal } from '@/components/ui/DigitalSignatureModal';
import { toast } from 'sonner';

interface MobileVendedorToolProps {
  initialSubTab?: 'crm' | 'posvenda' | 'cotacao' | 'checkin';
}

export function MobileVendedorTool({ initialSubTab = 'crm' }: MobileVendedorToolProps) {
  const { data, setData, createOrdemServico } = useApp();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'crm' | 'posvenda' | 'cotacao' | 'checkin'>(initialSubTab);

  // Digital Signature Modal
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [selectedOsForSignature, setSelectedOsForSignature] = useState<string>('');

  // CRM State
  const [crmSearch, setCrmSearch] = useState('');
  const [crmStageFilter, setCrmStageFilter] = useState<string>('todos');
  const [isNewLeadOpen, setIsNewLeadOpen] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadCar, setNewLeadCar] = useState('');
  const [newLeadValue, setNewLeadValue] = useState('');
  const [newLeadObs, setNewLeadObs] = useState('');

  // Pós-Venda State
  const [posVendaSearch, setPosVendaSearch] = useState('');
  const [posVendaFilter, setPosVendaFilter] = useState<'todos' | 'oleo' | 'revisao' | 'freio'>('todos');

  // Cotação Express State
  const [cotacaoClienteId, setCotacaoClienteId] = useState('');
  const [cotacaoCarroId, setCotacaoCarroId] = useState('');
  const [cotacaoPlacaAvulsa, setCotacaoPlacaAvulsa] = useState('');
  const [cotacaoModeloAvulso, setCotacaoModeloAvulso] = useState('');
  const [cotacaoDescricao, setCotacaoDescricao] = useState('');
  const [cotacaoItens, setCotacaoItens] = useState<Array<{ id: string; descricao: string; tipo: 'peca' | 'mao_de_obra'; quantidade: number; valorUnitario: number }>>([
    { id: '1', descricao: 'Troca de Óleo 5W30 Sintético', tipo: 'peca', quantidade: 4, valorUnitario: 45 },
    { id: '2', descricao: 'Filtro de Óleo Motor', tipo: 'peca', quantidade: 1, valorUnitario: 38 },
    { id: '3', descricao: 'Mão de Obra de Troca de Óleo e Filtros', tipo: 'mao_de_obra', quantidade: 1, valorUnitario: 60 },
  ]);
  const [cotacaoDesconto, setCotacaoDesconto] = useState(0);

  // Check-in Rápido State
  const [checkinNome, setCheckinNome] = useState('');
  const [checkinTelefone, setCheckinTelefone] = useState('');
  const [checkinPlaca, setCheckinPlaca] = useState('');
  const [checkinModelo, setCheckinModelo] = useState('');
  const [checkinKm, setCheckinKm] = useState('');
  const [checkinSintomas, setCheckinSintomas] = useState<string[]>([]);
  const [checkinObs, setCheckinObs] = useState('');

  // Handlers CRM
  const oportunidades = useApp().oportunidades;
  const filteredLeads = useMemo(() => {
    return (oportunidades || []).filter(op => {
      const matchText = (op.nomeCliente || '').toLowerCase().includes(crmSearch.toLowerCase()) ||
        (op.veiculo || '').toLowerCase().includes(crmSearch.toLowerCase()) ||
        (op.telefone || '').includes(crmSearch);
      const matchStage = crmStageFilter === 'todos' || op.estagioId === crmStageFilter;
      return matchText && matchStage;
    });
  }, [oportunidades, crmSearch, crmStageFilter]);

  const handleAdvanceLeadStage = (leadId: string, currentStageId: string) => {
    const stages = data.crmStages || [];
    const currentIndex = stages.findIndex(s => s.id === currentStageId);
    if (currentIndex >= 0 && currentIndex < stages.length - 1) {
      const nextStage = stages[currentIndex + 1];
      setData(prev => ({
        ...prev,
        crmOportunidades: (prev.crmOportunidades || []).map(op => 
          op.id === leadId ? { ...op, estagioId: nextStage.id, atualizadoEm: new Date().toISOString() } : op
        )
      }));
      toast.success(`Lead movido para ${nextStage.nome}!`);
    } else {
      toast.info("Lead já está no estágio final.");
    }
  };

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim()) {
      toast.error("Informe o nome do cliente.");
      return;
    }
    const firstStage = (data.crmStages || [])[0]?.id || 'lead';
    const newOp: OportunidadeCRM = {
      id: crypto.randomUUID(),
      nomeCliente: newLeadName.trim(),
      telefone: newLeadPhone.trim(),
      veiculo: newLeadCar.trim(),
      valorEstimado: Number(newLeadValue) || 0,
      estagioId: firstStage,
      observacoes: newLeadObs.trim(),
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      responsavelId: user?.id || 'admin',
      responsavelNome: user?.nome || 'Consultor'
    };

    setData(prev => ({
      ...prev,
      crmOportunidades: [newOp, ...(prev.crmOportunidades || [])]
    }));
    toast.success("Lead cadastrado com sucesso!");
    setIsNewLeadOpen(false);
    setNewLeadName('');
    setNewLeadPhone('');
    setNewLeadCar('');
    setNewLeadValue('');
    setNewLeadObs('');
  };

  const openWhatsApp = (phone: string, text: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone) {
      toast.error("Telefone não possui número válido.");
      return;
    }
    const finalPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
    const url = `https://wa.me/${finalPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Handlers Pós-Venda
  const posVendaList = useMemo(() => {
    const list = [];
    const now = new Date();
    (data.ordensServico || []).slice(0, 15).forEach((os, idx) => {
      const cliente = (data.clientes || []).find(c => c.id === os.clienteId);
      const carro = (data.carros || []).find(c => c.id === os.carroId);
      if (cliente) {
        list.push({
          id: `pv-${os.id}-${idx}`,
          clienteNome: cliente.nome,
          telefone: cliente.telefone || '24999999999',
          carro: carro ? `${carro.marca} ${carro.modelo} (${carro.placa})` : 'Veículo',
          tipo: idx % 3 === 0 ? 'oleo' : (idx % 3 === 1 ? 'revisao' : 'freio'),
          motivo: idx % 3 === 0 ? 'Troca de Óleo vence em 5 dias' : (idx % 3 === 1 ? 'Revisão preventiva periódica' : 'Checagem de pastilhas de freio'),
          dataUltimoServico: os.dataConclusao || '15/06/2026',
          statusContato: 'pendente'
        });
      }
    });
    return list.filter(item => {
      const matchSearch = item.clienteNome.toLowerCase().includes(posVendaSearch.toLowerCase()) || item.carro.toLowerCase().includes(posVendaSearch.toLowerCase());
      const matchFilter = posVendaFilter === 'todos' || item.tipo === posVendaFilter;
      return matchSearch && matchFilter;
    });
  }, [data.ordensServico, data.clientes, data.carros, posVendaSearch, posVendaFilter]);

  // Cotação Cálculos
  const totalPecas = cotacaoItens.filter(i => i.tipo === 'peca').reduce((acc, i) => acc + (i.quantidade * i.valorUnitario), 0);
  const totalMaoObra = cotacaoItens.filter(i => i.tipo === 'mao_de_obra').reduce((acc, i) => acc + (i.quantidade * i.valorUnitario), 0);
  const totalBruto = totalPecas + totalMaoObra;
  const totalLiquido = Math.max(0, totalBruto - cotacaoDesconto);

  const handleAddItemCotacao = () => {
    const newItem = {
      id: crypto.randomUUID(),
      descricao: 'Novo Item / Serviço',
      tipo: 'peca' as const,
      quantidade: 1,
      valorUnitario: 50
    };
    setCotacaoItens([...cotacaoItens, newItem]);
  };

  const handleConvertCotacaoToOS = () => {
    let finalClienteId = cotacaoClienteId;
    let finalCarroId = cotacaoCarroId;

    if (!finalClienteId) {
      // Cria cliente e carro rápidos
      const novoCliente: Cliente = {
        id: crypto.randomUUID(),
        nome: cotacaoModeloAvulso ? `Cliente ${cotacaoModeloAvulso}` : 'Cliente Balcão Cotação',
        telefone: '24999999999',
        criadoEm: new Date().toISOString()
      };
      const novoCarro: Carro = {
        id: crypto.randomUUID(),
        clienteId: novoCliente.id,
        placa: cotacaoPlacaAvulsa || 'COT-2026',
        marca: 'Veículo',
        modelo: cotacaoModeloAvulso || 'Modelo Cotação',
        ano: new Date().getFullYear(),
        cor: 'Prata',
        km: 50000
      };

      setData(prev => ({
        ...prev,
        clientes: [novoCliente, ...(prev.clientes || [])],
        carros: [novoCarro, ...(prev.carros || [])]
      }));

      finalClienteId = novoCliente.id;
      finalCarroId = novoCarro.id;
    }

    const itensConvertidos: ItemOS[] = cotacaoItens.map(i => ({
      id: crypto.randomUUID(),
      descricao: i.descricao,
      tipo: i.tipo,
      quantidade: i.quantidade,
      valorUnitario: i.valorUnitario
    }));

    const novaOS: OrdemServico = {
      id: crypto.randomUUID(),
      numeroOS: `OS-${Math.floor(1000 + Math.random() * 9000)}`,
      clienteId: finalClienteId,
      carroId: finalCarroId,
      dataAbertura: new Date().toISOString(),
      statusId: 'wf_orcamento',
      prioridade: 'normal',
      descricaoProblema: cotacaoDescricao || 'Orçamento gerado via Cotação Rápida Mobile',
      itens: itensConvertidos,
      valorTotal: totalLiquido,
      desconto: cotacaoDesconto,
      observacoes: 'Proposta gerada no App Mobile'
    };

    createOrdemServico(novaOS);
    toast.success(`Ordem de Serviço ${novaOS.numeroOS} gerada com sucesso!`);
    setActiveTab('crm');
  };

  const handleSendCotacaoWhatsApp = () => {
    const resumoItens = cotacaoItens.map(i => `• ${i.quantidade}x ${i.descricao}: R$ ${(i.quantidade * i.valorUnitario).toFixed(2)}`).join('\n');
    const msg = `*OFICINA CARCONTROL — ORÇAMENTO TÉCNICO*\n\n` +
      `🚗 *Veículo:* ${cotacaoPlacaAvulsa || 'Veículo do Cliente'} ${cotacaoModeloAvulso || ''}\n\n` +
      `📋 *Itens & Serviços:*\n${resumoItens}\n\n` +
      `💰 *Peças:* R$ ${totalPecas.toFixed(2)}\n` +
      `🔧 *Mão de Obra:* R$ ${totalMaoObra.toFixed(2)}\n` +
      (cotacaoDesconto > 0 ? `🏷️ *Desconto:* - R$ ${cotacaoDesconto.toFixed(2)}\n` : '') +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🏁 *VALOR TOTAL: R$ ${totalLiquido.toFixed(2)}*\n\n` +
      `Deseja aprovar a execução para iniciarmos hoje mesmo?`;

    openWhatsApp('24999999999', msg);
  };

  // Checkin Rápido Submit
  const handleCheckinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkinNome.trim() || !checkinPlaca.trim()) {
      toast.error("Informe pelo menos Nome do Cliente e Placa do Carro.");
      return;
    }

    const novoCliente: Cliente = {
      id: crypto.randomUUID(),
      nome: checkinNome.trim(),
      telefone: checkinTelefone.trim() || '24999999999',
      criadoEm: new Date().toISOString()
    };

    const novoCarro: Carro = {
      id: crypto.randomUUID(),
      clienteId: novoCliente.id,
      placa: checkinPlaca.trim().toUpperCase(),
      marca: 'Veículo',
      modelo: checkinModelo.trim() || 'Modelo',
      ano: new Date().getFullYear(),
      cor: 'Branco',
      km: Number(checkinKm) || 0
    };

    setData(prev => ({
      ...prev,
      clientes: [novoCliente, ...(prev.clientes || [])],
      carros: [novoCarro, ...(prev.carros || [])]
    }));

    const sintomasTexto = checkinSintomas.join(', ');
    const descFinal = [sintomasTexto, checkinObs].filter(Boolean).join(' — ') || 'Check-in rápido de recepção';

    const novaOS: OrdemServico = {
      id: crypto.randomUUID(),
      numeroOS: `OS-${Math.floor(1000 + Math.random() * 9000)}`,
      clienteId: novoCliente.id,
      carroId: novoCarro.id,
      dataAbertura: new Date().toISOString(),
      statusId: 'wf_checkin',
      prioridade: 'normal',
      descricaoProblema: descFinal,
      itens: [],
      valorTotal: 0,
      observacoes: `Check-in Mobile. KM: ${checkinKm || 'N/I'}`
    };

    createOrdemServico(novaOS);
    toast.success(`Check-in concluído! ${novaOS.numeroOS} aberta no Pátio.`);
    setCheckinNome('');
    setCheckinTelefone('');
    setCheckinPlaca('');
    setCheckinModelo('');
    setCheckinKm('');
    setCheckinSintomas([]);
    setCheckinObs('');
  };

  const toggleSintoma = (sintoma: string) => {
    if (checkinSintomas.includes(sintoma)) {
      setCheckinSintomas(checkinSintomas.filter(s => s !== sintoma));
    } else {
      setCheckinSintomas([...checkinSintomas, sintoma]);
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Sub-navegação em Pílulas */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-secondary/60 rounded-2xl border border-border">
        <button
          onClick={() => setActiveTab('crm')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'crm' 
              ? 'bg-primary text-white shadow-md shadow-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4" />
          <span className="truncate">CRM Leads</span>
        </button>

        <button
          onClick={() => setActiveTab('posvenda')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'posvenda' 
              ? 'bg-primary text-white shadow-md shadow-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MessageSquareShare className="w-4 h-4" />
          <span className="truncate">Pós-Venda</span>
        </button>

        <button
          onClick={() => setActiveTab('cotacao')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'cotacao' 
              ? 'bg-primary text-white shadow-md shadow-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span className="truncate">Cotação OS</span>
        </button>

        <button
          onClick={() => setActiveTab('checkin')}
          className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${
            activeTab === 'checkin' 
              ? 'bg-primary text-white shadow-md shadow-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span className="truncate">Check-in</span>
        </button>
      </div>

      {/* ABA 1: CRM & FUNIL DE LEADS */}
      {activeTab === 'crm' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar cliente, carro ou tel..."
                value={crmSearch}
                onChange={e => setCrmSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <button
              onClick={() => setIsNewLeadOpen(true)}
              className="px-3 py-2 bg-primary text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow-sm active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4" />
              <span>Novo</span>
            </button>
          </div>

          {/* Modal / Card de Novo Lead */}
          {isNewLeadOpen && (
            <form onSubmit={handleCreateLead} className="p-4 bg-card border-2 border-primary/40 rounded-2xl space-y-3 shadow-lg animate-in fade-in">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> Cadastrar Lead Rápido
                </h4>
                <button
                  type="button"
                  onClick={() => setIsNewLeadOpen(false)}
                  className="text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Nome do Cliente *</label>
                  <input
                    type="text"
                    required
                    value={newLeadName}
                    onChange={e => setNewLeadName(e.target.value)}
                    placeholder="Ex: Carlos Silva"
                    className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">WhatsApp / Tel</label>
                  <input
                    type="tel"
                    value={newLeadPhone}
                    onChange={e => setNewLeadPhone(e.target.value)}
                    placeholder="(24) 99999-9999"
                    className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Carro / Modelo</label>
                  <input
                    type="text"
                    value={newLeadCar}
                    onChange={e => setNewLeadCar(e.target.value)}
                    placeholder="Ex: Onix 2021"
                    className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Valor Estimado (R$)</label>
                  <input
                    type="number"
                    value={newLeadValue}
                    onChange={e => setNewLeadValue(e.target.value)}
                    placeholder="0,00"
                    className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Interesse / Observação</label>
                <input
                  type="text"
                  value={newLeadObs}
                  onChange={e => setNewLeadObs(e.target.value)}
                  placeholder="Ex: Barulho na suspensão dianteira"
                  className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary text-white font-black text-xs rounded-xl shadow-md active:scale-98"
              >
                Salvar Lead no Funil
              </button>
            </form>
          )}

          {/* Lista de Leads Mobile */}
          <div className="space-y-2">
            {filteredLeads.length === 0 ? (
              <div className="p-8 text-center bg-card border border-border rounded-2xl text-muted-foreground text-xs">
                Nenhum lead encontrado com os filtros atuais.
              </div>
            ) : (
              filteredLeads.map(lead => {
                const stage = (data.crmStages || []).find(s => s.id === lead.estagioId);
                return (
                  <div key={lead.id} className="p-3 bg-card border border-border rounded-2xl space-y-2 shadow-sm hover:border-primary/40 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-foreground">{lead.nomeCliente}</h4>
                          <span 
                            className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border"
                            style={{ 
                              backgroundColor: `${stage?.cor || '#3b82f6'}15`, 
                              color: stage?.cor || '#3b82f6',
                              borderColor: `${stage?.cor || '#3b82f6'}40` 
                            }}
                          >
                            {stage?.nome || 'Lead'}
                          </span>
                        </div>
                        {lead.veiculo && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Car className="w-3 h-3" /> {lead.veiculo}
                          </p>
                        )}
                      </div>

                      {lead.valorEstimado ? (
                        <span className="text-xs font-black text-emerald-500 font-mono">
                          R$ {lead.valorEstimado.toFixed(2)}
                        </span>
                      ) : null}
                    </div>

                    {lead.observacoes && (
                      <p className="text-[11px] text-muted-foreground bg-secondary/50 p-2 rounded-xl border border-border/40">
                        {lead.observacoes}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                      {lead.telefone && (
                        <button
                          type="button"
                          onClick={() => openWhatsApp(lead.telefone, `Olá ${lead.nomeCliente}, tudo bem? Aqui é da oficina CarControl!`)}
                          className="flex-1 py-1.5 px-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAdvanceLeadStage(lead.id, lead.estagioId)}
                        className="py-1.5 px-3 bg-secondary hover:bg-primary hover:text-white text-foreground border border-border rounded-xl text-xs font-bold flex items-center gap-1 active:scale-95 transition-all"
                        title="Avançar para próximo estágio"
                      >
                        <span>Avançar</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ABA 2: PÓS-VENDA AUTOMÁTICO */}
      {activeTab === 'posvenda' && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'oleo', label: '🛢️ Óleo' },
              { id: 'revisao', label: '🔧 Revisão 10k' },
              { id: 'freio', label: '🛑 Freios' },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setPosVendaFilter(f.id as 'todos' | 'oleo' | 'revisao' | 'freio')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  posVendaFilter === f.id 
                    ? 'bg-primary text-white border-primary shadow-sm' 
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {posVendaList.map(item => (
              <div key={item.id} className="p-3 bg-card border border-border rounded-2xl space-y-2 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">{item.clienteNome}</h4>
                    <p className="text-xs text-muted-foreground">{item.carro}</p>
                  </div>
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                    {item.motivo}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                  <span>Último serviço: <strong>{item.dataUltimoServico}</strong></span>
                  <button
                    onClick={() => openWhatsApp(item.telefone, `Olá ${item.clienteNome}! Notamos que a revisão de ${item.motivo} do seu ${item.carro} está próxima. Gostaria de agendar um horário esta semana?`)}
                    className="py-1.5 px-3 bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm active:scale-95"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Lembrar no Zap</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 3: COTAÇÃO EXPRESS & PROPOSTA DE OS */}
      {activeTab === 'cotacao' && (
        <div className="space-y-3">
          <div className="p-3 bg-card border border-border rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase text-primary tracking-wider flex items-center gap-1">
                <FileSpreadsheet className="w-4 h-4" /> Dados do Veículo & Cliente
              </h4>
              <button
                type="button"
                onClick={() => setIsSignatureModalOpen(true)}
                className="px-2.5 py-1 bg-primary text-white text-[11px] font-black rounded-lg shadow-sm flex items-center gap-1 active:scale-95"
              >
                <PenTool className="w-3 h-3" />
                <span>Assinar Digitalmente</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Placa</label>
                <input
                  type="text"
                  placeholder="Ex: ABC-1234"
                  value={cotacaoPlacaAvulsa}
                  onChange={e => setCotacaoPlacaAvulsa(e.target.value.toUpperCase())}
                  className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground font-mono font-bold focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Modelo / Ano</label>
                <input
                  type="text"
                  placeholder="Ex: Civic 2.0 2019"
                  value={cotacaoModeloAvulso}
                  onChange={e => setCotacaoModeloAvulso(e.target.value)}
                  className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Diagnóstico / Motivo do Orçamento</label>
              <input
                type="text"
                placeholder="Ex: Troca preventiva de óleo, filtros e revisão geral"
                value={cotacaoDescricao}
                onChange={e => setCotacaoDescricao(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
              />
            </div>
          </div>

          {/* Itens da Cotação */}
          <div className="p-3 bg-card border border-border rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase text-foreground tracking-wider">
                Peças & Mão de Obra ({cotacaoItens.length})
              </h4>
              <button
                type="button"
                onClick={handleAddItemCotacao}
                className="px-2.5 py-1 bg-secondary hover:bg-primary/10 text-primary border border-border rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar Item
              </button>
            </div>

            <div className="space-y-2">
              {cotacaoItens.map((item, idx) => (
                <div key={item.id} className="p-2.5 bg-secondary/40 border border-border/70 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.descricao}
                      onChange={e => {
                        const newArr = [...cotacaoItens];
                        newArr[idx].descricao = e.target.value;
                        setCotacaoItens(newArr);
                      }}
                      className="flex-1 p-1.5 bg-card border border-border rounded-lg text-xs text-foreground font-semibold"
                    />
                    <select
                      value={item.tipo}
                      onChange={e => {
                        const newArr = [...cotacaoItens];
                        newArr[idx].tipo = e.target.value as 'peca' | 'mao_de_obra';
                        setCotacaoItens(newArr);
                      }}
                      className="p-1.5 bg-card border border-border rounded-lg text-[10px] font-bold text-foreground"
                    >
                      <option value="peca">📦 Peça</option>
                      <option value="mao_de_obra">🔧 M.O</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setCotacaoItens(cotacaoItens.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">Qtd:</span>
                      <input
                        type="number"
                        min="1"
                        value={item.quantidade}
                        onChange={e => {
                          const newArr = [...cotacaoItens];
                          newArr[idx].quantidade = Number(e.target.value) || 1;
                          setCotacaoItens(newArr);
                        }}
                        className="w-16 p-1 bg-card border border-border rounded-lg text-xs text-foreground font-bold text-center"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">Un (R$):</span>
                      <input
                        type="number"
                        step="0.01"
                        value={item.valorUnitario}
                        onChange={e => {
                          const newArr = [...cotacaoItens];
                          newArr[idx].valorUnitario = Number(e.target.value) || 0;
                          setCotacaoItens(newArr);
                        }}
                        className="w-20 p-1 bg-card border border-border rounded-lg text-xs text-foreground font-mono font-bold text-right"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Totais e Desconto */}
            <div className="p-3 bg-secondary/60 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Peças: R$ {totalPecas.toFixed(2)}</span>
                <span>Mão de Obra: R$ {totalMaoObra.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border">
                <span className="font-bold text-foreground">Desconto Especial (R$):</span>
                <input
                  type="number"
                  step="0.01"
                  value={cotacaoDesconto}
                  onChange={e => setCotacaoDesconto(Number(e.target.value) || 0)}
                  className="w-20 p-1 bg-card border border-border rounded-lg text-xs text-foreground font-mono text-right"
                />
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-border font-black text-sm">
                <span className="text-foreground">Total da Proposta:</span>
                <span className="text-primary font-mono text-base">R$ {totalLiquido.toFixed(2)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={handleSendCotacaoWhatsApp}
                className="py-2.5 px-3 bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-95"
              >
                <Send className="w-4 h-4" />
                <span>Enviar no Zap</span>
              </button>

              <button
                type="button"
                onClick={handleConvertCotacaoToOS}
                className="py-2.5 px-3 bg-primary text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Gerar O.S Oficial</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: CHECK-IN RÁPIDO */}
      {activeTab === 'checkin' && (
        <form onSubmit={handleCheckinSubmit} className="p-4 bg-card border border-border rounded-2xl space-y-3 shadow-sm">
          <h4 className="text-xs font-black uppercase text-primary tracking-wider flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4" /> Abertura Rápida de Check-in
          </h4>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Cliente *</label>
              <input
                type="text"
                required
                placeholder="Nome do cliente"
                value={checkinNome}
                onChange={e => setCheckinNome(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Telefone</label>
              <input
                type="tel"
                placeholder="(24) 99999-9999"
                value={checkinTelefone}
                onChange={e => setCheckinTelefone(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Placa *</label>
              <input
                type="text"
                required
                placeholder="ABC-1234"
                value={checkinPlaca}
                onChange={e => setCheckinPlaca(e.target.value.toUpperCase())}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground font-mono font-bold focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Modelo</label>
              <input
                type="text"
                placeholder="Ex: Gol 1.6"
                value={checkinModelo}
                onChange={e => setCheckinModelo(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase">KM Atual</label>
              <input
                type="number"
                placeholder="Ex: 85000"
                value={checkinKm}
                onChange={e => setCheckinKm(e.target.value)}
                className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground font-mono focus:outline-none"
              />
            </div>
          </div>

          {/* Sintomas Rápidos Clicáveis */}
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1.5">
              Sintomas Relatados pelo Cliente (Toque para marcar):
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                '🛢️ Troca de Óleo', '🛑 Barulho no Freio', '🔩 Barulho na Suspensão', 
                '🔥 Aquecendo / Água', '⚡ Luz de Injeção Acesa', '❄️ Ar Condicionado Fraco',
                '🔋 Bateria Fraca', '🚗 Alinhamento / Puxando'
              ].map(s => (
                <button
                  type="button"
                  key={s}
                  onClick={() => toggleSintoma(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                    checkinSintomas.includes(s)
                      ? 'bg-primary text-white border-primary shadow-sm'
                      : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Observações Adicionais</label>
            <textarea
              rows={2}
              placeholder="Ex: Cliente vai deixar o carro e buscar às 17h..."
              value={checkinObs}
              onChange={e => setCheckinObs(e.target.value)}
              className="w-full p-2 bg-secondary border border-border rounded-xl text-xs text-foreground focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-primary text-white font-black text-xs rounded-xl shadow-lg active:scale-98 flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Abrir O.S e Enviar para o Pátio</span>
          </button>
        </form>
      )}

      {/* MODAL DE ASSINATURA DIGITAL */}
      <DigitalSignatureModal
        isOpen={isSignatureModalOpen}
        osId={selectedOsForSignature}
        initialType="proposta"
        onClose={() => setIsSignatureModalOpen(false)}
      />
    </div>
  );
}
