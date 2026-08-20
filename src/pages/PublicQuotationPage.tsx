import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { 
  FileSpreadsheet, CheckCircle2, Sparkles, TrendingDown, 
  DollarSign, Check, Wrench, ArrowLeft, ShieldCheck, Building2, User
} from 'lucide-react';
import { toast } from 'sonner';
import type { ItemOS, OrdemServico } from '@/types/mecanicaflow';

export default function PublicQuotationPage() {
  const { osId } = useParams<{ osId: string }>();
  const navigate = useNavigate();
  const { data, setData } = useApp();

  const [estrategia, setEstrategia] = useState<'rateio' | 'melhor_total' | 'manual'>('rateio');
  const [selecaoManual, setSelecaoManual] = useState<Record<string, string>>({});
  const [isFinalized, setIsFinalized] = useState(false);

  // Localizar OS
  const os = useMemo(() => {
    return (data.ordensServico || []).find(o => o.id === osId || String(o.numero) === osId);
  }, [data.ordensServico, osId]);

  const cliente = useMemo(() => {
    if (!os) return undefined;
    return (data.clientes || []).find(c => c.id === os.clienteId);
  }, [data.clientes, os]);

  const carro = useMemo(() => {
    if (!os) return undefined;
    return (data.veiculos || []).find(v => v.id === os.carroId);
  }, [data.veiculos, os]);

  const pecaItens = useMemo(() => {
    if (!os) return [];
    return (os.itens || []).filter(i => i.tipo === 'peca');
  }, [os]);

  // Fornecedores da cotação
  const fornecedores = useMemo(() => {
    const list: { id: string; nome: string; fone?: string }[] = [];
    const ids = new Set<string>();

    if (os?.cotacoesFornecedores && os.cotacoesFornecedores.length > 0) {
      os.cotacoesFornecedores.forEach(c => {
        if (!ids.has(c.fornecedorId)) {
          ids.add(c.fornecedorId);
          list.push({
            id: c.fornecedorId,
            nome: c.fornecedorNome || 'Autopeças',
            fone: c.fornecedorTelefone
          });
        }
      });
    }

    if (list.length === 0 && (data.fornecedores || []).length > 0) {
      data.fornecedores.slice(0, 4).forEach(f => {
        list.push({ id: f.id, nome: f.nome, fone: f.telefone });
      });
    }

    return list;
  }, [os, data.fornecedores]);

  // Cotações registradas na matriz
  const cotacoesMatriz = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    if (os?.cotacoesFornecedores) {
      os.cotacoesFornecedores.forEach(c => {
        if (!map[c.itemOSId]) map[c.itemOSId] = {};
        map[c.itemOSId][c.fornecedorId] = c.precoCusto;
      });
    }
    return map;
  }, [os]);

  // Análise dos campeões
  const analise = useMemo(() => {
    const menorPrecoPorItem: Record<string, { fornId: string; preco: number }> = {};
    const totaisPorFornecedor: Record<string, { fornId: string; nome: string; total: number; itensCompletos: boolean }> = {};

    fornecedores.forEach(f => {
      totaisPorFornecedor[f.id] = { fornId: f.id, nome: f.nome, total: 0, itensCompletos: true };
    });

    pecaItens.filter(p => !p.desmarcado).forEach(p => {
      let menor = Infinity;
      let fornMenor = '';

      fornecedores.forEach(f => {
        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
        if (val > 0) {
          totaisPorFornecedor[f.id].total += val * p.quantidade;
          if (val < menor) {
            menor = val;
            fornMenor = f.id;
          }
        } else {
          totaisPorFornecedor[f.id].itensCompletos = false;
        }
      });

      if (fornMenor) {
        menorPrecoPorItem[p.id] = { fornId: fornMenor, preco: menor };
      }
    });

    let totalRateio = 0;
    Object.values(menorPrecoPorItem).forEach(item => {
      const p = pecaItens.find(x => x.id === Object.keys(menorPrecoPorItem).find(k => menorPrecoPorItem[k] === item));
      totalRateio += item.preco * (p?.quantidade || 1);
    });

    const listaTotais = Object.values(totaisPorFornecedor).filter(t => t.total > 0);
    const campeaoGeral = listaTotais.length > 0 
      ? [...listaTotais].sort((a, b) => a.total - b.total)[0] 
      : null;

    const economia = campeaoGeral ? Math.max(0, campeaoGeral.total - totalRateio) : 0;

    return {
      menorPrecoPorItem,
      campeaoGeral,
      totalRateio,
      economia
    };
  }, [pecaItens, fornecedores, cotacoesMatriz]);

  // Determinar vencedor de cada item conforme a estratégia
  const getWinnerForItem = (itemId: string) => {
    if (estrategia === 'manual') {
      const selected = selecaoManual[itemId];
      if (selected) {
        return fornecedores.find(f => f.id === selected);
      }
    }
    if (estrategia === 'melhor_total' && analise.campeaoGeral) {
      return fornecedores.find(f => f.id === analise.campeaoGeral?.fornId);
    }
    const rateioWinner = analise.menorPrecoPorItem[itemId];
    if (rateioWinner) {
      return fornecedores.find(f => f.id === rateioWinner.fornId);
    }
    return fornecedores[0];
  };

  // Finalizar cotação e notificar a oficina
  const handleFinalizarCotacao = () => {
    if (!os) return;

    const nowIso = new Date().toISOString();
    const updatedItens: ItemOS[] = (os.itens || []).map(item => {
      if (item.tipo !== 'peca') return item;
      const winner = getWinnerForItem(item.id);
      if (winner) {
        const custoWinner = cotacoesMatriz[item.id]?.[winner.id] ?? item.valorCusto ?? 0;
        return {
          ...item,
          valorCusto: custoWinner > 0 ? custoWinner : item.valorCusto
        };
      }
      return item;
    });

    // Atualizar no localStorage para sinc com a aba principal da oficina
    try {
      const currentStored = localStorage.getItem('mecanicaflow_data');
      if (currentStored) {
        const parsed = JSON.parse(currentStored);
        const updatedOSList = (parsed.ordensServico || []).map((o: OrdemServico) => {
          if (o.id === os.id) {
            return {
              ...o,
              cotacaoAprovadaGestor: true,
              cotacaoAprovadaData: nowIso,
              cotacaoEstrategia: estrategia,
              itens: updatedItens
            };
          }
          return o;
        });

        const newData = { ...parsed, ordensServico: updatedOSList };
        localStorage.setItem('mecanicaflow_data', JSON.stringify(newData));
        window.dispatchEvent(new Event('storage'));
      }
    } catch (e) {
      console.error('Erro ao atualizar storage publico:', e);
    }

    // Atualizar estado no React Context
    setData(prev => ({
      ...prev,
      ordensServico: (prev.ordensServico || []).map(o => {
        if (o.id === os.id) {
          return {
            ...o,
            cotacaoAprovadaGestor: true,
            cotacaoAprovadaData: nowIso,
            cotacaoEstrategia: estrategia,
            itens: updatedItens
          };
        }
        return o;
      })
    }));

    setIsFinalized(true);
    toast.success('✓ Cotação aprovada com sucesso! A oficina foi notificada no sistema.');
  };

  if (!os) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
        <div className="bg-card p-8 rounded-3xl border border-border shadow-xl max-w-md w-full space-y-4">
          <div className="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h1 className="text-lg font-black text-foreground">Cotação Não Encontrada</h1>
          <p className="text-xs text-muted-foreground">
            A Ordem de Serviço solicitada não foi localizada.
          </p>
          <button
            onClick={() => navigate('/')}
            className="w-full py-2.5 bg-primary text-primary-foreground font-bold text-xs rounded-xl shadow-sm"
          >
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  const oficinaNome = data.oficinaConfig?.nome || 'MAZINHO CAR SERVICE';

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 flex flex-col items-center">
      <div className="w-full max-w-5xl space-y-6">
        
        {/* CABEÇALHO DE APROVAÇÃO DO GESTOR */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-2xl backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
              <FileSpreadsheet className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Aprovação do Gestor
                </span>
                {os.cotacaoAprovadaGestor && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-500/20 text-blue-400 border border-blue-500/30">
                    ✓ Já Aprovada
                  </span>
                )}
              </div>
              <h1 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white mt-1">
                Aprovar Cotação da OS #{String(os.numero).padStart(4, '0')}
              </h1>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {oficinaNome} • {carro ? `${carro.marca} ${carro.modelo} (${carro.placa})` : 'Veículo'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-t md:border-t-0 border-slate-700 pt-4 md:pt-0">
            <div className="bg-slate-900/60 p-3 rounded-2xl border border-slate-700/60 text-right">
              <span className="text-[10px] uppercase font-black text-slate-400 block">Cliente</span>
              <span className="text-xs font-bold text-white block">{cliente?.nome || 'Cliente'}</span>
              <span className="text-[10px] text-slate-400 font-mono">{cliente?.telefone || ''}</span>
            </div>
          </div>
        </div>

        {isFinalized ? (
          <div className="bg-emerald-950/40 border-2 border-emerald-500/60 rounded-3xl p-8 text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="w-20 h-20 bg-emerald-500 text-slate-950 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <h2 className="text-2xl font-black uppercase text-emerald-300">
              Cotação Aprovada com Sucesso!
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
              A estratégia escolhida (<strong>{estrategia === 'rateio' ? 'Rateio Inteligente' : estrategia === 'melhor_total' ? 'Melhor Total' : 'Manual'}</strong>) foi salva na OS #{String(os.numero).padStart(4, '0')}. A equipe da oficina já recebeu a notificação no painel e a proposta comercial está pronta para envio ao cliente.
            </p>
            <div className="pt-2">
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold">
                <Sparkles className="w-4 h-4 text-emerald-400" /> Notificação enviada para o sininho da oficina
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* SELETOR DE ESTRATÉGIA DE COMPRA */}
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black uppercase text-white tracking-wide">
                    Escolha a Estratégia de Aprovação
                  </h3>
                  <p className="text-xs text-slate-400">
                    Selecione como a oficina deve comprar as peças desta O.S.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* OBRIGAÇÃO 1: RATEIO INTELIGENTE */}
                <button
                  type="button"
                  onClick={() => setEstrategia('rateio')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all relative ${
                    estrategia === 'rateio'
                      ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                      : 'bg-slate-900/40 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <TrendingDown className="w-4 h-4" /> Rateio Inteligente
                    </span>
                    {estrategia === 'rateio' && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-slate-300 font-medium mb-3">
                    Compra fracionada buscando a autopeça com o menor preço em cada item.
                  </p>
                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Custo Total:</span>
                    <span className="text-sm font-mono font-black text-emerald-400">
                      R$ {analise.totalRateio.toFixed(2)}
                    </span>
                  </div>
                </button>

                {/* OBRIGAÇÃO 2: MELHOR TOTAL GERAL */}
                <button
                  type="button"
                  onClick={() => setEstrategia('melhor_total')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all relative ${
                    estrategia === 'melhor_total'
                      ? 'bg-blue-500/20 border-blue-500 text-white shadow-lg shadow-blue-500/10'
                      : 'bg-slate-900/40 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4" /> Melhor Pacote Único
                    </span>
                    {estrategia === 'melhor_total' && <Check className="w-4 h-4 text-blue-400" />}
                  </div>
                  <p className="text-[11px] text-slate-300 font-medium mb-3">
                    Compra concentrada em 1 único fornecedor para economizar frete.
                  </p>
                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Fornecedor:</span>
                    <span className="text-xs font-bold text-blue-300 truncate max-w-[120px]">
                      {analise.campeaoGeral ? analise.campeaoGeral.nome : 'Nenhum'}
                    </span>
                  </div>
                </button>

                {/* OBRIGAÇÃO 3: SELEÇÃO MANUAL */}
                <button
                  type="button"
                  onClick={() => setEstrategia('manual')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all relative ${
                    estrategia === 'manual'
                      ? 'bg-amber-500/20 border-amber-500 text-white shadow-lg shadow-amber-500/10'
                      : 'bg-slate-900/40 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Wrench className="w-4 h-4" /> Seleção Manual
                    </span>
                    {estrategia === 'manual' && <Check className="w-4 h-4 text-amber-400" />}
                  </div>
                  <p className="text-[11px] text-slate-300 font-medium mb-3">
                    Escolha manualmente o fornecedor preferido item a item na tabela abaixo.
                  </p>
                  <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase">Status:</span>
                    <span className="text-xs font-bold text-amber-300">
                      Escolha Livre
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* TABELA COMPARATIVA DE COTAÇÕES */}
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-black uppercase text-white tracking-wide">
                Planilha Comparativa de Preços de Peças
              </h3>

              <div className="overflow-x-auto rounded-2xl border border-slate-700/80 bg-slate-900/60">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800 border-b border-slate-700 text-slate-400">
                      <th className="p-3.5 font-black uppercase text-[10px]">Peça / Componente</th>
                      <th className="p-3.5 text-center font-black uppercase text-[10px]">Qtd</th>
                      {fornecedores.map(f => (
                        <th key={f.id} className="p-3.5 text-center font-black uppercase text-[10px] min-w-[150px]">
                          {f.nome}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {pecaItens.filter(p => !p.desmarcado).map(p => {
                      const winner = getWinnerForItem(p.id);

                      return (
                        <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="p-3.5 font-bold text-white uppercase">
                            {p.descricao}
                          </td>
                          <td className="p-3.5 text-center font-mono font-bold text-slate-300">
                            {p.quantidade}x
                          </td>

                          {fornecedores.map(f => {
                            const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
                            const isWinner = winner?.id === f.id;

                            return (
                              <td
                                key={f.id}
                                onClick={() => {
                                  if (estrategia === 'manual') {
                                    setSelecaoManual(prev => ({ ...prev, [p.id]: f.id }));
                                  }
                                }}
                                className={`p-2.5 text-center transition-all ${
                                  estrategia === 'manual' ? 'cursor-pointer hover:bg-slate-800' : ''
                                }`}
                              >
                                <div className={`p-2 rounded-xl border text-center font-mono font-bold transition-all ${
                                  isWinner 
                                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-xs' 
                                    : 'bg-slate-900/60 border-slate-800 text-slate-400'
                                }`}>
                                  <span className="block text-xs">
                                    {val > 0 ? `R$ ${val.toFixed(2)}` : 'R$ 0.00'}
                                  </span>
                                  {isWinner && (
                                    <span className="text-[9px] uppercase font-black text-emerald-400 flex items-center justify-center gap-0.5 mt-0.5">
                                      <Check className="w-3 h-3" /> Escolhido
                                    </span>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* BARRA DE AÇÃO DE FINALIZAÇÃO */}
            <div className="bg-slate-800/90 border border-slate-700/90 rounded-3xl p-6 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4 sticky bottom-4 backdrop-blur-md">
              <div>
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                  Estratégia Selecionada
                </span>
                <span className="text-sm font-black uppercase text-emerald-400">
                  {estrategia === 'rateio' ? 'Rateio Inteligente (Menor Preço Item a Item)' : estrategia === 'melhor_total' ? 'Melhor Pacote Único' : 'Seleção Manual'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleFinalizarCotacao}
                className="w-full md:w-auto px-8 py-4 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-sm uppercase rounded-2xl flex items-center justify-center gap-2 transition-all shadow-xl shadow-emerald-500/20"
              >
                <CheckCircle2 className="w-5 h-5" /> Finalizar & Aprovar Cotação
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
