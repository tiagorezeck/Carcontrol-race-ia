"use client";

import { useState, useMemo } from 'react';
import { 
  X, Check, Plus, Trash2, Package, Wrench, Sparkles, 
  DollarSign, CheckCircle2, AlertCircle, ShoppingCart, Scissors, Pencil 
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import type { Carro, Servico } from '@/types/mecanicaflow';
import { 
  getKitPecasParaServico, 
  vincularPecasAoServico, 
  cadastrarPecasComCarlosIA,
  type KitPecaItem 
} from '@/utils/serviceKitEngine';
import { findHistoricalPrice } from '@/utils/pricingEngine';

interface ServicoKitModalProps {
  servicoNome: string;
  servicoPreco: number;
  servicoQtd: number;
  servicoMecanicoId?: string;
  carro?: Carro | null;
  onConfirm: (payload: {
    servico: {
      nome: string;
      preco: number;
      quantidade: number;
      mecanicoId?: string;
    };
    pecas: Array<{
      nome: string;
      quantidade: number;
      precoUnitario: number;
      precoCusto?: number;
    }>;
  }) => void;
  onClose: () => void;
}

export function ServicoKitModal({
  servicoNome,
  servicoPreco,
  servicoQtd,
  servicoMecanicoId,
  carro,
  onConfirm,
  onClose
}: ServicoKitModalProps) {
  const { data, setData } = useApp();

  const servicoCadastrado = useMemo(() => {
    return (data.servicos || []).find((s: Servico) => 
      s.nome.toLowerCase() === servicoNome.toLowerCase()
    );
  }, [data.servicos, servicoNome]);

  // Lista inicial de peças sugeridas
  const [kitPecas, setKitPecas] = useState<KitPecaItem[]>(() => {
    return getKitPecasParaServico(servicoNome, servicoCadastrado, data, carro);
  });

  // Form para adicionar nova peça ao kit
  const [novaPecaNome, setNovaPecaNome] = useState('');
  const [novaPecaQtd, setNovaPecaQtd] = useState(1);
  const [novaPecaPrecoVenda, setNovaPecaPrecoVenda] = useState(100);
  const [novaPecaPrecoCusto, setNovaPecaPrecoCusto] = useState(65);
  const [salvarVinculoPadrao, setSalvarVinculoPadrao] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Sugestões de peças do catálogo ao digitar
  const sugestoesPecas = useMemo(() => {
    if (!novaPecaNome.trim()) return [];
    const term = novaPecaNome.toLowerCase();
    return (data.produtos || [])
      .filter(p => p.nome.toLowerCase().includes(term))
      .slice(0, 5);
  }, [novaPecaNome, data.produtos]);

  const handleSelectSugestao = (prod: typeof data.produtos[0]) => {
    setNovaPecaNome(prod.nome);
    setNovaPecaPrecoVenda(prod.precoVenda || 100);
    setNovaPecaPrecoCusto(prod.precoCusto || 65);
  };

  const handleUpdateNome = (id: string, novoNome: string) => {
    setKitPecas(prev => prev.map(p => 
      p.id === id ? { ...p, nome: novoNome } : p
    ));
  };

  const handleSplitPar = (id: string) => {
    setKitPecas(prev => prev.map(p => {
      if (p.id !== id) return p;

      if (p.isParDividido && p.precoOriginalPar !== undefined) {
        // Reverter divisão do Par
        let novoNome = p.nome.replace(/\s*\((dois lados|2 lados|par dividido|1 lado)\)/gi, '').trim();
        if (!novoNome.toLowerCase().startsWith('par') && !novoNome.toLowerCase().includes('par de')) {
          if (novoNome.toLowerCase().includes('amortecedor')) {
            novoNome = 'Par de Amortecedores';
          } else if (novoNome.toLowerCase().includes('disco')) {
            novoNome = 'Par de Discos de Freio';
          }
        }
        return {
          ...p,
          precoUnitarioEstimado: p.precoOriginalPar,
          precoCustoEstimado: p.precoCustoEstimado ? p.precoCustoEstimado * 2 : undefined,
          nome: novoNome,
          isParDividido: false,
          precoOriginalPar: undefined
        };
      } else {
        // Dividir valor do Par no meio (50%) e indicar (dois lados)
        const precoOriginal = p.precoUnitarioEstimado;
        const meioPreco = Math.round((precoOriginal / 2) * 100) / 100;
        const meioCusto = p.precoCustoEstimado ? Math.round((p.precoCustoEstimado / 2) * 100) / 100 : undefined;

        let novoNome = p.nome;
        if (novoNome.toLowerCase().startsWith('par de ')) {
          novoNome = 'Amortecedor Dianteiro Direito';
          if (servicoNome.toLowerCase().includes('esquerdo')) {
            novoNome = 'Amortecedor Dianteiro Esquerdo';
          }
        } else if (novoNome.toLowerCase().startsWith('par ')) {
          novoNome = novoNome.substring(4);
        }

        if (!novoNome.toLowerCase().includes('dois lados') && !novoNome.toLowerCase().includes('2 lados')) {
          novoNome = `${novoNome} (dois lados)`;
        }

        return {
          ...p,
          precoUnitarioEstimado: meioPreco,
          precoCustoEstimado: meioCusto,
          nome: novoNome,
          isParDividido: true,
          precoOriginalPar: precoOriginal
        };
      }
    }));
  };

  const handleSplitAllPares = () => {
    setKitPecas(prev => prev.map(p => {
      const isPar = p.nome.toLowerCase().includes('par');
      if (!isPar || p.isParDividido) return p;

      const precoOriginal = p.precoUnitarioEstimado;
      const meioPreco = Math.round((precoOriginal / 2) * 100) / 100;
      const meioCusto = p.precoCustoEstimado ? Math.round((p.precoCustoEstimado / 2) * 100) / 100 : undefined;

      let novoNome = p.nome;
      if (novoNome.toLowerCase().startsWith('par de ')) {
        novoNome = 'Amortecedor Dianteiro Direito';
        if (servicoNome.toLowerCase().includes('esquerdo')) {
          novoNome = 'Amortecedor Dianteiro Esquerdo';
        }
      } else if (novoNome.toLowerCase().startsWith('par ')) {
        novoNome = novoNome.substring(4);
      }

      if (!novoNome.toLowerCase().includes('dois lados') && !novoNome.toLowerCase().includes('2 lados')) {
        novoNome = `${novoNome} (dois lados)`;
      }

      return {
        ...p,
        precoUnitarioEstimado: meioPreco,
        precoCustoEstimado: meioCusto,
        nome: novoNome,
        isParDividido: true,
        precoOriginalPar: precoOriginal
      };
    }));
    toast.success('Valores das peças do Par divididos ao meio com indicação (dois lados)!');
  };

  const handleTogglePeca = (id: string) => {
    setKitPecas(prev => prev.map(p => 
      p.id === id ? { ...p, selecionado: !p.selecionado } : p
    ));
  };

  const handleUpdateQtd = (id: string, delta: number) => {
    setKitPecas(prev => prev.map(p => {
      if (p.id === id) {
        const newQtd = Math.max(1, p.quantidade + delta);
        return { ...p, quantidade: newQtd };
      }
      return p;
    }));
  };

  const handleUpdatePreco = (id: string, novoPreco: number) => {
    setKitPecas(prev => prev.map(p => 
      p.id === id ? { ...p, precoUnitarioEstimado: Math.max(0, novoPreco) } : p
    ));
  };

  const handleRemovePeca = (id: string) => {
    setKitPecas(prev => prev.filter(p => p.id !== id));
  };

  const handleAddNewPeca = () => {
    if (!novaPecaNome.trim()) {
      toast.error('Digite o nome da peça para adicionar.');
      return;
    }

    const newItem: KitPecaItem = {
      id: crypto.randomUUID(),
      nome: novaPecaNome.trim(),
      quantidade: novaPecaQtd,
      precoUnitarioEstimado: novaPecaPrecoVenda,
      precoCustoEstimado: novaPecaPrecoCusto,
      selecionado: true,
      isCustom: true
    };

    setKitPecas(prev => [...prev, newItem]);
    setNovaPecaNome('');
    setNovaPecaQtd(1);
    setShowAddForm(false);
    toast.success('Peça adicionada ao kit!');
  };

  // Peças que não estão cadastradas no estoque de produtos
  const pecasNaoCadastradas = useMemo(() => {
    return kitPecas.filter(p => !p.cadastradoNoEstoque || !p.produtoId);
  }, [kitPecas]);

  // Carlos IA cadastra as peças no catálogo de produtos com o "OK" do usuário
  const handleCarlosCadastrar = () => {
    if (pecasNaoCadastradas.length === 0) return;

    const novosProds = cadastrarPecasComCarlosIA(
      pecasNaoCadastradas.map(p => ({
        nome: p.nome,
        quantidade: p.quantidade,
        precoVenda: p.precoUnitarioEstimado,
        precoCusto: p.precoCustoEstimado,
        categoria: p.categoriaSugerida,
        unidade: p.unidadeSugerida,
        imageUrl: p.imageUrl,
        sku: p.sku,
        grupo: p.grupoSugerido,
        oem: p.oemSugerido
      })),
      servicoCadastrado?.id || servicoNome,
      data,
      setData,
      carro
    );

    // Atualiza o estado local das peças vinculando os produtos criados
    setKitPecas(prev => prev.map(item => {
      const prodCriado = novosProds.find(np => np.nome.toLowerCase() === item.nome.toLowerCase());
      if (prodCriado) {
        return {
          ...item,
          produtoId: prodCriado.id,
          cadastradoNoEstoque: true,
          imageUrl: prodCriado.imageUrl,
          sku: prodCriado.sku,
          grupoSugerido: prodCriado.grupo,
          categoriaSugerida: prodCriado.categoria,
          unidadeSugerida: prodCriado.unidade
        };
      }
      return item;
    }));

    toast.success(`Carlos IA cadastrou ${pecasNaoCadastradas.length} produto(s) no estoque com foto, marca, SKU e dados completos!`);
  };

  // Cálculos de totais
  const totalMaoDeObra = servicoPreco * servicoQtd;
  const pecasSelecionadas = kitPecas.filter(p => p.selecionado);
  const totalPecas = pecasSelecionadas.reduce((acc, p) => acc + (p.quantidade * p.precoUnitarioEstimado), 0);
  const totalGeral = totalMaoDeObra + totalPecas;

  const handleConfirmFull = () => {
    // Se o usuário marcou para salvar o vínculo das peças padrão no serviço
    if (salvarVinculoPadrao && pecasSelecionadas.length > 0) {
      vincularPecasAoServico(
        servicoCadastrado?.id || servicoNome,
        pecasSelecionadas.map(p => ({
          nome: p.nome,
          quantidade: p.quantidade,
          precoVenda: p.precoUnitarioEstimado,
          precoCusto: p.precoCustoEstimado
        })),
        data,
        setData
      );
    }

    onConfirm({
      servico: {
        nome: servicoNome,
        preco: servicoPreco,
        quantidade: servicoQtd,
        mecanicoId: servicoMecanicoId
      },
      pecas: pecasSelecionadas.map(p => ({
        nome: p.nome,
        quantidade: p.quantidade,
        precoUnitario: p.precoUnitarioEstimado,
        precoCusto: p.precoCustoEstimado
      }))
    });

    toast.success(`Serviço e ${pecasSelecionadas.length} peça(s) adicionados à cotação!`);
    onClose();
  };

  const handleConfirmOnlyService = () => {
    onConfirm({
      servico: {
        nome: servicoNome,
        preco: servicoPreco,
        quantidade: servicoQtd,
        mecanicoId: servicoMecanicoId
      },
      pecas: []
    });
    toast.success('Apenas a mão de obra foi adicionada à cotação.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-card border border-border rounded-3xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border bg-card">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-primary/10 text-primary rounded-2xl shrink-0">
              <Package className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-foreground">
                  Kit de Peças do Serviço
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                  Cotação Estimada / Valores Previstos
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate">
                Serviço: <strong className="text-foreground">{servicoNome}</strong> (R$ {totalMaoDeObra.toFixed(2)})
                {carro && (
                  <span className="ml-2 px-1.5 py-0.5 bg-secondary text-foreground text-[10px] rounded inline-block">
                    🚗 {carro.modelo} ({carro.placa})
                  </span>
                )}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 rounded-xl hover:bg-secondary text-muted-foreground transition-colors shrink-0 ml-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo Principal */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overflow-x-hidden flex-1">
          
          <div className="p-2.5 bg-secondary/40 border border-border/60 rounded-2xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Sparkles className="w-4 h-4 text-primary shrink-0" />
              <span>Valores previstos sugeridos por histórico da oficina e mercado OEM. Você pode ajustar na cotação.</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(prev => !prev)}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Fechar busca' : 'Incluir mais uma peça'}
            </button>
          </div>

          {/* Form para Adicionar Peça Extra ao Kit */}
          {showAddForm && (
            <div className="p-3.5 bg-secondary/40 border border-primary/20 rounded-2xl space-y-3 animate-in slide-in-from-top-2">
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-primary" /> Adicionar Peça a este Kit
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground">Nome da Peça</label>
                  <input
                    type="text"
                    value={novaPecaNome}
                    onChange={e => setNovaPecaNome(e.target.value)}
                    placeholder="Ex: Tensor, Correia, Aditivo..."
                    className="w-full px-3 py-1.5 bg-background border border-border rounded-xl text-xs font-medium text-foreground outline-none focus:border-primary"
                  />
                  {sugestoesPecas.length > 0 && (
                    <div className="mt-1 p-1 bg-card border border-border rounded-xl shadow-lg space-y-1 max-h-28 overflow-y-auto">
                      {sugestoesPecas.map(s => (
                        <div
                          key={s.id}
                          onClick={() => handleSelectSugestao(s)}
                          className="px-2 py-1 text-xs hover:bg-secondary cursor-pointer rounded-lg flex items-center justify-between"
                        >
                          <span className="font-semibold text-foreground">{s.nome}</span>
                          <span className="text-[10px] text-muted-foreground">R$ {Number(s.precoVenda || 0).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground">Qtd</label>
                  <input
                    type="number"
                    min="1"
                    value={novaPecaQtd}
                    onChange={e => setNovaPecaQtd(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 bg-background border border-border rounded-xl text-xs font-medium text-foreground outline-none focus:border-primary text-center"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted-foreground">Preço Venda (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={novaPecaPrecoVenda}
                    onChange={e => setNovaPecaPrecoVenda(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-1.5 bg-background border border-border rounded-xl text-xs font-medium text-foreground outline-none focus:border-primary text-right"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={salvarVinculoPadrao}
                    onChange={e => setSalvarVinculoPadrao(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-primary"
                  />
                  <span>Salvar como kit padrão para próximas cotações</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddNewPeca}
                  className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:opacity-90 transition-opacity"
                >
                  Adicionar ao Kit
                </button>
              </div>
            </div>
          )}

          {/* Banner de Alerta para Kits com Par */}
          {kitPecas.some(p => p.nome.toLowerCase().includes('par') && !p.isParDividido) && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                <Scissors className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  Este kit possui peças descritas em <strong>Par</strong>. Quer dividir o valor ao meio (50%) para 1 lado indicando <strong>(dois lados)</strong>?
                </span>
              </div>
              <button
                type="button"
                onClick={handleSplitAllPares}
                className="px-3 py-1.5 bg-amber-500 text-amber-950 font-black rounded-xl hover:bg-amber-400 transition-colors shrink-0 text-xs shadow-sm"
              >
                ✂️ Dividir Par ao Meio (50%)
              </button>
            </div>
          )}

          {/* Assistente Carlos IA - Verificação e Cadastro Automático de Peças */}
          {kitPecas.length > 0 && (
            <div>
              {pecasNaoCadastradas.length > 0 ? (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-500/15 via-primary/10 to-transparent border border-purple-500/25 shadow-xs space-y-2.5 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 bg-purple-500/20 text-purple-600 dark:text-purple-400 rounded-xl shrink-0 mt-0.5">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black uppercase text-foreground">Carlos IA — Catálogo Inteligente</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-600 dark:text-purple-400 font-black uppercase">
                            {pecasNaoCadastradas.length} pendente(s)
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Busquei no catálogo e verifiquei que <strong className="text-foreground font-bold">{pecasNaoCadastradas.length} peça(s)</strong> deste serviço não estão cadastradas nos produtos. Posso cadastrá-las automaticamente para você?
                        </p>
                        <p className="text-[11px] text-foreground font-medium truncate">
                          Peças: {pecasNaoCadastradas.map(p => p.nome).join(', ')}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCarlosCadastrar}
                      className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-md shrink-0 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      <span>OK, Carlos pode cadastrar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl flex items-center justify-between gap-2 text-xs animate-in fade-in">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">
                      <strong>Carlos IA:</strong> Todas as peças deste kit já estão cadastradas e verificadas no seu Catálogo de Produtos.
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
                    Estoque OK
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Lista de Peças do Kit */}
          {kitPecas.length === 0 ? (
            <div className="p-6 text-center bg-secondary/20 border border-dashed border-border rounded-2xl space-y-2">
              <Package className="w-8 h-8 mx-auto text-muted-foreground opacity-40" />
              <p className="text-xs font-bold text-foreground">Nenhuma peça cadastrada para este serviço ainda.</p>
              <p className="text-[11px] text-muted-foreground">
                Você pode adicionar as peças acima para montar o kit agora, ou prosseguir apenas com a mão de obra.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {kitPecas.map(peca => {
                const hist = findHistoricalPrice(data, {
                  itemName: peca.nome,
                  tipo: 'peca',
                  carro
                });

                return (
                  <div
                    key={peca.id}
                    className={`p-3 sm:p-3.5 rounded-2xl border transition-all ${
                      peca.selecionado 
                        ? 'bg-card border-border shadow-sm' 
                        : 'bg-secondary/20 border-border/40 opacity-60'
                    }`}
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                      
                      {/* Checkbox + Miniatura da Peça + Nome da Peça Editável + Ação Dividir Par */}
                      <div className="flex items-start sm:items-center gap-2.5 flex-1 min-w-[220px]">
                        <input
                          type="checkbox"
                          checked={peca.selecionado}
                          onChange={() => handleTogglePeca(peca.id)}
                          className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0 mt-1 sm:mt-0"
                        />
                        {peca.imageUrl && (
                          <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-border/70 bg-secondary/40 relative shadow-2xs">
                            <img
                              src={peca.imageUrl}
                              alt={peca.nome}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {/* Campo Editável do Nome da Peça */}
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={peca.nome}
                              onChange={e => handleUpdateNome(peca.id, e.target.value)}
                              placeholder="Nome / descrição da peça..."
                              className="w-full px-2.5 py-1 bg-background border border-border/80 focus:border-primary rounded-xl text-xs font-black text-foreground outline-none transition-colors"
                              title="Clique para editar o nome/descrição da peça"
                            />
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Origem da Peça */}
                            {peca.origem === 'historico_os' && (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20" title={peca.detalhesOrigem}>
                                📜 Histórico OS
                              </span>
                            )}
                            {peca.origem === 'carlos_ia' && (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20" title={peca.detalhesOrigem}>
                                🤖 Carlos IA
                              </span>
                            )}
                            {peca.origem === 'cadastro' && (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" title={peca.detalhesOrigem}>
                                ✅ Padrão Serviço
                              </span>
                            )}

                            {/* Marca 1ª Linha Recomendada */}
                            {peca.grupoSugerido && (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-secondary text-foreground border border-border/80 flex items-center gap-1">
                                🏷️ {peca.grupoSugerido}
                              </span>
                            )}

                            {/* Status de Estoque */}
                            {peca.cadastradoNoEstoque ? (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                📦 No Catálogo
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                ⚠️ Não cadastrado
                              </span>
                            )}

                            {/* Botão de Dividir Par / 50% */}
                            <button
                              type="button"
                              onClick={() => handleSplitPar(peca.id)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition-all ${
                                peca.isParDividido
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                                  : 'bg-secondary hover:bg-secondary/80 text-muted-foreground border-border'
                              }`}
                              title="Dividir o valor do par em 50% e marcar como (dois lados) para não repetir na cotação"
                            >
                              <Scissors className="w-3 h-3" />
                              {peca.isParDividido ? 'Par Dividido (50% R$ • dois lados)' : 'Dividir Par (50%)'}
                            </button>

                            {hist.hasHistoricalData && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                                💡 {hist.summaryText}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Controles: Quantidade + Valor + Subtotal + Excluir */}
                      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 ml-auto sm:ml-0">
                        {/* Quantidade */}
                        <div className="flex items-center gap-1 bg-secondary/60 rounded-xl p-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateQtd(peca.id, -1)}
                            className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-background text-xs font-bold text-muted-foreground"
                          >
                            -
                          </button>
                          <span className="text-xs font-black px-1.5 min-w-[20px] text-center text-foreground font-mono">
                            {peca.quantidade}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQtd(peca.id, 1)}
                            className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-background text-xs font-bold text-muted-foreground"
                          >
                            +
                          </button>
                        </div>

                        {/* Valor Unitário */}
                        <div className="w-24 shrink-0">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={peca.precoUnitarioEstimado}
                            onChange={e => handleUpdatePreco(peca.id, Number(e.target.value))}
                            className="w-full px-2.5 py-1.5 bg-secondary/40 border border-border rounded-xl text-xs font-bold text-right text-foreground outline-none focus:border-primary font-mono"
                          />
                        </div>

                        {/* Subtotal */}
                        <div className="w-24 text-right shrink-0">
                          <span className="text-xs font-black text-foreground font-mono">
                            R$ {(peca.quantidade * peca.precoUnitarioEstimado).toFixed(2)}
                          </span>
                        </div>

                        {/* Remover Peça */}
                        <button
                          type="button"
                          onClick={() => handleRemovePeca(peca.id)}
                          className="p-1.5 text-muted-foreground hover:text-red-500 rounded-lg transition-colors shrink-0"
                          title="Remover do kit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Opção de Salvar Vínculo */}
          {kitPecas.length > 0 && (
            <div className="pt-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="salvarVinculoPadrao"
                checked={salvarVinculoPadrao}
                onChange={e => setSalvarVinculoPadrao(e.target.checked)}
                className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
              />
              <label htmlFor="salvarVinculoPadrao" className="text-xs text-muted-foreground cursor-pointer select-none">
                Memorizar este kit de peças para <strong className="text-foreground">{servicoNome}</strong> nas próximas cotações
              </label>
            </div>
          )}

        </div>

        {/* Rodapé com Resumo e Ações */}
        <div className="p-4 sm:p-5 border-t border-border bg-secondary/30 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          
          {/* Totais do Kit */}
          <div className="flex items-center justify-around sm:justify-start gap-3 sm:gap-4 text-xs bg-background/50 lg:bg-transparent p-2 sm:p-0 rounded-2xl border border-border/40 lg:border-0">
            <div>
              <span className="text-[11px] text-muted-foreground block">Mão de Obra</span>
              <p className="font-bold text-foreground font-mono">R$ {totalMaoDeObra.toFixed(2)}</p>
            </div>
            <div className="h-7 w-px bg-border shrink-0" />
            <div>
              <span className="text-[11px] text-muted-foreground block">Peças ({pecasSelecionadas.length})</span>
              <p className="font-bold text-foreground font-mono">R$ {totalPecas.toFixed(2)}</p>
            </div>
            <div className="h-7 w-px bg-border shrink-0" />
            <div>
              <span className="text-[11px] text-muted-foreground block">Total Previsto (Estimado)</span>
              <p className="text-sm font-black text-primary font-mono">R$ {totalGeral.toFixed(2)}</p>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-col sm:flex-row w-full lg:w-auto">
            <button
              type="button"
              onClick={handleConfirmOnlyService}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors whitespace-nowrap text-center"
            >
              Apenas Mão de Obra
            </button>
            
            <button
              type="button"
              onClick={handleConfirmFull}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black shadow-md hover:opacity-90 transition-all flex items-center justify-center gap-2 whitespace-nowrap text-center"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Adicionar Serviço + {pecasSelecionadas.length} Peça(s)</span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
