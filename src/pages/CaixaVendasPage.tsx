"use client";

import { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useSearchParams } from 'react-router-dom';
import {
  DollarSign, ShoppingCart, FileText, Receipt, TrendingDown
} from 'lucide-react';
import { toast } from 'sonner';
import type { FormaPagamento, OrdemServico, Venda, Cliente, StatusVenda } from '@/types/mecanicaflow';
import { BarcodeScanner } from '@/components/ui/BarcodeScanner';
import { ExternalLookupService } from '@/services/ExternalLookupService';
import { ReceiptDocument } from '@/components/financeiro/ReceiptDocument';
import { AccountsPayableTab } from '@/components/financeiro/AccountsPayableTab';

import { PDVProductsCatalog } from '@/components/caixa/PDVProductsCatalog';
import { PDVCartPanel, type ItemCarrinho } from '@/components/caixa/PDVCartPanel';
import { OSOpenToBillList } from '@/components/caixa/OSOpenToBillList';
import { FluxoCaixaTab } from '@/components/caixa/FluxoCaixaTab';
import { PixPaymentModal } from '@/components/caixa/PixPaymentModal';

const lookupService = new ExternalLookupService();

const CaixaVendasPage = () => {
  const { data, setData } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const osIdUrl = searchParams.get('osId');

  const [tab, setTab] = useState<'pdv' | 'os_abertas' | 'fluxo' | 'despesas'>('pdv');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [buscaProduto, setBuscaProduto] = useState('');
  const [buscaFluxo, setBuscaFluxo] = useState('');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [selectedClienteId, setSelectedClienteId] = useState<string>('');
  
  const [dataFiltro, setDataFiltro] = useState(new Date().toISOString().split('T')[0]);
  const [filtroTipoFluxo, setFiltroTipoFluxo] = useState<'receitas' | 'despesas' | null>(null);
  
  const [desconto, setDesconto] = useState<number>(0);
  const [tipoDesconto, setTipoDesconto] = useState<'valor' | 'porcentagem'>('valor');
  
  const [parcelas, setParcelas] = useState(1);
  const [taxaCartao, setTaxaCartao] = useState<number>(0);
  const [valorRecebido, setValorRecebido] = useState<number>(0);
  
  const [showScanner, setShowScanner] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showPixModal, setShowPixModal] = useState(false);
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [activeOSId, setActiveOSId] = useState<string | null>(null);
  
  const [lastVenda, setLastVenda] = useState<Venda | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  const [quickClient, setQuickClient] = useState({ nome: '', telefone: '', endereco: '' });
  const [quantidadesCards, setQuantidadesCards] = useState<Record<string, number>>({});

  // Efeito para carregar OS via URL (Gatilho do CRM)
  useEffect(() => {
    if (osIdUrl) {
      const os = data.ordensServico.find(o => o.id === osIdUrl);
      if (os) {
        carregarOS(os);
        setSearchParams({});
      }
    }
  }, [osIdUrl, data.ordensServico, setSearchParams]);

  const subtotal = useMemo(() => carrinho.reduce((s, i) => s + i.qtd * i.preco, 0), [carrinho]);
  
  const valorDesconto = useMemo(() => {
    if (tipoDesconto === 'valor') return desconto;
    return (subtotal * desconto) / 100;
  }, [subtotal, desconto, tipoDesconto]);

  const totalBase = Math.max(0, subtotal - valorDesconto);
  
  const totalFinal = useMemo(() => {
    if (formaPagamento === 'credito' && taxaCartao > 0) {
      return totalBase * (1 + taxaCartao / 100);
    }
    return totalBase;
  }, [totalBase, formaPagamento, taxaCartao]);

  const troco = useMemo(() => {
    if (formaPagamento === 'dinheiro' && valorRecebido > totalFinal) {
      return valorRecebido - totalFinal;
    }
    return 0;
  }, [formaPagamento, valorRecebido, totalFinal]);

  const pixPayload = useMemo(() => {
    const chave = data.oficinaConfig?.pixChave || '00000000000';
    const nome = (data.oficinaConfig?.pixNome || 'OFICINA').substring(0, 25).toUpperCase();
    const cidade = (data.oficinaConfig?.pixCidade || 'CIDADE').substring(0, 15).toUpperCase();
    const valor = totalFinal.toFixed(2);
    return `00020126360014BR.GOV.BCB.PIX0114${chave}520400005303986540${valor}5802BR59${String(nome.length).padStart(2, '0')}${nome}60${String(cidade.length).padStart(2, '0')}${cidade}62070503***6304`;
  }, [data.oficinaConfig, totalFinal]);

  const carregarOS = (os: OrdemServico) => {
    setCarrinho(os.itens.map(i => ({ id: i.id, nome: i.descricao, qtd: i.quantidade, preco: i.valorUnitario, tipo: i.tipo })));
    setActiveOSId(os.id);
    setSelectedClienteId(os.clienteId);
    setTab('pdv');
    toast.info(`OS #${os.numero} carregada no PDV.`);
  };

  const handleBarcodeScan = async (code: string) => {
    setShowScanner(false);
    const local = data.produtos.find(p => p.codigo === code);
    if (local) {
      adicionarAoCarrinho(local, 1);
      toast.success(`Produto encontrado: ${local.nome}`);
      return;
    }
    setIsSearching(true);
    try {
      const external = await lookupService.lookup(code, data.oficinaConfig);
      if (external) {
        toast.success(`Encontrado: ${external.name}`);
        setBuscaProduto(external.name);
      } else {
        toast.error("Não encontrado.");
        setBuscaProduto(code);
      }
    } finally {
      setIsSearching(false);
    }
  };

  const updateQtdCarrinho = (id: string, delta: number) => {
    setCarrinho(prev => prev.map(item => {
      if (item.id === id) {
        const novaQtd = Math.max(1, item.qtd + delta);
        return { ...item, qtd: novaQtd };
      }
      return item;
    }));
  };

  const updateQtdCard = (id: string, delta: number) => {
    setQuantidadesCards(prev => ({
      ...prev,
      [id]: Math.max(1, (prev[id] || 1) + delta)
    }));
  };

  const adicionarAoCarrinho = (p: { id: string; nome: string; precoVenda?: number; valorUnitario?: number; tipo?: string }, qtdManual?: number) => {
    const qtd = qtdManual || quantidadesCards[p.id] || 1;
    setCarrinho(prev => {
      const exists = prev.find(i => i.id === p.id);
      if (exists) return prev.map(i => i.id === p.id ? { ...i, qtd: i.qtd + qtd } : i);
      return [...prev, { id: p.id, nome: p.nome, qtd, preco: p.precoVenda || p.valorUnitario || 0, tipo: p.tipo || 'peca' }];
    });
    setQuantidadesCards(prev => ({ ...prev, [p.id]: 1 }));
    toast.success(`${qtd}x ${p.nome} adicionado.`);
  };

  const handleSaveQuickClient = () => {
    if (!quickClient.nome || !quickClient.telefone) {
      toast.error("Nome e Telefone são obrigatórios.");
      return;
    }
    const newId = crypto.randomUUID();
    const novoCliente: Cliente = {
      id: newId,
      nome: quickClient.nome,
      telefone: quickClient.telefone,
      endereco: quickClient.endereco,
      criadoEm: new Date().toISOString()
    };

    setData(prev => ({
      ...prev,
      clientes: [...prev.clientes, novoCliente]
    }));

    setSelectedClienteId(newId);
    setShowQuickClient(false);
    setQuickClient({ nome: '', telefone: '', endereco: '' });
    toast.success("Cliente cadastrado e selecionado!");
  };

  const finalizarVenda = () => {
    if (carrinho.length === 0) return;

    const novaVenda: Venda = {
      id: crypto.randomUUID(),
      tipo: activeOSId ? 'ordem_servico' : 'balcao',
      status: 'paga',
      ordemServicoId: activeOSId || undefined,
      clienteId: selectedClienteId || undefined,
      itens: carrinho.map(i => ({ id: i.id, descricao: i.nome, quantidade: i.qtd, valorUnitario: i.preco, tipo: i.tipo })),
      valorTotal: totalFinal,
      desconto: valorDesconto,
      formaPagamento,
      dataVenda: new Date().toISOString(),
      valorRecebido: formaPagamento === 'dinheiro' ? valorRecebido : undefined,
      troco: formaPagamento === 'dinheiro' ? troco : undefined,
      parcelas: formaPagamento === 'credito' ? parcelas : undefined,
    };

    const movimentacao = {
      id: crypto.randomUUID(),
      tipo: 'entrada' as const,
      status: 'realizado' as const,
      descricao: activeOSId ? `Faturamento OS #${data.ordensServico.find(o => o.id === activeOSId)?.numero}` : 'Venda de Balcão',
      valor: totalFinal,
      data: new Date().toISOString().split('T')[0],
      formaPagamento,
      categoria: activeOSId ? 'Serviços' : 'Venda de Peças',
      referencia: novaVenda.id
    };

    const pontosGanhos = Math.floor(totalFinal);

    setData(prev => ({
      ...prev,
      vendas: [...prev.vendas, novaVenda],
      movimentacoesCaixa: [...prev.movimentacoesCaixa, movimentacao],
      ordensServico: activeOSId 
        ? prev.ordensServico.map(os => os.id === activeOSId ? { ...os, statusId: 'wf_finalizado', dataFinalizacao: new Date().toISOString() } : os)
        : prev.ordensServico,
      clientes: selectedClienteId 
        ? prev.clientes.map(c => c.id === selectedClienteId ? { ...c, pontosFidelidade: (c.pontosFidelidade || 0) + pontosGanhos } : c)
        : prev.clientes,
      produtos: prev.produtos.map(p => {
        const itemNoCarrinho = carrinho.find(c => c.id === p.id);
        return itemNoCarrinho ? { ...p, estoque: p.estoque - itemNoCarrinho.qtd } : p;
      })
    }));

    setLastVenda(novaVenda);
    setShowReceipt(true);
    
    toast.success(`Venda finalizada! Cliente ganhou ${pontosGanhos} pontos.`);
    if (formaPagamento === 'pix') setShowPixModal(true);
    
    setCarrinho([]);
    setDesconto(0);
    setTaxaCartao(0);
    setParcelas(1);
    setValorRecebido(0);
    setActiveOSId(null);
    setSelectedClienteId('');
  };

  const alterarStatusVenda = (vendaId: string, novoStatus: StatusVenda) => {
    const venda = data.vendas.find(v => v.id === vendaId);
    if (!venda) return;

    setData(prev => {
      let novosProdutos = [...prev.produtos];
      const novasMovimentacoes = [...prev.movimentacoesCaixa];

      if (novoStatus === 'cancelada' || novoStatus === 'devolvida') {
        venda.itens.forEach(item => {
          if (item.tipo === 'peca') {
            novosProdutos = novosProdutos.map(p => 
              p.nome === item.descricao ? { ...p, estoque: p.estoque + item.quantidade } : p
            );
          }
        });

        novasMovimentacoes.push({
          id: crypto.randomUUID(),
          tipo: 'saida',
          status: 'realizado',
          descricao: `Estorno: ${novoStatus.toUpperCase()} - Venda #${venda.id.substring(0,8)}`,
          valor: venda.valorTotal,
          data: new Date().toISOString().split('T')[0],
          categoria: 'Estornos',
          referencia: venda.id
        });
      }

      return {
        ...prev,
        vendas: prev.vendas.map(v => v.id === vendaId ? { ...v, status: novoStatus } : v),
        produtos: novosProdutos,
        movimentacoesCaixa: novasMovimentacoes
      };
    });

    toast.success(`Venda marcada como ${novoStatus.toUpperCase()}`);
  };

  const produtosFiltrados = data.produtos.filter(p => 
    p.ativo && (p.nome.toLowerCase().includes(buscaProduto.toLowerCase()) || p.codigo?.includes(buscaProduto))
  );

  const movimentacoesDia = useMemo(() => {
    // 1. Receitas de Vendas
    const receitas = (data.vendas || [])
      .filter(v => {
        const dStr = (v.dataVenda || (v as unknown as { data?: string }).data || '').slice(0, 10);
        return dStr === dataFiltro;
      })
      .map(v => ({
        id: v.id,
        tipo: 'receita' as const,
        hora: v.dataVenda ? new Date(v.dataVenda).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '12:00',
        descricao: v.tipo === 'ordem_servico' ? `OS #${data.ordensServico?.find(o => o.id === v.ordemServicoId)?.numero}` : 'Venda Balcão',
        cliente: data.clientes?.find(c => c.id === v.clienteId)?.nome || v.clienteNome || 'Consumidor Final',
        valor: Math.abs(v.valorTotal || 0),
        forma: v.formaPagamento || 'pix',
        status: v.pago || v.status === 'concluido' || v.status === 'faturado' || v.status === 'paga' ? 'paga' : 'pendente',
        sourceType: 'venda'
      }));

    // 2. Despesas / Lançar Contas
    const despesas = (data.despesas || [])
      .filter(d => {
        const dStr = (d.dataPagamento || d.dataVencimento || (d as unknown as { createdAt?: string }).createdAt || '').slice(0, 10);
        return dStr === dataFiltro;
      })
      .map(d => ({
        id: d.id,
        tipo: 'despesa' as const,
        hora: d.dataPagamento ? new Date(d.dataPagamento).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--',
        descricao: d.descricao || 'Despesa Operacional',
        cliente: d.fornecedor || d.favorecido || d.categoria || 'Fornecedor',
        valor: Math.abs(d.valor || 0),
        forma: d.formaPagamento || 'dinheiro',
        status: d.pago ? 'paga' : 'pendente',
        sourceType: 'despesa'
      }));

    // 3. Movimentações de Caixa diretas
    const movs = (data.movimentacoesCaixa || [])
      .filter(m => {
        if (m.id?.startsWith('desp_') || m.id?.startsWith('venda_')) return false;
        const dStr = (m.data || '').slice(0, 10);
        return dStr === dataFiltro;
      })
      .map(m => {
        const isEntrada = m.tipo === 'entrada';
        return {
          id: m.id,
          tipo: (isEntrada ? 'receita' : 'despesa') as 'receita' | 'despesa',
          hora: '12:00',
          descricao: m.descricao || 'Movimentação Bancária/Caixa',
          cliente: m.responsavel || m.banco || 'Lançamento',
          valor: Math.abs(m.valor || 0),
          forma: m.formaPagamento || 'pix',
          status: m.status === 'confirmado' || m.status === 'realizado' ? 'paga' : 'pendente',
          sourceType: 'movimentacao'
        };
      });

    // 4. Ordens de Serviço a Faturar
    const osParaFaturar = (data.ordensServico || [])
      .filter(o => {
        const isFaturar = o.statusId === 'faturar' || o.statusId === 'faturado' || o.statusId === 'concluido' || o.statusId === 'st5';
        if (!isFaturar) return false;
        const oDate = (o.dataAbertura || '').slice(0, 10);
        const jaEmVendas = (data.vendas || []).some(v => v.ordemServicoId === o.id);
        return !jaEmVendas && oDate === dataFiltro;
      })
      .map(o => {
        const cli = data.clientes?.find(c => c.id === o.clienteId);
        const total = o.itens?.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0) || 0;
        return {
          id: o.id,
          tipo: 'receita' as const,
          hora: '10:00',
          descricao: `OS #${o.numero} p/ Faturar`,
          cliente: cli?.nome || 'Cliente OS',
          valor: Math.abs(total),
          forma: 'A faturar',
          status: 'pendente',
          sourceType: 'ordem_servico'
        };
      });

    let unificado = [...receitas, ...despesas, ...movs, ...osParaFaturar].sort((a, b) => b.hora.localeCompare(a.hora));

    if (filtroTipoFluxo === 'receitas') unificado = unificado.filter(m => m.tipo === 'receita');
    if (filtroTipoFluxo === 'despesas') unificado = unificado.filter(m => m.tipo === 'despesa');

    if (buscaFluxo.trim()) {
      const termo = buscaFluxo.toLowerCase();
      unificado = unificado.filter(m => 
        m.descricao.toLowerCase().includes(termo) || 
        m.cliente.toLowerCase().includes(termo)
      );
    }

    return unificado;
  }, [data.vendas, data.despesas, data.movimentacoesCaixa, data.ordensServico, data.clientes, dataFiltro, filtroTipoFluxo, buscaFluxo]);

  const totaisDia = useMemo(() => {
    let ent = 0;
    let sai = 0;

    movimentacoesDia.forEach(m => {
      if (m.tipo === 'receita') {
        ent += m.valor;
      } else {
        sai += m.valor;
      }
    });

    return { entradas: ent, saidas: sai, saldo: ent - sai };
  }, [movimentacoesDia]);

  if (showReceipt && lastVenda) {
    return (
      <ReceiptDocument 
        venda={lastVenda} 
        cliente={data.clientes.find(c => c.id === lastVenda.clienteId)} 
        onClose={() => { setShowReceipt(false); setLastVenda(null); }} 
      />
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto pb-8 min-h-[calc(100vh-120px)] flex flex-col">
      {showScanner && <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setShowScanner(false)} />}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4 print:hidden shrink-0">
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
            <DollarSign className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-base font-black text-foreground tracking-tight">Caixa e Vendas</h1>
            <p className="text-[10px] text-muted-foreground">Venda, faturamento e controle</p>
          </div>
        </div>

        <div className="flex-1 flex justify-center">
          <div className="flex items-center bg-secondary/50 p-0.5 rounded-lg border border-border overflow-x-auto max-w-full">
            {[
              { key: 'pdv', label: 'Vendas', icon: ShoppingCart },
              { key: 'despesas', label: 'Lançar Conta', icon: TrendingDown },
              { key: 'os_abertas', label: 'Faturar OS', icon: FileText },
              { key: 'fluxo', label: 'Lançamentos', icon: Receipt },
            ].map(t => (
              <button 
                key={t.key} 
                onClick={() => setTab(t.key as 'pdv' | 'os_abertas' | 'fluxo' | 'despesas')} 
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[11px] font-bold transition-all whitespace-nowrap ${
                  tab === t.key 
                    ? 'bg-card text-foreground shadow-sm' 
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden lg:block min-w-[200px]"></div>
      </div>

      <div className="flex-1">
        {tab === 'pdv' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 print:hidden">
            <PDVProductsCatalog
              produtosFiltrados={produtosFiltrados}
              buscaProduto={buscaProduto}
              setBuscaProduto={setBuscaProduto}
              viewMode={viewMode}
              setViewMode={setViewMode}
              quantidadesCards={quantidadesCards}
              updateQtdCard={updateQtdCard}
              adicionarAoCarrinho={adicionarAoCarrinho}
            />

            <PDVCartPanel
              carrinho={carrinho}
              setCarrinho={setCarrinho}
              updateQtdCarrinho={updateQtdCarrinho}
              selectedClienteId={selectedClienteId}
              setSelectedClienteId={setSelectedClienteId}
              clientes={data.clientes}
              showQuickClient={showQuickClient}
              setShowQuickClient={setShowQuickClient}
              quickClient={quickClient}
              setQuickClient={setQuickClient}
              handleSaveQuickClient={handleSaveQuickClient}
              formaPagamento={formaPagamento}
              setFormaPagamento={setFormaPagamento}
              parcelas={parcelas}
              setParcelas={setParcelas}
              taxaCartao={taxaCartao}
              setTaxaCartao={setTaxaCartao}
              valorRecebido={valorRecebido}
              setValorRecebido={setValorRecebido}
              troco={troco}
              tipoDesconto={tipoDesconto}
              setTipoDesconto={setTipoDesconto}
              desconto={desconto}
              setDesconto={setDesconto}
              subtotal={subtotal}
              totalBase={totalBase}
              totalFinal={totalFinal}
              finalizarVenda={finalizarVenda}
              setShowScanner={setShowScanner}
              isSearching={isSearching}
            />
          </div>
        )}

        {tab === 'despesas' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 pb-4">
            <AccountsPayableTab />
          </div>
        )}

        {tab === 'os_abertas' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 pb-4">
            <OSOpenToBillList
              ordensServico={data.ordensServico}
              clientes={data.clientes}
              onCarregarOS={carregarOS}
            />
          </div>
        )}

        {tab === 'fluxo' && (
          <FluxoCaixaTab
            dataFiltro={dataFiltro}
            setDataFiltro={setDataFiltro}
            buscaFluxo={buscaFluxo}
            setBuscaFluxo={setBuscaFluxo}
            filtroTipoFluxo={filtroTipoFluxo}
            setFiltroTipoFluxo={setFiltroTipoFluxo}
            movimentacoesDia={movimentacoesDia}
            totaisDia={totaisDia}
            vendas={data.vendas}
            setLastVenda={setLastVenda}
            setShowReceipt={setShowReceipt}
            alterarStatusVenda={alterarStatusVenda}
            setData={setData}
          />
        )}
      </div>

      {showPixModal && (
        <PixPaymentModal
          totalFinal={totalFinal}
          pixPayload={pixPayload}
          onClose={() => setShowPixModal(false)}
        />
      )}
    </div>
  );
};

export default CaixaVendasPage;
