"use client";

import { useState, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { Star, HeartHandshake, X, ClipboardCheck, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

import { CheckInForm } from '@/components/checkin/CheckInForm';
import { DiagnosisForm } from '@/components/checkin/DiagnosisForm';
import { DeliveryReport } from '@/components/checkin/DeliveryReport';
import { ProposalDocument } from '@/components/checkin/ProposalDocument';
import { BarcodeScanner } from '@/components/ui/BarcodeScanner';
import { OSChecklistModal } from '@/components/checklist/OSChecklistModal';
import { OSChecklistRecommendations } from '@/components/checklist/OSChecklistRecommendations';

import { OSHeaderDetails } from '@/components/checkin/OSHeaderDetails';
import { OSResumoTab } from '@/components/checkin/OSResumoTab';
import { OSTimeAuditTab } from '@/components/checkin/OSTimeAuditTab';
import { OSCotacaoTab, type ItemSugestao } from '@/components/checkin/OSCotacaoTab';
import { OSListView } from '@/components/checkin/OSListView';

import type { OrdemServico, ItemOS, TipoItem, Proposta, TipoOS } from '@/types/mecanicaflow';
import { parseISO, differenceInMinutes } from 'date-fns';

type OsTab = 'resumo' | 'diagnostico' | 'planejamento' | 'cotacao' | 'proposta' | 'entrega';

const SINTOMA_LABELS: Record<string, string> = {
  motor: 'Motor 🔧', suspensao: 'Suspensão 🔩', freios: 'Freios 🛑', eletrica: 'Elétrica ⚡',
  transmissao: 'Câmbio ⚙️', ar_condicionado: 'A/C ❄️', direcao: 'Direção 🎯', pneus: 'Pneus 🛞', funilaria: 'Funilaria 🎨', outro: 'Outro 📋',
};

const AREA_LABELS: Record<string, string> = {
  frontal: 'Frontal', traseira: 'Traseira', lateral_esquerda: 'Lateral Esq.',
  lateral_direita: 'Lateral Dir.', teto: 'Teto', capô: 'Capô', porta_malas: 'Porta-malas',
};

const DANO_LABELS: Record<string, string> = {
  arranhao: 'Arranhão 〰️', amassado: 'Amassado 🔵', trinca: 'Trinca ⚡', faltante: 'Faltante ❌', quebrado: 'Quebrado 💥',
};

const QUALIDADE_OPTS = [
  { id: 'original', label: 'Original', icon: '⭐' },
  { id: 'primeira_linha', label: '1ª Linha', icon: '✅' },
  { id: 'paralela', label: 'Paralela', icon: '⚙️' },
  { id: 'usada', label: 'Usada', icon: '♻️' },
];

const CheckInPage = () => {
  const { data, setData } = useApp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const osId = searchParams.get('os');

  const [osTab, setOsTab] = useState<OsTab>('resumo');
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [busca, setBusca] = useState('');
  
  const [buscaItem, setBuscaItem] = useState('');
  const [itemQualidade, setItemQualidade] = useState('original');
  const [itemQtd, setItemQtd] = useState(1);
  const [showSugestoes, setShowSugestoes] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);

  const selectedOS = useMemo(() => 
    data.ordensServico.find(os => os.id === osId),
    [data.ordensServico, osId]
  );

  const ordensList = useMemo(() => {
    return data.ordensServico
      .filter(os => {
        const cliente = data.clientes.find(c => c.id === os.clienteId);
        const carro = data.carros.find(c => c.id === os.carroId);
        const termo = busca.toLowerCase();
        return (
          String(os.numero).includes(termo) ||
          cliente?.nome.toLowerCase().includes(termo) ||
          carro?.placa.toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => b.numero - a.numero);
  }, [data.ordensServico, data.clientes, data.carros, busca]);

  const sugestoesItems = useMemo(() => {
    if (!buscaItem.trim()) return [];
    const termo = buscaItem.toLowerCase();
    
    const prods = data.produtos.filter(p => p.nome.toLowerCase().includes(termo) || p.codigo?.toLowerCase().includes(termo)).map(p => ({ ...p, tipo: 'peca' as TipoItem }));
    const servs = data.servicos.filter(s => s.nome.toLowerCase().includes(termo)).map(s => ({ ...s, tipo: 'mao_de_obra' as TipoItem }));
    
    return [...prods, ...servs].slice(0, 8);
  }, [buscaItem, data.produtos, data.servicos]);

  const auditStats = useMemo(() => {
    if (!selectedOS) return { oficina: '0m', andamento: '0m', parado: '0m', andamentoMin: 0, paradoMin: 0 };
    
    const hist = selectedOS.historicoStatus || [];
    const tempoOficina = differenceInMinutes(new Date(), parseISO(selectedOS.dataCriacao));
    const tempoAndamento = hist.filter(h => h.tipoTempo === 'andamento').reduce((s, h) => s + (h.tempoPermanenciaMinutos || 0), 0);
    const tempoParado = hist.filter(h => h.tipoTempo === 'parado').reduce((s, h) => s + (h.tempoPermanenciaMinutos || 0), 0);

    const fmt = (min: number) => {
      const h = Math.floor(min / 60);
      const m = min % 60;
      return h > 0 ? `${h}h ${m}m` : `${m}m`;
    };

    return { 
      oficina: fmt(tempoOficina), 
      andamento: fmt(tempoAndamento), 
      parado: fmt(tempoParado), 
      andamentoMin: tempoAndamento, 
      paradoMin: tempoParado 
    };
  }, [selectedOS]);

  const handleUpdateOS = (id: string, updates: Partial<OrdemServico>) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => os.id === id ? { ...os, ...updates } : os)
    }));
  };

  const handleReabrirOS = () => {
    if (!selectedOS) return;
    handleUpdateOS(selectedOS.id, { 
      statusId: 'wf_execucao', 
      dataFinalizacao: undefined, 
      aprovadoPeloCliente: true 
    });
    toast.warning("Ordem de Serviço reaberta para execução.");
    setOsTab('resumo');
  };

  const addItemOS = (tipo: TipoItem, itemExistente?: ItemSugestao) => {
    if (!selectedOS) return;
    const descricao = itemExistente?.nome || buscaItem;
    if (!descricao.trim()) {
      toast.error("Informe a descrição do item.");
      return;
    }
    const valorUnitario = itemExistente?.precoVenda || itemExistente?.precoBase || 0;

    // Se for serviço (mão de obra) e tiver pecasPadrao vinculadas no cadastro
    const pecasVinculadas: ItemOS[] = [];
    if (tipo !== 'peca' && itemExistente?.id) {
      const servicoCadastrado = data.servicos.find(s => s.id === itemExistente.id);
      if (servicoCadastrado && servicoCadastrado.pecasPadrao && servicoCadastrado.pecasPadrao.length > 0) {
        servicoCadastrado.pecasPadrao.forEach(pPadrao => {
          const prod = data.produtos.find(p => p.id === pPadrao.produtoId);
          if (prod) {
            pecasVinculadas.push({
              id: crypto.randomUUID(),
              descricao: prod.nome,
              tipo: 'peca',
              quantidade: pPadrao.quantidade,
              valorUnitario: prod.precoVenda,
              produtoId: prod.id,
              qualidade: 'primeira_linha',
              servicoVinculadoId: servicoCadastrado.id,
              desmarcado: false
            });
          }
        });
      }
    }

    const novo: ItemOS = { 
      id: crypto.randomUUID(), 
      descricao, 
      tipo, 
      quantidade: itemQtd, 
      valorUnitario, 
      produtoId: itemExistente?.id, 
      qualidade: tipo === 'peca' ? itemQualidade : undefined, 
      isGarantia: false 
    };

    handleUpdateOS(selectedOS.id, { itens: [...selectedOS.itens, novo, ...pecasVinculadas] });
    setBuscaItem(''); setItemQtd(1); setShowSugestoes(false);

    if (pecasVinculadas.length > 0) {
      toast.success(`Serviço e ${pecasVinculadas.length} peça(s) padrão adicionados à cotação!`);
    } else {
      toast.success("Item adicionado à cotação!");
    }
  };

  const updateItemValue = (itemId: string, field: keyof ItemOS, value: unknown) => {
    if (!selectedOS) return;
    handleUpdateOS(selectedOS.id, { itens: selectedOS.itens.map(i => i.id === itemId ? { ...i, [field]: value } : i) });
  };

  const handleBarcodeScan = (code: string) => {
    setShowScanner(false);
    const local = data.produtos.find(p => p.codigo === code || p.sku === code);
    if (local) {
      addItemOS('peca', local);
    } else {
      setBuscaItem(code);
      toast.info("Código não encontrado no catálogo. Digite a descrição.");
    }
  };

  if (osId && selectedOS) {
    const cliente = data.clientes.find(c => c.id === selectedOS.clienteId);
    const carro = data.carros.find(c => c.id === selectedOS.carroId);
    const stage = data.workflowStages.find(s => s.id === selectedOS.statusId);
    const checkIn = data.checkIns.find(c => c.id === selectedOS.checkInId);
    const totalOS = selectedOS.itens.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0);
    const isFinalizada = selectedOS.statusId === 'wf_finalizado' || selectedOS.statusId === 'st6';
    const currentTipoOS = selectedOS.tipoOS || 'normal';

    return (
      <div className="max-w-6xl mx-auto pb-10">
        {showScanner && <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setShowScanner(false)} />}

        <OSHeaderDetails
          selectedOS={selectedOS}
          cliente={cliente}
          carro={carro}
          stage={stage}
          currentTipoOS={currentTipoOS}
          isFinalizada={isFinalizada}
          onNavigateBack={() => navigate('/checkin')}
          onReabrirOS={handleReabrirOS}
          onNavigateDashboard={() => navigate('/')}
          handleUpdateOS={handleUpdateOS}
        />

        <div className="flex bg-muted/50 rounded-xl p-1 mb-8 overflow-x-auto scrollbar-thin">
          {[
            { id: 'resumo', label: 'Check-in (Entrada)' }, 
            { id: 'diagnostico', label: 'Diagnóstico' }, 
            { id: 'cotacao', label: 'Cotação' }, 
            { id: 'proposta', label: 'Proposta' }, 
            { id: 'planejamento', label: 'Auditoria de Tempo' }, 
            { id: 'entrega', label: 'Finalização' }
          ].map(k => (
            <button key={k.id} onClick={() => setOsTab(k.id as OsTab)} className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${osTab === k.id ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{k.label}</button>
          ))}
        </div>

        <div className="animate-in fade-in duration-300">
          {osTab === 'resumo' && (
            <OSResumoTab
              checkIn={checkIn}
              selectedOS={selectedOS}
              totalOS={totalOS}
              onNavigateToCotacao={() => setOsTab('cotacao')}
              sintomaLabels={SINTOMA_LABELS}
              danoLabels={DANO_LABELS}
              areaLabels={AREA_LABELS}
            />
          )}

          {osTab === 'diagnostico' && (
            <div className="space-y-6">
              {/* Card Opcional de Checklist de Inspeção / Diagnóstico */}
              <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-2xl p-5 flex items-center justify-between flex-wrap gap-4 shadow-2xs">
                <div className="flex items-center gap-3.5">
                  <div className="p-3 bg-primary text-white rounded-xl shadow-sm">
                    <ClipboardCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-foreground uppercase tracking-tight flex items-center gap-2">
                      Ficha Digital de Inspeção & Checklist (Opcional)
                      {selectedOS.diagnosticoChecklist && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {selectedOS.diagnosticoChecklist.finalizado ? 'Finalizado' : 'Em Rascunho'}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {selectedOS.diagnosticoChecklist
                        ? `Diagnóstico realizado (${selectedOS.diagnosticoChecklist.templateNome}): ${selectedOS.diagnosticoChecklist.itens.length} itens inspecionados.`
                        : 'Realize uma inspeção rápida multiponto (suspensão, freios, fluidos, motor) para diagnóstico operacional.'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowChecklistModal(true)}
                  className="px-5 py-2.5 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md flex items-center gap-2 shrink-0"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {selectedOS.diagnosticoChecklist ? 'Abrir / Editar Checklist' : 'Iniciar Checklist de Inspeção'}
                </button>
              </div>

              {selectedOS.diagnosticoChecklist?.recomendacoes && selectedOS.diagnosticoChecklist.recomendacoes.length > 0 && (
                <OSChecklistRecommendations
                  recomendacoes={selectedOS.diagnosticoChecklist.recomendacoes}
                  os={selectedOS}
                  onUpdateOS={handleUpdateOS}
                  onNavigateToCotacao={() => setOsTab('cotacao')}
                />
              )}

              <DiagnosisForm 
                problemaInformado={checkIn?.descricaoProblema || ''} 
                problemaConstatado={selectedOS.descricaoDiagnostico || ''} 
                servicoExecutado={selectedOS.observacoes || ''} 
                prioridade={selectedOS.prioridade || 'normal'}
                tipoOS={currentTipoOS}
                onChangeConstatado={(v) => handleUpdateOS(selectedOS.id, { descricaoDiagnostico: v })} 
                onChangeExecutado={(v) => handleUpdateOS(selectedOS.id, { observacoes: v })} 
                onChangePrioridade={(v) => handleUpdateOS(selectedOS.id, { prioridade: v })}
                onChangeTipoOS={(v) => handleUpdateOS(selectedOS.id, { tipoOS: v })}
              />
            </div>
          )}

          {osTab === 'cotacao' && (
            <OSCotacaoTab
              buscaItem={buscaItem}
              setBuscaItem={setBuscaItem}
              showSugestoes={showSugestoes}
              setShowSugestoes={setShowSugestoes}
              setShowScanner={setShowScanner}
              sugestoesItems={sugestoesItems}
              itemQualidade={itemQualidade}
              setItemQualidade={setItemQualidade}
              itemQtd={itemQtd}
              setItemQtd={setItemQtd}
              addItemOS={addItemOS}
              selectedOS={selectedOS}
              updateItemValue={updateItemValue}
              handleUpdateOS={handleUpdateOS}
              totalOS={totalOS}
              onGenerateProposal={() => setOsTab('proposta')}
              qualidadeOpts={QUALIDADE_OPTS}
            />
          )}

          {osTab === 'proposta' && (
            <ProposalDocument 
              os={selectedOS} 
              proposta={{ 
                id: 'prop-1', 
                ordemServicoId: selectedOS.id, 
                itensPecas: selectedOS.itens.filter(i => i.tipo === 'peca').map(i => ({...i, valorFinal: i.valorUnitario || 0})), 
                itensServicos: selectedOS.itens.filter(i => i.tipo !== 'peca').map(i => ({...i, valorFinal: i.valorUnitario || 0})), 
                valorTotal: totalOS, 
                dataCriacao: selectedOS.dataCriacao 
              } as Proposta} 
              cliente={cliente} 
              carro={carro} 
              onClose={() => setOsTab('resumo')} 
            />
          )}

          {osTab === 'planejamento' && (
            <OSTimeAuditTab
              currentTipoOS={currentTipoOS}
              auditStats={auditStats}
              selectedOS={selectedOS}
              workflowStages={data.workflowStages}
            />
          )}

          {osTab === 'entrega' && (
            <div className="space-y-6">
              <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm flex flex-col items-center gap-6 py-4">
                <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                  <HeartHandshake className="w-5 h-5 text-primary" /> Satisfação
                </h3>
                <div className="flex gap-4">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button 
                      key={star} 
                      onClick={() => handleUpdateOS(selectedOS.id, { nps: star })} 
                      className={`p-5 rounded-[1.5rem] border-2 transition-all ${ (selectedOS.nps || 0) >= star ? 'bg-amber-500 border-amber-500 text-white' : 'bg-secondary'}`}
                    >
                      <Star className={`w-8 h-8 ${ (selectedOS.nps || 0) >= star ? 'fill-current' : '' }`} />
                    </button>
                  ))}
                </div>
              </div>
              <DeliveryReport 
                os={selectedOS} 
                cliente={cliente} 
                carro={carro} 
                checkIn={checkIn} 
                mecanico={data.usuarios.find(u => u.id === selectedOS.mecanicoId)}
                onClose={() => setOsTab('resumo')} 
              />
            </div>
          )}
        </div>

        {showChecklistModal && selectedOS && (
          <OSChecklistModal
            os={selectedOS}
            onClose={() => setShowChecklistModal(false)}
          />
        )}
      </div>
    );
  }

  return (
    <>
      {showCheckIn && (
        <div className="fixed inset-0 z-50 bg-background overflow-y-auto p-10 animate-in fade-in">
          <button onClick={() => setShowCheckIn(false)} className="absolute top-6 right-6 p-3 bg-secondary rounded-2xl z-50 hover:bg-secondary/80 transition-colors">
            <X className="w-6 h-6" />
          </button>
          <CheckInForm onComplete={() => { setShowCheckIn(false); setBusca(''); }} />
        </div>
      )}

      <OSListView
        busca={busca}
        setBusca={setBusca}
        setShowCheckIn={setShowCheckIn}
        ordensList={ordensList}
        clientes={data.clientes}
        carros={data.carros}
        workflowStages={data.workflowStages}
        onSelectOS={(id) => navigate(`/checkin?os=${id}`)}
      />
    </>
  );
};

export default CheckInPage;
