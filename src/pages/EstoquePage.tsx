import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Package, Search, ArrowUpRight, ArrowDownRight, AlertTriangle, 
  History, Plus, BarChart3, ShoppingCart, Filter,
  DollarSign, Calendar, ChevronRight, Award, ScanBarcode, Loader2,
  Layers, Tag, Info, ShoppingBag, CheckCircle2, Truck, FileText, Send, ClipboardCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { ProdutoModal } from '@/components/cadastros/ProdutoModal';
import { PedidoCompraModal } from '@/components/cadastros/PedidoCompraModal';
import { ConferenciaEntradaModal } from '@/components/cadastros/ConferenciaEntradaModal';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { BarcodeScanner } from '@/components/ui/BarcodeScanner';
import { ExternalLookupService } from '@/services/ExternalLookupService';
import type { Produto, PedidoCompra } from '@/types/mecanicaflow';

type Tab = 'posicao' | 'pedidos' | 'alertas';

const lookupService = new ExternalLookupService();

const EstoquePage = () => {
  const { data, setData } = useApp();
  const [tab, setTab] = useState<Tab>('posicao');
  const [busca, setBusca] = useState('');
  
  const [showProdutoModal, setShowProdutoModal] = useState(false);
  const [selectedProduto, setSelectedProduto] = useState<Produto | undefined>(undefined);
  
  const [showPedidoModal, setShowPedidoModal] = useState(false);
  const [selectedPedido, setSelectedPedido] = useState<PedidoCompra | undefined>(undefined);
  
  const [showConferenciaModal, setShowConferenciaModal] = useState(false);
  const [pedidoParaConferir, setPedidoParaConferir] = useState<PedidoCompra | null>(null);

  const [showScanner, setShowScanner] = useState(false);

  const produtosFiltrados = useMemo(() => {
    return data.produtos.filter(p => 
      p.nome.toLowerCase().includes(busca.toLowerCase()) || 
      p.sku?.toLowerCase().includes(busca.toLowerCase()) ||
      p.codigo?.toLowerCase().includes(busca.toLowerCase())
    ).sort((a, b) => a.nome.localeCompare(b.nome));
  }, [data.produtos, busca]);

  const produtosAlerta = useMemo(() => {
    return data.produtos.filter(p => p.ativo && p.estoque <= p.estoqueMinimo);
  }, [data.produtos]);

  const pedidosAbertos = useMemo(() => {
    return (data.pedidosCompra || []).filter(p => p.status === 'enviado' || p.status === 'recebido_parcial')
      .sort((a, b) => b.numero - a.numero);
  }, [data.pedidosCompra]);

  const handleBarcodeScan = async (code: string) => {
    setShowScanner(false);
    const local = data.produtos.find(p => p.sku === code || p.codigo === code);
    if (local) {
      setSelectedProduto(local);
      setShowProdutoModal(true);
    } else {
      setSelectedProduto({ sku: code } as Produto);
      setShowProdutoModal(true);
    }
  };

  const handleSaveProduto = (produtoData: Omit<Produto, 'id'>) => {
    const isEditing = !!selectedProduto?.id;
    const id = isEditing ? selectedProduto!.id : crypto.randomUUID();
    const record = { id, ...produtoData } as Produto;
    setData(prev => ({
      ...prev,
      produtos: isEditing ? prev.produtos.map(p => p.id === id ? record : p) : [...prev.produtos, record]
    }));
    toast.success(isEditing ? 'Produto atualizado!' : 'Produto cadastrado!');
    setShowProdutoModal(false);
    setSelectedProduto(undefined);
  };

  const valorTotalEstoque = useMemo(() => {
    return data.produtos.reduce((s, p) => s + (p.estoque * p.precoCusto), 0);
  }, [data.produtos]);

  return (
    <div className="max-w-6xl mx-auto">
      {showScanner && <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setShowScanner(false)} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <Package className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Suprimentos & Estoque</h1>
            <p className="text-sm text-muted-foreground">Gestão de compras, peças e reposição</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => { setSelectedPedido(undefined); setShowPedidoModal(true); }}
            className="touch-button flex items-center gap-2 px-4 py-2.5 bg-secondary text-foreground rounded-xl font-bold text-sm hover:bg-secondary/80"
          >
            <Send className="w-4 h-4" /> Novo Pedido
          </button>
          <button 
            onClick={() => { setSelectedProduto(undefined); setShowProdutoModal(true); }}
            className="touch-button flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:opacity-90 shadow-lg shadow-primary/20"
          >
            <Plus className="w-4 h-4" /> Novo Produto
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">Valor em Estoque</p>
          <p className="text-xl font-black font-mono text-foreground">R$ {valorTotalEstoque.toLocaleString()}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">Pedidos em Aberto</p>
          <p className="text-xl font-black font-mono text-primary">{pedidosAbertos.length}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">Abaixo do Mínimo</p>
          <p className="text-xl font-black font-mono text-status-danger">{produtosAlerta.length}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">Itens Cadastrados</p>
          <p className="text-xl font-black font-mono text-foreground">{data.produtos.length}</p>
        </div>
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-6 overflow-x-auto">
        {[
          { key: 'posicao', label: 'Inventário', icon: Package },
          { key: 'pedidos', label: 'Pedidos / Conferência', icon: Truck },
          { key: 'alertas', label: 'Reposição', icon: AlertTriangle },
        ].map(t => (
          <button key={t.key} onClick={() => setTab(t.key as Tab)}
            className={`touch-button flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
              tab === t.key ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}>
            <t.icon className="w-4 h-4" /> {t.label}
            {t.key === 'alertas' && produtosAlerta.length > 0 && (
              <span className="ml-1.5 w-4 h-4 bg-status-danger text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {produtosAlerta.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'posicao' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Buscar por nome, SKU ou código..." 
                value={busca} 
                onChange={e => setBusca(e.target.value)}
                className="w-full pl-10 pr-12 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" 
              />
              <button 
                onClick={() => setShowScanner(true)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors"
              >
                <ScanBarcode className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {produtosFiltrados.map(p => (
              <div key={p.id} onClick={() => { setSelectedProduto(p); setShowProdutoModal(true); }}
                className="bg-card border border-border rounded-xl p-4 flex items-center gap-4 hover:border-primary/50 transition-all cursor-pointer group">
                <div className="w-14 h-14 rounded-xl bg-secondary flex items-center justify-center overflow-hidden flex-shrink-0 border border-border">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.nome} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-6 h-6 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-foreground truncate">{p.nome}</h3>
                    {p.estoque <= p.estoqueMinimo && <span className="status-badge text-[8px] bg-status-danger/20 text-status-danger">Reposição</span>}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground uppercase font-bold">
                    <span className="flex items-center gap-1"><Layers className="w-3 h-3" /> {p.grupo || 'Sem Grupo'}</span>
                    <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {p.categoria}</span>
                    <span className="font-mono text-primary">SKU: {p.sku || p.codigo}</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-black text-foreground">{p.estoque} {p.unidade}</p>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold">R$ {p.precoCusto.toFixed(2)} un.</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'pedidos' && (
        <div className="space-y-3">
          {pedidosAbertos.map(p => {
            const fornecedor = data.fornecedores.find(f => f.id === p.fornecedorId);
            return (
              <div key={p.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4 group hover:border-primary/30 transition-all">
                <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-foreground truncate">Pedido #{p.numero} — {fornecedor?.nome}</h3>
                    <span className={`status-badge text-[9px] ${p.status === 'enviado' ? 'bg-status-info/20 text-status-info' : 'bg-status-warning/20 text-status-warning'}`}>
                      {p.status === 'enviado' ? 'ENVIADO' : 'RECEBIDO PARCIAL'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-3">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(p.dataPedido).toLocaleDateString('pt-BR')}</span>
                    <span className="flex items-center gap-1"><Package className="w-3 h-3" /> {p.itens.length} item(ns)</span>
                    <span className="font-bold text-foreground">R$ {p.valorTotal.toFixed(2)}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => { setSelectedPedido(p); setShowPedidoModal(true); }}
                    className="p-2 hover:bg-secondary rounded-lg text-muted-foreground"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => { setPedidoParaConferir(p); setShowConferenciaModal(true); }}
                    className="touch-button flex items-center gap-2 px-4 py-2 bg-status-success text-white rounded-xl font-bold text-xs hover:opacity-90"
                  >
                    <ClipboardCheck className="w-4 h-4" /> Conferir Entrada
                  </button>
                </div>
              </div>
            );
          })}
          {pedidosAbertos.length === 0 && (
            <div className="text-center py-20 bg-card border border-border border-dashed rounded-2xl">
              <Truck className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-20" />
              <p className="text-muted-foreground">Nenhum pedido em aberto.</p>
              <button onClick={() => { setSelectedPedido(undefined); setShowPedidoModal(true); }} className="mt-4 text-sm font-bold text-primary hover:underline">Criar novo pedido de compra</button>
            </div>
          )}
        </div>
      )}

      {tab === 'alertas' && (
        <div className="space-y-4">
          <div className="bg-status-danger/5 border border-status-danger/20 p-4 rounded-xl flex gap-3 mb-4">
            <AlertTriangle className="w-5 h-5 text-status-danger flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-status-danger">Sugestão de Reposição</p>
              <p className="text-xs text-status-danger/80">Os itens abaixo estão com estoque crítico. Você pode criar um pedido de compra puxando todos esses itens automaticamente.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {produtosAlerta.map(p => (
              <div key={p.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-status-danger/10 flex items-center justify-center flex-shrink-0">
                  <Package className="w-6 h-6 text-status-danger" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-foreground truncate">{p.nome}</h3>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold">Mínimo: {p.estoqueMinimo} | Atual: <span className="text-status-danger">{p.estoque}</span></p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Sugestão Compra</p>
                  <p className="text-sm font-black text-primary">{(p.estoqueMaximo || p.estoqueMinimo * 2) - p.estoque} un.</p>
                </div>
              </div>
            ))}
          </div>
          {produtosAlerta.length > 0 && (
            <div className="flex justify-center pt-4">
              <button onClick={() => { setSelectedPedido(undefined); setShowPedidoModal(true); }} className="touch-button flex items-center gap-2 px-8 py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg">
                <Plus className="w-5 h-5" /> Criar Pedido com Sugestões
              </button>
            </div>
          )}
        </div>
      )}

      {showProdutoModal && <ProdutoModal produto={selectedProduto} onSave={handleSaveProduto} onClose={() => { setShowProdutoModal(false); setSelectedProduto(undefined); }} />}
      {showPedidoModal && <PedidoCompraModal pedido={selectedPedido} onClose={() => { setShowPedidoModal(false); setSelectedPedido(undefined); }} />}
      {showConferenciaModal && pedidoParaConferir && <ConferenciaEntradaModal pedido={pedidoParaConferir} onClose={() => { setShowConferenciaModal(false); setPedidoParaConferir(null); }} />}
    </div>
  );
};

export default EstoquePage;