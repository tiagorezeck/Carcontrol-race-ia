"use client";

import React, { useState, useMemo } from 'react';
import { 
  Search, ScanBarcode, Plus, Minus, Database, Wrench, 
  Trash2, CheckCircle2, ArrowRight, Percent, Calendar, FileText, X,
  ShieldCheck, Package, Eye, Edit, Pencil, Printer, Sliders, MessageCircle,
  CreditCard, FileCode, Check, DollarSign, Image as ImageIcon, Send,
  Trophy, Bot, Sparkles, Zap, TrendingDown, FileSpreadsheet
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import type { OrdemServico, ItemOS, TipoItem, Fornecedor, Produto, StatusPeca, Servico } from '@/types/mecanicaflow';
import { ProposalDocument } from '@/components/checkin/ProposalDocument';
import { ServicoKitModal } from '@/components/checkin/ServicoKitModal';
import { findHistoricalPrice, estimateMarketPriceWithCarlos, type MarketEstimateResult } from '@/utils/pricingEngine';
import { getKitPecasParaServico } from '@/utils/serviceKitEngine';

export interface ItemSugestao {
  id?: string;
  nome?: string;
  precoVenda?: number;
  precoBase?: number;
  tipo?: TipoItem;
}

export function getItemDiscountInReais(item: ItemOS): number {
  if (item.desmarcado) return 0;
  const bruto = (item.quantidade || 0) * (item.valorUnitario || 0);
  const desc = item.desconto || 0;
  if (item.tipoDesconto === 'porcentagem') {
    return Math.max(0, (bruto * desc) / 100);
  }
  return Math.max(0, desc);
}

export function getItemSubtotal(item: ItemOS): number {
  if (item.desmarcado) return 0;
  const bruto = (item.quantidade || 0) * (item.valorUnitario || 0);
  const descReais = getItemDiscountInReais(item);
  return Math.max(0, bruto - descReais);
}

export function getGroupDiscountInReais(
  baseValue: number,
  discountVal: number | undefined,
  discountType: 'valor' | 'porcentagem' | undefined
): number {
  const val = discountVal || 0;
  if (discountType === 'porcentagem') {
    return Math.max(0, (baseValue * val) / 100);
  }
  return Math.max(0, val);
}

interface OSCotacaoTabProps {
  buscaItem: string;
  setBuscaItem: (val: string) => void;
  showSugestoes: boolean;
  setShowSugestoes: (val: boolean) => void;
  setShowScanner: (val: boolean) => void;
  sugestoesItems: ItemSugestao[];
  itemQualidade: string;
  setItemQualidade: (val: string) => void;
  itemQtd: number;
  setItemQtd: (val: number) => void;
  addItemOS: (tipo: TipoItem, itemExistente?: ItemSugestao) => void;
  selectedOS: OrdemServico;
  updateItemValue: (itemId: string, field: keyof ItemOS, value: unknown) => void;
  handleUpdateOS: (id: string, updates: Partial<OrdemServico>) => void;
  totalOS: number;
  onGenerateProposal: () => void;
  qualidadeOpts: { id: string; label: string; icon: string }[];
}

export function OSCotacaoTab({
  buscaItem,
  setBuscaItem,
  showSugestoes,
  setShowSugestoes,
  setShowScanner,
  sugestoesItems,
  addItemOS,
  selectedOS,
  updateItemValue,
  handleUpdateOS,
  totalOS,
  onGenerateProposal,
  qualidadeOpts,
}: OSCotacaoTabProps) {
  const { data } = useApp();

  // Estados dos Modais e Opções da Barra de Ações
  const [showMaisOpcoes, setShowMaisOpcoes] = useState(false);
  const [showEnviarCotacaoModal, setShowEnviarCotacaoModal] = useState(false);
  const [showFormaPgtoModal, setShowFormaPgtoModal] = useState(false);
  const [showConteudoModal, setShowConteudoModal] = useState(false);
  const [showImagensModal, setShowImagensModal] = useState(false);
  
  // Modais de Impressão
  const [showPrintCotacaoModal, setShowPrintCotacaoModal] = useState(false);
  const [showPrintOrcamentoModal, setShowPrintOrcamentoModal] = useState(false);
  const [showPrintOSModal, setShowPrintOSModal] = useState(false);

  // Filtro de Busca do Modal de Envio para Autopeças
  const [searchAutodepecas, setSearchAutodepecas] = useState('');
  const [selectedAutopeças, setSelectedAutopeças] = useState<string[]>([]);

  // Ferramenta de Aplicar Margem de Lucro em Massa
  const [margemGlobalMassa, setMargemGlobalMassa] = useState<number>(30);

  // Formas de Pagamento
  const [formaPgtoLocal, setFormaPgtoLocal] = useState<string>(selectedOS.formaPagamento || 'pix');
  const [parcelasLocal, setParcelasLocal] = useState<number>(selectedOS.parcelas || 1);
  const [entradaLocal, setEntradaLocal] = useState<number>(selectedOS.entrada || 0);
  const [numeroNFLocal, setNumeroNFLocal] = useState<string>(selectedOS.numeroNF || '');

  // Lista de autopeças/fornecedores cadastrados + padrões das imagens
  const listaAutopeças = useMemo(() => {
    const defaultList: Fornecedor[] = [
      { id: 'forn-1', nome: 'VR BRUNO', telefone: '24993336010' },
      { id: 'forn-2', nome: 'ENERGY VITOR', telefone: '21995759920' },
      { id: 'forn-3', nome: 'Nafil Tom', telefone: '24999983956' },
      { id: 'forn-4', nome: 'ROTATIVO ITALO', telefone: '24998572465' }
    ];

    const merged = [...data.fornecedores];
    defaultList.forEach(def => {
      if (!merged.some(m => m.nome.toLowerCase() === def.nome.toLowerCase())) {
        merged.push(def);
      }
    });

    return merged;
  }, [data.fornecedores]);

  // Autopeças filtradas pelo campo "Digite nome ou número"
  const autopeçasFiltradas = useMemo(() => {
    if (!searchAutodepecas.trim()) return listaAutopeças;
    const term = searchAutodepecas.toLowerCase();
    return listaAutopeças.filter(f => 
      f.nome.toLowerCase().includes(term) || 
      (f.telefone && f.telefone.includes(term))
    );
  }, [listaAutopeças, searchAutodepecas]);

  // Modais para Adicionar Item Avulso
  const [showAddServicoModal, setShowAddServicoModal] = useState(false);
  const [showAddPecaModal, setShowAddPecaModal] = useState(false);

  // Form de Novo Serviço Avulso
  const [novoServicoNome, setNovoServicoNome] = useState('');
  const [novoServicoMecanicoId, setNovoServicoMecanicoId] = useState('');
  const [novoServicoPreco, setNovoServicoPreco] = useState(100);
  const [novoServicoQtd, setNovoServicoQtd] = useState(1);
  const [showServicoSuggestions, setShowServicoSuggestions] = useState(false);

  // Form de Nova Peça Avulsa
  const [novaPecaNome, setNovaPecaNome] = useState('');
  const [novaPecaPrecoCusto, setNovaPecaPrecoCusto] = useState(30);
  const [novaPecaMargem, setNovaPecaMargem] = useState(30);
  const [novaPecaQtd, setNovaPecaQtd] = useState(1);
  const [novaPecaQualidade, setNovaPecaQualidade] = useState('primeira_linha');

  // Modal de Impressão da Planilha Comparativa de Cotações (Matriz Autopeças)
  const [showPrintMatrizModal, setShowPrintMatrizModal] = useState(false);

  // Modal de Kit Inteligente de Peças para Serviços
  const [showServicoKitModal, setShowServicoKitModal] = useState(false);
  const [servicoParaKit, setServicoParaKit] = useState<{
    nome: string;
    preco: number;
    quantidade: number;
    mecanicoId?: string;
  } | null>(null);

  // Modal de Edição Detalhada Item a Item (Lápis)
  const [itemParaEditar, setItemParaEditar] = useState<ItemOS | null>(null);

  // Estimativa de Mercado com Carlos IA
  const [estimativaMercado, setEstimativaMercado] = useState<MarketEstimateResult | null>(null);
  const [isEstimatingMarket, setIsEstimatingMarket] = useState(false);

  // Relacionamentos do veículo e cliente
  const cliente = useMemo(() => data.clientes.find(c => c.id === selectedOS.clienteId), [data.clientes, selectedOS.clienteId]);
  const carro = useMemo(() => data.carros.find(c => c.id === selectedOS.carroId), [data.carros, selectedOS.carroId]);
  const checkIn = useMemo(() => data.checkIns.find(c => c.id === selectedOS.checkInId), [data.checkIns, selectedOS.checkInId]);

  const filteredServicosCadastrados = useMemo(() => {
    if (!novoServicoNome.trim()) return [];
    const term = novoServicoNome.toLowerCase();
    return (data.servicos || []).filter(s => 
      s.nome.toLowerCase().includes(term) || 
      (s.descricao && s.descricao.toLowerCase().includes(term))
    );
  }, [novoServicoNome, data.servicos]);

  // Separação de itens em Serviços vs Peças
  const servicoItens = useMemo(() => {
    return (selectedOS.itens || []).filter(i => i.tipo === 'mao_de_obra' || i.tipo === 'servico_terceiro');
  }, [selectedOS.itens]);

  const pecaItens = useMemo(() => {
    return (selectedOS.itens || []).filter(i => i.tipo === 'peca');
  }, [selectedOS.itens]);

  // Estado Local da Matriz de Cotação dos Fornecedores por Peça: [pecaId][fornecedorId] -> valorCusto
  const [cotacoesMatriz, setCotacoesMatriz] = useState<Record<string, Record<string, number>>>(() => {
    const initial: Record<string, Record<string, number>> = {};
    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        if (!initial[c.itemOSId]) initial[c.itemOSId] = {};
        initial[c.itemOSId][c.fornecedorId] = c.precoCusto;
      });
    }
    return initial;
  });

  // Autopeças dinâmicas da O.S. (apenas para quem foi enviado)
  const fornecedoresCotação = useMemo(() => {
    const list: { id: string; nome: string; fone?: string }[] = [];
    const idsVistos = new Set<string>();

    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        if (!idsVistos.has(c.fornecedorId)) {
          idsVistos.add(c.fornecedorId);
          const f = listaAutopeças.find(item => item.id === c.fornecedorId);
          list.push({
            id: c.fornecedorId,
            nome: c.fornecedorNome || f?.nome || 'Fornecedor',
            fone: f?.telefone || f?.fone
          });
        }
      });
    }
    return list;
  }, [selectedOS.cotacoesFornecedores, listaAutopeças]);

  // Cálculo e Análise da Matriz Comparativa pelo Carlos IA
  const analiseMatriz = useMemo(() => {
    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
    if (pecasAtivas.length === 0) {
      return {
        totaisPorFornecedor: {},
        campeaoGeral: null,
        menorPrecoPorItem: {},
        totalRateio: 0,
        economiaRateio: 0,
        porcentagemEconomia: 0
      };
    }

    const totaisPorFornecedor: Record<string, number> = {};
    fornecedoresCotação.forEach(f => {
      totaisPorFornecedor[f.id] = pecasAtivas.reduce((acc, p) => {
        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
        return acc + (val * p.quantidade);
      }, 0);
    });

    let campeaoGeral: { id: string; nome: string; total: number } | null = null;
    fornecedoresCotação.forEach(f => {
      const tot = totaisPorFornecedor[f.id];
      if (tot > 0) {
        if (!campeaoGeral || tot < campeaoGeral.total) {
          campeaoGeral = { id: f.id, nome: f.nome, total: tot };
        }
      }
    });

    const menorPrecoPorItem: Record<string, { fornId: string; fornNome: string; preco: number }> = {};
    let totalRateio = 0;

    pecasAtivas.forEach(p => {
      let menor: { fornId: string; fornNome: string; preco: number } | null = null;
      fornecedoresCotação.forEach(f => {
        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
        if (!menor || val < menor.preco) {
          menor = { fornId: f.id, fornNome: f.nome, preco: val };
        }
      });

      if (menor) {
        menorPrecoPorItem[p.id] = menor;
        totalRateio += (menor.preco * p.quantidade);
      }
    });

    const campeaoTotal = campeaoGeral ? campeaoGeral.total : 0;
    const economiaRateio = Math.max(0, campeaoTotal - totalRateio);
    const porcentagemEconomia = campeaoTotal > 0 ? (economiaRateio / campeaoTotal) * 100 : 0;

    return {
      totaisPorFornecedor,
      campeaoGeral,
      menorPrecoPorItem,
      totalRateio,
      economiaRateio,
      porcentagemEconomia
    };
  }, [pecaItens, cotacoesMatriz, fornecedoresCotação]);

  const handleUpdateMatrizPrice = (itemId: string, fornId: string, val: number) => {
    const safeVal = Math.max(0, val);
    
    // 1. Atualizar estado local
    setCotacoesMatriz(prev => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || {}),
        [fornId]: safeVal
      }
    }));

    // 2. Persistir no banco/estado da Ordem de Serviço
    const currentCotacoes = selectedOS.cotacoesFornecedores || [];
    const filtered = currentCotacoes.filter(c => !(c.itemOSId === itemId && c.fornecedorId === fornId));
    const fornObj = listaAutopeças.find(f => f.id === fornId);
    
    const updatedCotacoes = [
      ...filtered,
      {
        id: crypto.randomUUID(),
        itemOSId: itemId,
        fornecedorId: fornId,
        fornecedorNome: fornObj ? fornObj.nome : 'Fornecedor',
        precoCusto: safeVal
      }
    ];

    handleUpdateOS(selectedOS.id, { cotacoesFornecedores: updatedCotacoes });
  };

  const handleAplicarRateioNaOS = () => {
    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
    if (pecasAtivas.length === 0) {
      toast.warning("Nenhuma peça para aplicar o rateio.");
      return;
    }

    const novosItens = selectedOS.itens.map(item => {
      if (item.tipo === 'peca' && !item.desmarcado) {
        const melhor = analiseMatriz.menorPrecoPorItem[item.id];
        if (melhor) {
          const margem = item.margemLucro !== undefined ? item.margemLucro : 30;
          const novoValorVenda = melhor.preco * (1 + margem / 100);
          return {
            ...item,
            valorCusto: melhor.preco,
            valorUnitario: Number(novoValorVenda.toFixed(2))
          };
        }
      }
      return item;
    });

    handleUpdateOS(selectedOS.id, { itens: novosItens });
    toast.success(`⚡ Menores custos do rateio de cotações aplicados na OS! Economia de R$ ${analiseMatriz.economiaRateio.toFixed(2)}.`);
  };

  const handleEnviarRelatorioCotacaoWhatsApp = () => {
    const gestorFone = (data.oficinaConfig?.whatsapp || '24999890127').replace(/\D/g, '');
    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);

    let msg = `🤖 *ANÁLISE DE COTAÇÃO DE AUTOPEÇAS - CARLOS IA*\n`;
    msg += `*Oficina:* ${data.oficinaConfig?.nome || 'MAZINHO CAR SERVICE'}\n`;
    msg += `*OS:* #${String(selectedOS.numero).padStart(4, '0')} | *Veículo:* ${carro?.modelo || 'N/I'} (${carro?.placa || ''})\n\n`;

    msg += `📊 *MATRIZ DE COTAÇÕES DOS FORNECEDORES:*\n`;
    pecasAtivas.forEach(p => {
      msg += `\n🔹 *${p.descricao}* (${p.quantidade}x)\n`;
      fornecedoresCotação.forEach(f => {
        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
        const isMenor = analiseMatriz.menorPrecoPorItem[p.id]?.fornId === f.id;
        msg += `   • ${f.nome}: R$ ${val.toFixed(2)} ${isMenor ? '⭐ (Menor)' : ''}\n`;
      });
    });

    msg += `\n🏆 *CAMPEÃO EM COMPRA CONCENTRADA (PACOTE ÚNICO):*\n`;
    if (analiseMatriz.campeaoGeral) {
      msg += `• *${analiseMatriz.campeaoGeral.nome}*: R$ ${analiseMatriz.campeaoGeral.total.toFixed(2)}\n`;
    }

    msg += `\n⚡ *ESTRATÉGIA DE RATEIO INTELIGENTE (MENOR PREÇO POR ITEM):*\n`;
    msg += `• *Custo Total Fracionado:* R$ ${analiseMatriz.totalRateio.toFixed(2)}\n`;
    msg += `• *Economia Líquida com Rateio:* R$ ${analiseMatriz.economiaRateio.toFixed(2)} (${analiseMatriz.porcentagemEconomia.toFixed(1)}% de economia)\n\n`;

    msg += `💡 *Parecer do Carlos IA:*\n"Recomendo efetuar a compra fracionada pelo rateio para economizar R$ ${analiseMatriz.economiaRateio.toFixed(2)} e garantir a maior margem na OS."\n\n`;
    msg += `_Relatório gerado pelo Painel Mazinho Car Service_`;

    window.open(`https://wa.me/55${gestorFone}?text=${encodeURIComponent(msg)}`, '_blank');
    toast.success("Abrindo WhatsApp para enviar a análise de cotações do Carlos IA ao Gestor!");
  };

  // Filtro de Mecânicos
  const mecanicos = useMemo(() => {
    return data.usuarios.filter(u => u.ativo && (u.perfil === 'mecanico' || u.perfil === 'admin' || u.perfil === 'gerente'));
  }, [data.usuarios]);

  // Cálculos Financeiros da OS
  const subtotalServicosBruto = useMemo(() => {
    return servicoItens.reduce((acc, item) => {
      if (item.desmarcado) return acc;
      return acc + (item.quantidade * item.valorUnitario);
    }, 0);
  }, [servicoItens]);

  const subtotalServicosComDescontoItem = useMemo(() => {
    return servicoItens.reduce((acc, item) => {
      return acc + getItemSubtotal(item);
    }, 0);
  }, [servicoItens]);

  const subtotalPecasBruto = useMemo(() => {
    return pecaItens.reduce((acc, item) => {
      if (item.desmarcado) return acc;
      return acc + (item.quantidade * item.valorUnitario);
    }, 0);
  }, [pecaItens]);

  const subtotalPecasComDescontoItem = useMemo(() => {
    return pecaItens.reduce((acc, item) => {
      return acc + getItemSubtotal(item);
    }, 0);
  }, [pecaItens]);

  // Descontos Globais / Adicionais
  const descAdicionalServicosReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalServicosComDescontoItem,
      selectedOS.descontoAdicionalServicos,
      selectedOS.tipoDescontoAdicionalServicos
    );
  }, [subtotalServicosComDescontoItem, selectedOS.descontoAdicionalServicos, selectedOS.tipoDescontoAdicionalServicos]);

  const descAdicionalPecasReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalPecasComDescontoItem,
      selectedOS.descontoAdicionalPecas,
      selectedOS.tipoDescontoAdicionalPecas
    );
  }, [subtotalPecasComDescontoItem, selectedOS.descontoAdicionalPecas, selectedOS.tipoDescontoAdicionalPecas]);

  const totalServicosFinal = Math.max(0, subtotalServicosComDescontoItem - descAdicionalServicosReais);
  const totalPecasFinal = Math.max(0, subtotalPecasComDescontoItem - descAdicionalPecasReais);

  const subtotalGeralSemDescGeral = totalServicosFinal + totalPecasFinal;

  const descAdicionalGeralReais = useMemo(() => {
    return getGroupDiscountInReais(
      subtotalGeralSemDescGeral,
      selectedOS.descontoAdicionalGeral,
      selectedOS.tipoDescontoAdicionalGeral
    );
  }, [subtotalGeralSemDescGeral, selectedOS.descontoAdicionalGeral, selectedOS.tipoDescontoAdicionalGeral]);

  const totalGeralOSCalculado = Math.max(0, subtotalGeralSemDescGeral - descAdicionalGeralReais);

  // Handlers para Atualização de Custo e Margem das Peças
  const handleItemCostChange = (item: ItemOS, cost: number) => {
    const safeCost = Math.max(0, cost);
    const margem = item.margemLucro !== undefined ? item.margemLucro : 30;
    const newValorUnitario = safeCost * (1 + margem / 100);

    handleUpdateOS(selectedOS.id, {
      itens: selectedOS.itens.map(i => i.id === item.id ? {
        ...i,
        valorCusto: safeCost,
        margemLucro: margem,
        valorUnitario: Number(newValorUnitario.toFixed(2))
      } : i)
    });
  };

  const handleItemMarginChange = (item: ItemOS, margin: number) => {
    const safeMargin = Math.max(0, margin);
    const cost = item.valorCusto || (item.valorUnitario / (1 + (item.margemLucro || 30) / 100)) || 0;
    const newValorUnitario = cost * (1 + safeMargin / 100);

    handleUpdateOS(selectedOS.id, {
      itens: selectedOS.itens.map(i => i.id === item.id ? {
        ...i,
        valorCusto: Number(cost.toFixed(2)),
        margemLucro: safeMargin,
        valorUnitario: Number(newValorUnitario.toFixed(2))
      } : i)
    });
  };

  const handleItemSalePriceChange = (item: ItemOS, salePrice: number) => {
    const safeSale = Math.max(0, salePrice);
    let margem = item.margemLucro || 0;
    if (item.valorCusto && item.valorCusto > 0) {
      margem = ((safeSale - item.valorCusto) / item.valorCusto) * 100;
    }

    handleUpdateOS(selectedOS.id, {
      itens: selectedOS.itens.map(i => i.id === item.id ? {
        ...i,
        margemLucro: Number(margem.toFixed(1)),
        valorUnitario: safeSale
      } : i)
    });
  };

  // ===== LÓGICA DE CONTROLE E REUSO DE ESTOQUE PRÓPRIO =====
  // Localiza o produto no cadastro de estoque por id ou nome/código/sku
  const findProdutoInStock = React.useCallback((descricao: string, produtoId?: string): Produto | undefined => {
    if (!data.produtos || data.produtos.length === 0) return undefined;
    if (produtoId) {
      const p = data.produtos.find(prod => prod.id === produtoId);
      if (p) return p;
    }
    const descNorm = descricao.trim().toLowerCase();
    if (!descNorm) return undefined;

    return data.produtos.find(p => {
      const pName = p.nome.trim().toLowerCase();
      const pSku = p.sku?.trim().toLowerCase();
      const pCod = p.codigo?.trim().toLowerCase();
      return pName === descNorm || (pSku && pSku === descNorm) || (pCod && pCod === descNorm) || pName.includes(descNorm) || descNorm.includes(pName);
    });
  }, [data.produtos]);

  // Usar peça do estoque próprio da oficina (preenche custo e desmarca da cotação com fornecedores externos)
  const handleUsarEstoqueProprio = (item: ItemOS, prod: Produto) => {
    const custoEstoque = prod.precoCusto || 0;
    const margem = item.margemLucro !== undefined ? item.margemLucro : (data.oficinaConfig?.percentualGanhoPeca || 30);
    const valorVenda = custoEstoque > 0 ? custoEstoque * (1 + margem / 100) : (item.valorUnitario || prod.precoVenda);

    const novosItens = selectedOS.itens.map(i => i.id === item.id ? {
      ...i,
      produtoId: prod.id,
      valorCusto: Number(custoEstoque.toFixed(2)),
      valorUnitario: Number(valorVenda.toFixed(2)),
      desmarcado: true, // Exclui da cotação de fornecedores externos
      statusPeca: 'estoque' as StatusPeca
    } : i);

    handleUpdateOS(selectedOS.id, { itens: novosItens });
    toast.success(`📦 Peça "${item.descricao}" será retirada do ESTOQUE PRÓPRIO (${prod.estoque} un. dispon). Cotação externa cancelada para esta peça!`);
  };

  // Reincluir peça na cotação com autopeças externas
  const handleReincluirNaCotacaoExterna = (item: ItemOS) => {
    const novosItens = selectedOS.itens.map(i => i.id === item.id ? {
      ...i,
      desmarcado: false,
      statusPeca: 'a_comprar' as StatusPeca
    } : i);

    handleUpdateOS(selectedOS.id, { itens: novosItens });
    toast.info(`Peça "${item.descricao}" reincluída na cotação externa com fornecedores.`);
  };

  // Garante que todo material/peça da OS passe obrigatoriamente pelo controle de estoque (Entrada/Saída para OS)
  const handleGarantirSincronizacaoEstoque = () => {
    if (pecaItens.length === 0) {
      toast.info("Nenhuma peça nesta OS para sincronizar com o estoque.");
      return;
    }

    let adicionados = 0;
    const novosProdutos = [...(data.produtos || [])];

    pecaItens.forEach(p => {
      const jaNoEstoque = findProdutoInStock(p.descricao, p.produtoId);
      if (!jaNoEstoque) {
        const prodId = p.produtoId || crypto.randomUUID();
        novosProdutos.push({
          id: prodId,
          nome: p.descricao.trim().toUpperCase(),
          categoria: 'Peças O.S.',
          unidade: 'UN',
          estoque: 0, // Entrou e saiu no mesmo momento para o serviço do veículo
          estoqueMinimo: 1,
          precoCusto: p.valorCusto || 0,
          precoVenda: p.valorUnitario || 0,
          ativo: true
        });
        adicionados++;
      }
    });

    if (adicionados > 0) {
      setData(prev => ({ ...prev, produtos: novosProdutos }));
      toast.success(`📦 ${adicionados} item(ns) registrado(s) no Controle de Estoque (Fluxo de Entrada e Baixa Ativa em OS)!`);
    } else {
      toast.info("Todas as peças desta OS já constam devidamente cadastradas no Controle de Estoque.");
    }
  };

  // Aplicar % de Margem Global em todas as peças
  const handleApplyGlobalMargin = () => {
    if (pecaItens.length === 0) {
      toast.error("Nenhuma peça disponível para aplicar a margem.");
      return;
    }

    const margemNum = Number(margemGlobalMassa) || 0;
    const novosItens = selectedOS.itens.map(item => {
      if (item.tipo !== 'peca') return item;
      const cust = item.valorCusto || (item.valorUnitario / 1.3) || 0;
      const novoPreco = cust > 0 ? cust * (1 + margemNum / 100) : item.valorUnitario;
      return {
        ...item,
        valorCusto: Number(cust.toFixed(2)),
        margemLucro: margemNum,
        valorUnitario: Number(novoPreco.toFixed(2))
      };
    });

    handleUpdateOS(selectedOS.id, { itens: novosItens });
    toast.success(`Margem de ${margemNum}% de ganho aplicada em todas as peças!`);
  };

  // Disparar Cotação para Autopeças via WhatsApp
  const handleConfirmSendCotacaoWhatsApp = () => {
    if (selectedAutopeças.length === 0) {
      toast.error("Selecione pelo menos uma autopeças para enviar a cotação.");
      return;
    }

    const pecasParaCotar = pecaItens.filter(p => !p.desmarcado);
    if (pecasParaCotar.length === 0) {
      toast.error("Nenhuma peça ativa para cotar.");
      return;
    }

    const veiculoInfo = carro ? `${carro.marca} ${carro.modelo} ${carro.anoFabricacao || ''} - Placa: ${carro.placa}` : 'Veículo não informado';
    const numOS = selectedOS.numero || selectedOS.id.slice(0, 6);

    let msg = `*COTAÇÃO DE AUTOPEÇAS*\n`;
    msg += `*O.S. nº:* #${numOS}\n`;
    msg += `*Veículo:* ${veiculoInfo}\n\n`;
    msg += `Olá! Solicitamos cotação de preços e disponibilidade para as seguintes peças:\n\n`;

    pecasParaCotar.forEach((p, index) => {
      msg += `${index + 1}. *${p.descricao.toUpperCase()}*\n`;
      msg += `   • Quantidade: ${p.quantidade} un.\n`;
      if (p.qualidade) msg += `   • Qualidade/Linha: ${p.qualidade.replace('_', ' ').toUpperCase()}\n`;
    });

    msg += `\nPor favor, informe o valor de custo unitário e disponibilidade. Obrigado!`;

    selectedAutopeças.forEach(fornId => {
      const forn = listaAutopeças.find(f => f.id === fornId);
      if (forn && forn.telefone) {
        const telLimpo = forn.telefone.replace(/\D/g, '');
        const url = `https://wa.me/55${telLimpo}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank');
      }
    });

    // Inicializar cotações na O.S. (com valor de custo 0) e no estado local para as autopeças selecionadas
    const currentCotacoes = [...(selectedOS.cotacoesFornecedores || [])];
    selectedAutopeças.forEach(fornId => {
      const forn = listaAutopeças.find(f => f.id === fornId);
      pecasParaCotar.forEach(p => {
        const exists = currentCotacoes.some(c => c.itemOSId === p.id && c.fornecedorId === fornId);
        if (!exists) {
          currentCotacoes.push({
            id: crypto.randomUUID(),
            itemOSId: p.id,
            fornecedorId: fornId,
            fornecedorNome: forn ? forn.nome : 'Fornecedor',
            precoCusto: 0
          });
        }
      });
    });

    handleUpdateOS(selectedOS.id, { cotacoesFornecedores: currentCotacoes });

    setCotacoesMatriz(prev => {
      const copy = { ...prev };
      selectedAutopeças.forEach(fornId => {
        pecasParaCotar.forEach(p => {
          if (!copy[p.id]) copy[p.id] = {};
          if (copy[p.id][fornId] === undefined) {
            copy[p.id][fornId] = 0;
          }
        });
      });
      return copy;
    });

    setShowEnviarCotacaoModal(false);
    toast.success(`Cotação disparada via WhatsApp para ${selectedAutopeças.length} autopeças!`);
  };

  // Enviar Orçamento / Proposta para o Cliente via WhatsApp
  const handleSendOrcamentoWhatsApp = () => {
    const telCliente = cliente?.telefone ? cliente.telefone.replace(/\D/g, '') : '';
    const numOS = selectedOS.numero || selectedOS.id.slice(0, 6);
    const veiculoStr = carro ? `${carro.marca} ${carro.modelo} - Placa: ${carro.placa}` : 'Veículo';

    let msg = `*ORÇAMENTO / PROPOSTA COMERCIAL*\n`;
    msg += `*Oficina:* CARCONTROL Elite Service\n`;
    msg += `*Cliente:* ${cliente?.nome || 'Cliente'}\n`;
    msg += `*Veículo:* ${veiculoStr}\n`;
    msg += `*O.S.:* #${numOS}\n\n`;

    if (servicoItens.length > 0) {
      msg += `*SERVIÇOS DE MÃO DE OBRA:*\n`;
      servicoItens.forEach(s => {
        msg += `• ${s.descricao} (${s.quantidade}x) - R$ ${(s.quantidade * s.valorUnitario).toFixed(2)}\n`;
      });
      msg += `\n`;
    }

    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
    if (pecasAtivas.length > 0) {
      msg += `*PEÇAS E COMPONENTES:*\n`;
      pecasAtivas.forEach(p => {
        msg += `• ${p.descricao} (${p.quantidade}x) - R$ ${(p.quantidade * p.valorUnitario).toFixed(2)}\n`;
      });
      msg += `\n`;
    }

    msg += `*Resumo Financeiro:*\n`;
    msg += `• Subtotal Serviços: R$ ${totalServicosFinal.toFixed(2)}\n`;
    msg += `• Subtotal Peças: R$ ${totalPecasFinal.toFixed(2)}\n`;
    msg += `*VALOR TOTAL FINAL: R$ ${totalGeralOSCalculado.toFixed(2)}*\n\n`;

    if (selectedOS.formaPagamento) {
      msg += `*Forma de Pagamento:* ${selectedOS.formaPagamento.toUpperCase()}`;
      if (selectedOS.parcelas && selectedOS.parcelas > 1) {
        msg += ` (em até ${selectedOS.parcelas}x)`;
      }
      msg += `\n`;
    } else {
      msg += `*Formas de Pagamento:* Pix, Cartão de Crédito até 12x, Dinheiro ou Boleto\n`;
    }

    if (selectedOS.previsaoEntrega) {
      msg += `*Previsão de Entrega:* ${selectedOS.previsaoEntrega}\n`;
    }

    msg += `\nAguardamos sua autorização para iniciar o serviço!`;

    if (telCliente) {
      window.open(`https://wa.me/55${telCliente}?text=${encodeURIComponent(msg)}`, '_blank');
      toast.success("Abrindo WhatsApp para enviar o orçamento ao cliente...");
    } else {
      toast.warning("Telefone do cliente não cadastrado. Copiando texto do orçamento para a área de transferência.");
      navigator.clipboard.writeText(msg);
    }
  };

  // Salvar Forma de Pagamento e Nota Fiscal
  const handleSaveFormaPgto = () => {
    handleUpdateOS(selectedOS.id, {
      formaPagamento: formaPgtoLocal,
      parcelas: parcelasLocal,
      entrada: entradaLocal,
      numeroNF: numeroNFLocal,
      valorNotaFiscal: totalGeralOSCalculado
    });
    setShowFormaPgtoModal(false);
    toast.success("Forma de pagamento e dados fiscais atualizados com sucesso!");
  };

  // Ação de Serviço Concluído
  const handleConcluirServico = () => {
    handleUpdateOS(selectedOS.id, {
      statusId: 'wf_finalizado'
    });
    toast.success("Serviço marcado como CONCLUÍDO!");
  };

  // Ação de Excluir OS
  const handleExcluirOS = () => {
    if (confirm("Deseja realmente limpar todos os itens ou cancelar esta cotação?")) {
      handleUpdateOS(selectedOS.id, { itens: [] });
      toast.warning("Todos os itens foram excluídos da cotação.");
    }
  };

  // Exportar XML
  const handleExportarXML = () => {
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<OrdemServico id="${selectedOS.id}" numero="${selectedOS.numero || 0}">
  <Cliente>${cliente?.nome || ''}</Cliente>
  <Veiculo>${carro?.placa || ''}</Veiculo>
  <ValorTotal>${totalGeralOSCalculado.toFixed(2)}</ValorTotal>
  <Itens>
    ${selectedOS.itens.map(i => `<Item tipo="${i.tipo}" qtd="${i.quantidade}" valor="${i.valorUnitario}">${i.descricao}</Item>`).join('\n    ')}
  </Itens>
</OrdemServico>`;

    const blob = new Blob([xmlContent], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OS_${selectedOS.numero || selectedOS.id.slice(0, 6)}.xml`;
    a.click();
    toast.success("Arquivo XML exportado com sucesso!");
  };

  // Confirmar Serviço Avulso ou Abrir Kit de Peças
  const handleConfirmAddServico = () => {
    if (!novoServicoNome.trim()) {
      toast.error("Informe o nome do serviço.");
      return;
    }

    const servCad = (data.servicos || []).find((s: Servico) => 
      s.nome.toLowerCase() === novoServicoNome.trim().toLowerCase()
    );
    const kit = getKitPecasParaServico(novoServicoNome.trim(), servCad, data, carro);

    // Se o serviço tiver kit de peças sugerido ou cadastrado, abre o modal de kit
    if (kit.length > 0) {
      setServicoParaKit({
        nome: novoServicoNome.trim(),
        preco: novoServicoPreco,
        quantidade: novoServicoQtd,
        mecanicoId: novoServicoMecanicoId || undefined
      });
      setShowAddServicoModal(false);
      setShowServicoKitModal(true);
      return;
    }

    const novo: ItemOS = {
      id: crypto.randomUUID(),
      descricao: novoServicoNome.trim(),
      tipo: 'mao_de_obra',
      quantidade: novoServicoQtd,
      valorUnitario: novoServicoPreco,
      mecanicoId: novoServicoMecanicoId || undefined,
      desmarcado: false
    };

    handleUpdateOS(selectedOS.id, { itens: [...selectedOS.itens, novo] });
    setNovoServicoNome('');
    setNovoServicoPreco(100);
    setNovoServicoQtd(1);
    setShowAddServicoModal(false);
    toast.success("Serviço adicionado!");
  };

  // Confirmação do Kit Inteligente de Peças
  const handleConfirmKitModal = (payload: {
    servico: { nome: string; preco: number; quantidade: number; mecanicoId?: string };
    pecas: Array<{ nome: string; quantidade: number; precoUnitario: number; precoCusto?: number }>;
  }) => {
    const novosItens: ItemOS[] = [];

    // Mão de Obra
    novosItens.push({
      id: crypto.randomUUID(),
      descricao: payload.servico.nome,
      tipo: 'mao_de_obra',
      quantidade: payload.servico.quantidade,
      valorUnitario: payload.servico.preco,
      mecanicoId: payload.servico.mecanicoId,
      desmarcado: false
    });

    // Peças vinculadas
    payload.pecas.forEach(p => {
      const stockProd = findProdutoInStock(p.nome);
      const temEstoque = stockProd && stockProd.estoque >= p.quantidade;
      const custo = p.precoCusto || (p.precoUnitario * 0.65);
      const margem = custo > 0 ? ((p.precoUnitario - custo) / custo) * 100 : 30;

      novosItens.push({
        id: crypto.randomUUID(),
        produtoId: stockProd?.id,
        descricao: p.nome,
        tipo: 'peca',
        quantidade: p.quantidade,
        valorCusto: Number(custo.toFixed(2)),
        margemLucro: Number(margem.toFixed(1)),
        valorUnitario: Number(p.precoUnitario.toFixed(2)),
        qualidade: 'primeira_linha',
        desmarcado: temEstoque,
        statusPeca: temEstoque ? 'estoque' : 'a_comprar'
      });
    });

    handleUpdateOS(selectedOS.id, {
      itens: [...selectedOS.itens, ...novosItens]
    });

    setNovoServicoNome('');
    setNovoServicoPreco(100);
    setNovoServicoQtd(1);
    setServicoParaKit(null);
    setShowServicoKitModal(false);
  };

  // Executar Estimativa de Mercado com Carlos IA
  const handleEstimarMercadoCarlos = async (pecaNome: string) => {
    if (!pecaNome.trim()) {
      toast.error("Digite o nome da peça para estimar.");
      return;
    }

    setIsEstimatingMarket(true);
    try {
      const vehDesc = carro ? `${carro.marca || ''} ${carro.modelo || ''} ${carro.ano || ''}`.trim() : 'Veículo';
      const result = await estimateMarketPriceWithCarlos(pecaNome, vehDesc, novaPecaMargem);
      setEstimativaMercado(result);
      setNovaPecaPrecoCusto(result.avgCost);
      toast.success("Estimativa de mercado (1ª Linha) calculada com sucesso!");
    } catch {
      toast.error("Não foi possível calcular a estimativa de mercado no momento.");
    } finally {
      setIsEstimatingMarket(false);
    }
  };

  // Confirmar Peça Avulsa
  const handleConfirmAddPeca = () => {
    if (!novaPecaNome.trim()) {
      toast.error("Informe a descrição da peça.");
      return;
    }
    const custoInput = Math.max(0, novaPecaPrecoCusto);
    const margem = Math.max(0, novaPecaMargem);

    // Verifica se a peça já existe no controle de estoque
    const stockProd = findProdutoInStock(novaPecaNome);
    const temEstoque = stockProd && stockProd.estoque >= novaPecaQtd;

    let prodId = stockProd?.id;
    let finalCusto = custoInput;

    if (stockProd) {
      if (stockProd.precoCusto > 0) finalCusto = stockProd.precoCusto;
    } else {
      // Registra a peça no Controle de Estoque (para garantir rastreamento de entrada/saída)
      prodId = crypto.randomUUID();
      const newProd: Produto = {
        id: prodId,
        nome: novaPecaNome.trim().toUpperCase(),
        categoria: 'Peças O.S.',
        unidade: 'UN',
        estoque: 0, // Entrada e saída direta para a OS
        estoqueMinimo: 1,
        precoCusto: custoInput,
        precoVenda: Number((custoInput * (1 + margem / 100)).toFixed(2)),
        ativo: true
      };
      setData(prev => ({
        ...prev,
        produtos: [...(prev.produtos || []), newProd]
      }));
    }

    const precoVenda = finalCusto * (1 + margem / 100);

    const novo: ItemOS = {
      id: crypto.randomUUID(),
      produtoId: prodId,
      descricao: novaPecaNome.trim(),
      tipo: 'peca',
      quantidade: novaPecaQtd,
      valorCusto: Number(finalCusto.toFixed(2)),
      margemLucro: margem,
      valorUnitario: Number(precoVenda.toFixed(2)),
      qualidade: novaPecaQualidade,
      desmarcado: temEstoque, // Se tem estoque próprio, já exlui da cotação externa!
      statusPeca: temEstoque ? 'estoque' : 'a_comprar'
    };

    handleUpdateOS(selectedOS.id, { itens: [...selectedOS.itens, novo] });
    setNovaPecaNome('');
    setNovaPecaPrecoCusto(30);
    setNovaPecaMargem(30);
    setNovaPecaQtd(1);
    setShowAddPecaModal(false);

    if (temEstoque) {
      toast.success(`📦 Peça encontrada no Estoque! Marcada para baixa direta (${stockProd.estoque} un. dispon) e excluída da cotação externa.`);
    } else {
      toast.success("Peça adicionada à OS e vinculada ao Controle de Estoque!");
    }
  };

  // Remover Item
  const handleRemoveItem = (itemId: string) => {
    handleUpdateOS(selectedOS.id, {
      itens: selectedOS.itens.filter(i => i.id !== itemId)
    });
    toast.info("Item removido da cotação.");
  };

  // Alternar marcação de peça
  const handleTogglePecaMarcada = (item: ItemOS) => {
    const novodesmarcado = !item.desmarcado;
    updateItemValue(item.id, 'desmarcado', novodesmarcado);
  };

  return (
    <div className="space-y-8">
      {/* ===== BARRA DE AÇÕES SUPERIOR (EXATA ÀS IMAGENS DO USUÁRIO) ===== */}
      <div className="bg-card border border-border rounded-[2rem] p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onGenerateProposal}
            className="bg-[#6c757d] hover:bg-[#5a6268] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            Voltar
          </button>

          <button
            type="button"
            onClick={() => toast.info("Edição ativada! Você pode ajustar valores, quantidades e % de ganho nas tabelas abaixo.")}
            className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            <Edit className="w-3.5 h-3.5" /> Editar
          </button>

          <button
            type="button"
            onClick={() => setShowEnviarCotacaoModal(true)}
            className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4 text-emerald-300 fill-emerald-300/20" /> Enviar Cotação
          </button>

          <button
            type="button"
            onClick={() => setShowPrintCotacaoModal(true)}
            className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Imprimir Cotação
          </button>

          <button
            type="button"
            onClick={handleSendOrcamentoWhatsApp}
            className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4 text-emerald-300 fill-emerald-300/20" /> Enviar Orçamento
          </button>

          <button
            type="button"
            onClick={() => setShowMaisOpcoes(!showMaisOpcoes)}
            className="bg-[#d9531e] hover:bg-[#bf4415] text-white font-black text-xs px-5 py-2.5 rounded-full transition-all shadow-sm flex items-center gap-1.5"
          >
            {showMaisOpcoes ? (
              <>
                <X className="w-3.5 h-3.5" /> Fechar Opções
              </>
            ) : (
              <>
                <Sliders className="w-3.5 h-3.5" /> Mais Opções
              </>
            )}
          </button>
        </div>

        {/* LINHA SECUNDÁRIA EXPANDIDA DE BOTÕES (EXATA À SEGUNDA IMAGEM DO USUÁRIO) */}
        {showMaisOpcoes && (
          <div className="bg-secondary/40 border border-border rounded-2xl p-3 flex flex-wrap items-center justify-start gap-2.5 shadow-inner animate-in fade-in slide-in-from-top-2">
            <button
              type="button"
              onClick={handleExcluirOS}
              className="bg-[#e04859] hover:bg-[#c93646] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Excluir
            </button>

            <button
              type="button"
              onClick={() => setShowFormaPgtoModal(true)}
              className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" /> Forma de Pgto / NF
            </button>

            <button
              type="button"
              onClick={() => setShowConteudoModal(true)}
              className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" /> Conteúdo
            </button>

            <button
              type="button"
              onClick={() => setShowImagensModal(true)}
              className="bg-[#5fa8a8] hover:bg-[#4b9292] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" /> Imagens
            </button>

            <button
              type="button"
              onClick={handleConcluirServico}
              className="bg-[#5fa8a8] hover:bg-[#4b9292] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Serviço Concluído
            </button>

            <button
              type="button"
              onClick={() => setShowPrintOrcamentoModal(true)}
              className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir Orçamento
            </button>

            <button
              type="button"
              onClick={() => setShowPrintOSModal(true)}
              className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimir OS
            </button>

            <button
              type="button"
              onClick={handleExportarXML}
              className="bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs px-4 py-2 rounded-full transition-all shadow-sm flex items-center gap-1.5"
            >
              <FileCode className="w-3.5 h-3.5" /> Exportar XML
            </button>
          </div>
        )}
      </div>

      {/* BARRA DE BUSCA RÁPIDA NO CATÁLOGO */}
      <div className="bg-card border border-border rounded-[2rem] p-5 shadow-md">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input 
              value={buscaItem} 
              onChange={e => { setBuscaItem(e.target.value); setShowSugestoes(true); }} 
              placeholder="Digite para buscar peças ou serviços no catálogo da oficina..." 
              className="w-full bg-secondary/60 border border-border rounded-xl pl-11 pr-12 py-3 text-xs font-bold text-foreground outline-none focus:border-primary shadow-inner transition-all"
            />
            <button 
              onClick={() => setShowScanner(true)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-all"
              title="Escanear Código de Barras"
            >
              <ScanBarcode className="w-4 h-4" />
            </button>

            {/* Dropdown de Sugestões de Busca */}
            {showSugestoes && sugestoesItems.length > 0 && (
              <div className="absolute z-30 top-full mt-2 w-full bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in">
                {sugestoesItems.map((item) => (
                  <button 
                    key={item.id} 
                    onClick={() => addItemOS(item.tipo || 'peca', item)} 
                    className="w-full text-left px-5 py-3 hover:bg-primary/5 border-b border-border last:border-0 flex items-center justify-between group transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${item.tipo === 'peca' ? 'bg-blue-500/10 text-blue-600' : 'bg-amber-500/10 text-amber-600'}`}>
                        {item.tipo === 'peca' ? <Database className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground uppercase">{item.nome}</p>
                        <p className="text-[9px] text-muted-foreground font-bold uppercase">{item.tipo === 'peca' ? 'Peça / Componente' : 'Mão de Obra / Serviço'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-primary">R$ {(item.precoVenda || item.precoBase || 0).toFixed(2)}</span>
                      <Plus className="w-4 h-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddServicoModal(true)}
              className="px-4 py-3 bg-amber-500/10 text-amber-600 border border-amber-500/20 rounded-xl font-bold text-xs uppercase hover:bg-amber-500 hover:text-white transition-all flex items-center gap-1.5 shrink-0"
            >
              <Wrench className="w-4 h-4" /> + Serviço
            </button>
            <button
              onClick={() => setShowAddPecaModal(true)}
              className="px-4 py-3 bg-blue-500/10 text-blue-600 border border-blue-500/20 rounded-xl font-bold text-xs uppercase hover:bg-blue-500 hover:text-white transition-all flex items-center gap-1.5 shrink-0"
            >
              <Package className="w-4 h-4" /> + Peça / Item
            </button>
          </div>
        </div>
      </div>

      {/* SEÇÃO 1: TABELA DE SERVIÇOS */}
      <div className="bg-card border border-border rounded-[2.5rem] overflow-hidden shadow-sm">
        <div className="p-6 border-b border-border bg-secondary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-xl">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-wide">Serviços da Ordem de Serviço</h3>
              <p className="text-[11px] text-muted-foreground">Mão de obra e serviços prestados pela oficina</p>
            </div>
          </div>

          <button 
            onClick={() => setShowAddServicoModal(true)}
            className="px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-black uppercase hover:opacity-90 transition-all flex items-center gap-1.5 shadow-md shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" /> Adicionar Serviço
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-secondary/40 text-muted-foreground text-left border-b border-border">
                <th className="py-3 px-4 font-black uppercase text-[10px] tracking-wider text-left min-w-[200px]">Serviço</th>
                <th className="py-3 px-2 font-black uppercase text-[10px] tracking-wider text-left w-40 sm:w-44">Mecânico Responsável</th>
                <th className="py-3 px-2 text-center font-black uppercase text-[10px] tracking-wider w-24">Qtd / Horas</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-28">Preço Unitário</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-32">Desconto</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-28">Preço Total</th>
                <th className="py-3 px-3 text-center font-black uppercase text-[10px] tracking-wider w-20">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {servicoItens.map(item => {
                const subtotalItem = (item.quantidade * item.valorUnitario) - (item.desconto || 0);
                return (
                  <tr key={item.id} className="hover:bg-secondary/20 transition-colors group">
                    <td className="py-2.5 px-4 align-middle">
                      <textarea
                        rows={item.descricao.length > 32 ? 2 : 1}
                        value={item.descricao}
                        onChange={e => updateItemValue(item.id, 'descricao', e.target.value)}
                        placeholder="Nome do serviço..."
                        className="w-full bg-transparent font-bold text-foreground uppercase border-b border-transparent hover:border-border focus:border-primary outline-none text-xs resize-none break-words whitespace-normal leading-snug py-1"
                      />
                    </td>

                    <td className="py-2.5 px-2 align-middle">
                      <select
                        value={item.mecanicoId || ''}
                        onChange={e => updateItemValue(item.id, 'mecanicoId', e.target.value)}
                        className="w-full bg-secondary/50 border border-border rounded-lg px-2.5 py-1.5 font-bold text-foreground text-xs outline-none focus:border-primary"
                      >
                        <option value="">Selecione Mecânico...</option>
                        {mecanicos.map(m => (
                          <option key={m.id} value={m.id}>{m.nome}</option>
                        ))}
                      </select>
                    </td>

                    <td className="py-2.5 px-2 text-center align-middle">
                      <div className="flex items-center justify-center bg-secondary/50 rounded-lg border border-border w-20 mx-auto">
                        <button 
                          type="button"
                          onClick={() => updateItemValue(item.id, 'quantidade', Math.max(1, item.quantidade - 1))}
                          className="p-1 hover:bg-card text-muted-foreground rounded"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.quantidade}
                          onChange={e => updateItemValue(item.id, 'quantidade', Math.max(1, Number(e.target.value)))}
                          className="w-7 text-center font-bold font-mono bg-transparent outline-none text-xs"
                        />
                        <button 
                          type="button"
                          onClick={() => updateItemValue(item.id, 'quantidade', item.quantidade + 1)}
                          className="p-1 hover:bg-card text-muted-foreground rounded"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="relative inline-block w-24">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          value={item.valorUnitario || ''}
                          onChange={e => updateItemValue(item.id, 'valorUnitario', Number(e.target.value))}
                          className="w-full bg-secondary/50 border border-border rounded-lg pl-6 pr-2 py-1.5 text-right font-mono font-bold text-xs outline-none focus:border-primary"
                        />
                      </div>
                    </td>

                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="flex items-center justify-end gap-1">
                        <div className="inline-flex rounded-lg bg-secondary/80 border border-border p-0.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => updateItemValue(item.id, 'tipoDesconto', 'valor')}
                            className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                              (item.tipoDesconto || 'valor') === 'valor'
                                ? 'bg-rose-500 text-white shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            title="Desconto em Reais (R$)"
                          >
                            R$
                          </button>
                          <button
                            type="button"
                            onClick={() => updateItemValue(item.id, 'tipoDesconto', 'porcentagem')}
                            className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                              item.tipoDesconto === 'porcentagem'
                                ? 'bg-rose-500 text-white shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            title="Desconto em Porcentagem (%)"
                          >
                            %
                          </button>
                        </div>

                        <div className="relative inline-block w-16">
                          <input
                            type="number"
                            step={item.tipoDesconto === 'porcentagem' ? "0.5" : "0.01"}
                            value={item.desconto || ''}
                            onChange={e => updateItemValue(item.id, 'desconto', Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-secondary/50 border border-border rounded-lg px-2 py-1.5 text-right font-mono font-bold text-xs text-rose-600 outline-none focus:border-primary"
                          />
                        </div>
                      </div>

                      {Boolean(item.desconto) && (
                        <span className="text-[9px] font-mono text-rose-500/80 block text-right mt-0.5">
                          {item.tipoDesconto === 'porcentagem'
                            ? `- R$ ${(((item.quantidade * item.valorUnitario) * (item.desconto || 0)) / 100).toFixed(2)}`
                            : `- ${(
                                ((item.desconto || 0) / (item.quantidade * item.valorUnitario || 1)) *
                                100
                              ).toFixed(1)}%`}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-right align-middle">
                      <span className="font-mono font-bold text-foreground text-xs whitespace-nowrap">
                        R$ {subtotalItem.toFixed(2)}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-center align-middle">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setItemParaEditar(item)}
                          className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                          title="Editar Serviço"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                          title="Remover Serviço"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {servicoItens.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-muted-foreground italic">
                    Nenhum serviço adicionado. Clique no botão acima para incluir a mão de obra.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SEÇÃO 2: TABELA DE PEÇAS E PRODUTOS (COM PREÇO CUSTO + MARGEM/GANHO OFICINA) */}
      <div className="bg-card border border-border rounded-[2.5rem] overflow-hidden shadow-sm space-y-0">
        <div className="p-6 border-b border-border bg-secondary/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-500/10 text-blue-600 rounded-xl">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-wide">Peças & Lançamento de Valores da Cotação</h3>
              <p className="text-[11px] text-muted-foreground">
                Informe o valor de custo informado pela autopeça e a % de ganho (margem) da oficina para calcular a proposta ao cliente.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sincronização e Auditoria de Estoque */}
            <button
              type="button"
              onClick={handleGarantirSincronizacaoEstoque}
              className="px-3.5 py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
              title="Garante que todas as entradas e peças desta OS passem pelo Controle de Estoque"
            >
              <Package className="w-3.5 h-3.5 text-primary" /> Sincronizar c/ Estoque
            </button>

            {/* Aplicador de Margem Global em Massa */}
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl">
              <Percent className="w-4 h-4 text-amber-600" />
              <span className="text-[11px] font-bold text-foreground">Margem em Massa:</span>
              <input
                type="number"
                value={margemGlobalMassa}
                onChange={e => setMargemGlobalMassa(Number(e.target.value))}
                className="w-14 bg-card border border-border rounded px-1.5 py-0.5 text-center font-bold text-xs"
              />
              <span className="text-[11px] font-bold text-muted-foreground">%</span>
              <button
                type="button"
                onClick={handleApplyGlobalMargin}
                className="px-2.5 py-1 bg-amber-500 text-white font-bold text-[10px] uppercase rounded-lg hover:bg-amber-600 transition-all"
              >
                Aplicar
              </button>
            </div>

            <button 
              onClick={() => setShowAddPecaModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-black uppercase hover:opacity-90 transition-all flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              <Plus className="w-4 h-4" /> Adicionar Peça
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-secondary/40 text-muted-foreground text-left border-b border-border">
                <th className="py-3 px-3 text-center font-black uppercase text-[10px] tracking-wider w-14">Status</th>
                <th className="py-3 px-3 font-black uppercase text-[10px] tracking-wider min-w-[200px]">Peça / Componente</th>
                <th className="py-3 px-2 text-center font-black uppercase text-[10px] tracking-wider w-22">Qtd</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-26">Preço Custo (R$)</th>
                <th className="py-3 px-2 text-center font-black uppercase text-[10px] tracking-wider w-18">% Ganho</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-26">Preço Venda Unit.</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-32">Desconto</th>
                <th className="py-3 px-2 text-right font-black uppercase text-[10px] tracking-wider w-28">Preço Total Venda</th>
                <th className="py-3 px-3 text-center font-black uppercase text-[10px] tracking-wider w-20">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pecaItens.map(item => {
                const isDesmarcado = !!item.desmarcado;
                const costVal = item.valorCusto || 0;
                const margemVal = item.margemLucro !== undefined ? item.margemLucro : 30;
                const subtotalItem = getItemSubtotal(item);

                const stockProd = findProdutoInStock(item.descricao, item.produtoId);
                const temEstoque = stockProd && stockProd.estoque > 0;
                const retiradoDoEstoque = item.statusPeca === 'estoque' || (isDesmarcado && stockProd);

                return (
                  <tr 
                    key={item.id} 
                    className={`transition-colors group ${isDesmarcado ? 'bg-secondary/30 opacity-70' : 'hover:bg-secondary/20'}`}
                  >
                    {/* Checkbox de Incluir/Desmarcar */}
                    <td className="py-2.5 px-3 text-center align-middle">
                      <label className="inline-flex items-center justify-center cursor-pointer p-1 rounded hover:bg-secondary">
                        <input
                          type="checkbox"
                          checked={!isDesmarcado}
                          onChange={() => handleTogglePecaMarcada(item)}
                          className="w-4 h-4 rounded accent-primary cursor-pointer"
                          title={isDesmarcado ? "Clique para marcar e incluir na cotação" : "Clique para desmarcar (Cliente trouxe / Não trocar)"}
                        />
                      </label>
                    </td>

                    <td className="py-2.5 px-3 align-middle">
                      <div className="space-y-1">
                        <textarea
                          rows={item.descricao.length > 32 ? 2 : 1}
                          disabled={isDesmarcado}
                          value={item.descricao}
                          onChange={e => updateItemValue(item.id, 'descricao', e.target.value)}
                          placeholder="Nome da peça ou produto..."
                          className={`w-full bg-transparent font-bold uppercase border-b border-transparent hover:border-border focus:border-primary outline-none text-xs resize-none break-words whitespace-normal leading-snug py-1 ${isDesmarcado ? 'line-through text-muted-foreground' : 'text-foreground'} disabled:opacity-50`}
                        />

                        {/* BADGES E AÇÕES RÁPIDAS DE ESTOQUE PRÓPRIO */}
                        {retiradoDoEstoque && stockProd ? (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                              <Package className="w-3 h-3 text-blue-600" /> Retirado do Estoque Próprio ({stockProd.estoque} un. dispon)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleReincluirNaCotacaoExterna(item)}
                              className="text-[9px] font-black uppercase text-amber-600 hover:underline flex items-center gap-1"
                              title="Voltar a cotar esta peça com fornecedores autopeças"
                            >
                              ↩ Cotar Fora
                            </button>
                          </div>
                        ) : temEstoque ? (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Disponível no Estoque ({stockProd.estoque} un.)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUsarEstoqueProprio(item, stockProd)}
                              className="px-2.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase transition-all shadow-xs flex items-center gap-1"
                              title="Clique para tirar do estoque próprio e remover da cotação externa"
                            >
                              <Zap className="w-2.5 h-2.5" /> Tirar do Estoque
                            </button>
                          </div>
                        ) : isDesmarcado ? (
                          <span className="inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 border border-amber-500/20">
                            ⚠️ Excluído da Cotação Externa
                          </span>
                        ) : (
                          <span className="inline-block text-[9px] font-medium text-muted-foreground/80">
                            ✓ Vinculado ao Controle de Estoque
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Quantidade */}
                    <td className="py-2.5 px-2 text-center align-middle">
                      <div className="flex items-center justify-center bg-secondary/50 rounded-lg border border-border w-20 mx-auto">
                        <button 
                          type="button"
                          disabled={isDesmarcado}
                          onClick={() => updateItemValue(item.id, 'quantidade', Math.max(1, item.quantidade - 1))}
                          className="p-1 hover:bg-card text-muted-foreground rounded disabled:opacity-50"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          disabled={isDesmarcado}
                          value={item.quantidade}
                          onChange={e => updateItemValue(item.id, 'quantidade', Math.max(1, Number(e.target.value)))}
                          className="w-7 text-center font-bold font-mono bg-transparent outline-none text-xs disabled:opacity-50"
                        />
                        <button 
                          type="button"
                          disabled={isDesmarcado}
                          onClick={() => updateItemValue(item.id, 'quantidade', item.quantidade + 1)}
                          className="p-1 hover:bg-card text-muted-foreground rounded disabled:opacity-50"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    {/* Preço de Custo informado pelas Autopeças */}
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="relative inline-block w-22">
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          disabled={isDesmarcado}
                          value={costVal || ''}
                          onChange={e => handleItemCostChange(item, Number(e.target.value))}
                          placeholder="0.00"
                          className="w-full bg-secondary/60 border border-border rounded-lg pl-5 pr-1.5 py-1.5 text-right font-mono font-bold text-xs text-blue-600 outline-none focus:border-primary disabled:opacity-50"
                        />
                      </div>
                    </td>

                    {/* % de Margem / Ganho da Oficina */}
                    <td className="py-2.5 px-2 text-center align-middle">
                      <div className="relative inline-block w-16">
                        <input
                          type="number"
                          step="1"
                          disabled={isDesmarcado}
                          value={margemVal}
                          onChange={e => handleItemMarginChange(item, Number(e.target.value))}
                          className="w-full bg-amber-500/10 border border-amber-500/30 rounded-lg pr-4 pl-1.5 py-1.5 text-center font-mono font-bold text-xs text-amber-700 outline-none focus:border-amber-500 disabled:opacity-50"
                        />
                        <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-amber-700">%</span>
                      </div>
                    </td>

                    {/* Preço de Venda Unitário Calculado */}
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="relative inline-block w-22">
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          disabled={isDesmarcado}
                          value={item.valorUnitario || ''}
                          onChange={e => handleItemSalePriceChange(item, Number(e.target.value))}
                          className="w-full bg-secondary/50 border border-border rounded-lg pl-5 pr-1.5 py-1.5 text-right font-mono font-bold text-xs text-emerald-600 outline-none focus:border-primary disabled:opacity-50"
                        />
                      </div>
                    </td>

                    {/* Desconto Individual Peça */}
                    <td className="py-2.5 px-2 text-right align-middle">
                      <div className="flex items-center justify-end gap-1">
                        <div className="inline-flex rounded-lg bg-secondary/80 border border-border p-0.5 shadow-2xs">
                          <button
                            type="button"
                            disabled={isDesmarcado}
                            onClick={() => updateItemValue(item.id, 'tipoDesconto', 'valor')}
                            className={`px-1.5 py-0.5 text-[10px] font-black rounded disabled:opacity-50 ${
                              (item.tipoDesconto || 'valor') === 'valor'
                                ? 'bg-rose-500 text-white shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            title="Desconto em Reais (R$)"
                          >
                            R$
                          </button>
                          <button
                            type="button"
                            disabled={isDesmarcado}
                            onClick={() => updateItemValue(item.id, 'tipoDesconto', 'porcentagem')}
                            className={`px-1.5 py-0.5 text-[10px] font-black rounded disabled:opacity-50 ${
                              item.tipoDesconto === 'porcentagem'
                                ? 'bg-rose-500 text-white shadow-2xs'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                            title="Desconto em Porcentagem (%)"
                          >
                            %
                          </button>
                        </div>

                        <div className="relative inline-block w-16">
                          <input
                            type="number"
                            step={item.tipoDesconto === 'porcentagem' ? "0.5" : "0.01"}
                            disabled={isDesmarcado}
                            value={item.desconto || ''}
                            onChange={e => updateItemValue(item.id, 'desconto', Number(e.target.value))}
                            placeholder="0"
                            className="w-full bg-secondary/50 border border-border rounded-lg px-1.5 py-1.5 text-right font-mono font-bold text-xs text-rose-600 outline-none focus:border-primary disabled:opacity-50"
                          />
                        </div>
                      </div>

                      {Boolean(item.desconto) && !isDesmarcado && (
                        <span className="text-[9px] font-mono text-rose-500/80 block text-right mt-0.5">
                          {item.tipoDesconto === 'porcentagem'
                            ? `- R$ ${(((item.quantidade * item.valorUnitario) * (item.desconto || 0)) / 100).toFixed(2)}`
                            : `- ${(
                                ((item.desconto || 0) / (item.quantidade * item.valorUnitario || 1)) *
                                100
                              ).toFixed(1)}%`}
                        </span>
                      )}
                    </td>

                    {/* Preço Total Venda */}
                    <td className="py-2.5 px-2 text-right align-middle">
                      <span className={`font-mono font-bold text-xs whitespace-nowrap ${isDesmarcado ? 'line-through text-muted-foreground' : 'text-emerald-600'}`}>
                        R$ {subtotalItem.toFixed(2)}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-center align-middle">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setItemParaEditar(item)}
                          className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                          title="Editar Peça"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                          title="Remover Peça"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {pecaItens.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground italic">
                    Nenhuma peça ou produto lançado nesta cotação.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SEÇÃO 3: OBSERVACÕES E PREVISÃO DE ENTREGA */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-card border border-border rounded-[2rem] p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Observações do Orçamento / Proposta
            </h4>
            <label className="flex items-center gap-2 text-[11px] font-bold text-muted-foreground cursor-pointer hover:text-foreground">
              <input
                type="checkbox"
                checked={!!selectedOS.ocultarImpressaoComentarios}
                onChange={e => handleUpdateOS(selectedOS.id, { ocultarImpressaoComentarios: e.target.checked })}
                className="w-4 h-4 rounded accent-primary"
              />
              <span>Ocultar impressão dos comentários</span>
            </label>
          </div>

          <textarea
            value={selectedOS.comentariosCotacao || ''}
            onChange={e => handleUpdateOS(selectedOS.id, { comentariosCotacao: e.target.value })}
            placeholder="Digite recomendações técnicas, observações para o cliente, detalhes da garantia..."
            rows={3}
            className="w-full bg-secondary/50 border border-border rounded-xl p-3 text-xs text-foreground outline-none focus:border-primary resize-none"
          />
        </div>

        <div className="bg-card border border-border rounded-[2rem] p-6 space-y-3 shadow-sm">
          <h4 className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" /> Previsão de Entrega
          </h4>
          <p className="text-[11px] text-muted-foreground">Data estimada para entrega do veículo ao cliente</p>
          <input
            type="date"
            value={selectedOS.previsaoEntrega || ''}
            onChange={e => handleUpdateOS(selectedOS.id, { previsaoEntrega: e.target.value })}
            className="w-full bg-secondary/50 border border-border rounded-xl px-4 py-3 text-xs font-bold font-mono text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* SEÇÃO 4: RESUMO FINANCEIRO COMPLETO DA PROPOSTA */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* VALOR SERVIÇOS */}
        <div className="bg-card border-2 border-amber-500/20 rounded-[2rem] p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span className="text-xs font-black uppercase text-amber-600 tracking-wider">Valor Total Serviços</span>
            <Wrench className="w-4 h-4 text-amber-500" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal Serviços:</span>
              <span className="font-mono font-bold text-foreground">R$ {subtotalServicosComDescontoItem.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Desconto Adicional:</span>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded-lg bg-secondary/80 border border-border p-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalServicos: 'valor' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      (selectedOS.tipoDescontoAdicionalServicos || 'valor') === 'valor'
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Reais (R$)"
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalServicos: 'porcentagem' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      selectedOS.tipoDescontoAdicionalServicos === 'porcentagem'
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Porcentagem (%)"
                  >
                    %
                  </button>
                </div>

                <div className="relative w-20">
                  <input
                    type="number"
                    step={selectedOS.tipoDescontoAdicionalServicos === 'porcentagem' ? "0.5" : "0.01"}
                    value={selectedOS.descontoAdicionalServicos || ''}
                    onChange={e => handleUpdateOS(selectedOS.id, { descontoAdicionalServicos: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full bg-secondary border border-border rounded-lg px-2 py-1 text-right font-mono font-bold text-rose-600 text-xs outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            {Boolean(selectedOS.descontoAdicionalServicos) && (
              <div className="text-right text-[10px] font-mono text-rose-500 font-semibold">
                {selectedOS.tipoDescontoAdicionalServicos === 'porcentagem'
                  ? `- R$ ${descAdicionalServicosReais.toFixed(2)} (${selectedOS.descontoAdicionalServicos}%)`
                  : `- R$ ${descAdicionalServicosReais.toFixed(2)} (${(((descAdicionalServicosReais) / (subtotalServicosComDescontoItem || 1)) * 100).toFixed(1)}%)`}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border flex justify-between items-center">
            <span className="text-xs font-black uppercase text-foreground">Total Serviços:</span>
            <span className="text-lg font-black font-mono text-amber-600">R$ {totalServicosFinal.toFixed(2)}</span>
          </div>
        </div>

        {/* VALOR PEÇAS */}
        <div className="bg-card border-2 border-blue-500/20 rounded-[2rem] p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span className="text-xs font-black uppercase text-blue-600 tracking-wider">Valor Total Peças</span>
            <Package className="w-4 h-4 text-blue-500" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal Peças:</span>
              <span className="font-mono font-bold text-foreground">R$ {subtotalPecasComDescontoItem.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Desconto Adicional:</span>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded-lg bg-secondary/80 border border-border p-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalPecas: 'valor' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      (selectedOS.tipoDescontoAdicionalPecas || 'valor') === 'valor'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Reais (R$)"
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalPecas: 'porcentagem' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      selectedOS.tipoDescontoAdicionalPecas === 'porcentagem'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Porcentagem (%)"
                  >
                    %
                  </button>
                </div>

                <div className="relative w-20">
                  <input
                    type="number"
                    step={selectedOS.tipoDescontoAdicionalPecas === 'porcentagem' ? "0.5" : "0.01"}
                    value={selectedOS.descontoAdicionalPecas || ''}
                    onChange={e => handleUpdateOS(selectedOS.id, { descontoAdicionalPecas: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full bg-secondary border border-border rounded-lg px-2 py-1 text-right font-mono font-bold text-rose-600 text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {Boolean(selectedOS.descontoAdicionalPecas) && (
              <div className="text-right text-[10px] font-mono text-rose-500 font-semibold">
                {selectedOS.tipoDescontoAdicionalPecas === 'porcentagem'
                  ? `- R$ ${descAdicionalPecasReais.toFixed(2)} (${selectedOS.descontoAdicionalPecas}%)`
                  : `- R$ ${descAdicionalPecasReais.toFixed(2)} (${(((descAdicionalPecasReais) / (subtotalPecasComDescontoItem || 1)) * 100).toFixed(1)}%)`}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border flex justify-between items-center">
            <span className="text-xs font-black uppercase text-foreground">Total Peças:</span>
            <span className="text-lg font-black font-mono text-blue-600">R$ {totalPecasFinal.toFixed(2)}</span>
          </div>
        </div>

        {/* VALOR TOTAL GERAL */}
        <div className="bg-emerald-500/5 border-2 border-emerald-500/30 rounded-[2rem] p-6 space-y-4 shadow-md">
          <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
            <span className="text-xs font-black uppercase text-emerald-600 tracking-wider">Valor Total da Proposta</span>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal (Serviços + Peças):</span>
              <span className="font-mono font-bold text-foreground">R$ {subtotalGeralSemDescGeral.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground font-bold">Desconto Geral OS:</span>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded-lg bg-card border border-emerald-500/30 p-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalGeral: 'valor' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      (selectedOS.tipoDescontoAdicionalGeral || 'valor') === 'valor'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Reais (R$)"
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateOS(selectedOS.id, { tipoDescontoAdicionalGeral: 'porcentagem' })}
                    className={`px-1.5 py-0.5 text-[10px] font-black rounded ${
                      selectedOS.tipoDescontoAdicionalGeral === 'porcentagem'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Desconto em Porcentagem (%)"
                  >
                    %
                  </button>
                </div>

                <div className="relative w-20">
                  <input
                    type="number"
                    step={selectedOS.tipoDescontoAdicionalGeral === 'porcentagem' ? "0.5" : "0.01"}
                    value={selectedOS.descontoAdicionalGeral || ''}
                    onChange={e => handleUpdateOS(selectedOS.id, { descontoAdicionalGeral: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full bg-card border border-emerald-500/30 rounded-lg px-2 py-1 text-right font-mono font-bold text-rose-600 text-xs outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {Boolean(selectedOS.descontoAdicionalGeral) && (
              <div className="text-right text-[10px] font-mono text-rose-500 font-semibold">
                {selectedOS.tipoDescontoAdicionalGeral === 'porcentagem'
                  ? `- R$ ${descAdicionalGeralReais.toFixed(2)} (${selectedOS.descontoAdicionalGeral}%)`
                  : `- R$ ${descAdicionalGeralReais.toFixed(2)} (${(((descAdicionalGeralReais) / (subtotalGeralSemDescGeral || 1)) * 100).toFixed(1)}%)`}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-emerald-500/20 flex justify-between items-center">
            <span className="text-xs font-black uppercase text-foreground">Valor Final da OS:</span>
            <span className="text-2xl font-black font-mono text-emerald-600">R$ {totalGeralOSCalculado.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* ===== SEÇÃO 5: PLANILHA DE COMPARAÇÃO DE COTAÇÕES DE AUTOPEÇAS / FORNECEDORES (ABAIXO DOS VALORES) ===== */}
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] p-6 shadow-lg space-y-6">
        {/* Header da Planilha */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl border border-primary/20">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black uppercase text-foreground tracking-wide">
                  Planilha de Comparação de Cotações dos Fornecedores
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Exclusivo Carlos IA
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Matriz de comparação em tempo real entre autopeças parceiras com destaque para o <span className="font-bold text-amber-500">Campeão Geral 🏆</span> e <span className="font-bold text-emerald-500">Rateio de Menor Preço ⚡</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={handleAplicarRateioNaOS}
              className="flex-1 md:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95"
              title="Aplica os menores custos obtidos no rateio direto na OS"
            >
              <Zap className="w-4 h-4" /> Aplicar Custo do Rateio na OS
            </button>

            <button
              type="button"
              onClick={handleEnviarRelatorioCotacaoWhatsApp}
              className="flex-1 md:flex-none px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1.5"
              title="Envia a matriz de cotação e o parecer do Carlos IA via WhatsApp para o Gestor"
            >
              <MessageCircle className="w-4 h-4" /> Enviar p/ Gestor
            </button>

            <button
              type="button"
              onClick={() => setShowPrintMatrizModal(true)}
              className="px-3.5 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              title="Imprimir ou salvar PDF da Planilha Comparativa"
            >
              <Printer className="w-4 h-4" /> Imprimir / PDF
            </button>
          </div>
        </div>

        {/* Parecer Executivo do Carlos IA */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-secondary/30 border border-primary/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-primary/20 text-primary rounded-xl border border-primary/30 shrink-0 mt-1 md:mt-0">
              <Bot className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-primary tracking-wider">Parecer Técnico & Financeiro do Carlos IA</span>
                <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                  Economia Detectada!
                </span>
              </div>

              {analiseMatriz.campeaoGeral ? (
                <p className="text-xs text-foreground font-medium leading-relaxed">
                  "O fornecedor <strong className="text-amber-600">{analiseMatriz.campeaoGeral.nome}</strong> é o <span className="font-bold underline">Campeão Geral de Compra Única</span> com total de <strong>R$ {analiseMatriz.campeaoGeral.total.toFixed(2)}</strong>. Porém, efetuando o <span className="text-emerald-600 font-black">Rateio Inteligente de Menor Preço por Peça</span>, o custo total cai para <strong>R$ {analiseMatriz.totalRateio.toFixed(2)}</strong> — gerando uma <span className="bg-emerald-500 text-white font-black px-1.5 py-0.5 rounded text-[11px]">Economia Direta de R$ {analiseMatriz.economiaRateio.toFixed(2)} ({analiseMatriz.porcentagemEconomia.toFixed(1)}%)</span>!"
                </p>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Adicione peças e valores para que o Carlos IA efetue os cálculos comparativos automaticamente.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ALERTA / RESUMO DE PEÇAS EM ESTOQUE PRÓPRIO (ISENTAS DE COTAÇÃO EXTERNA) */}
        {pecaItens.filter(p => p.desmarcado || p.statusPeca === 'estoque').length > 0 && (
          <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-500/20 text-blue-600 rounded-xl shrink-0 mt-0.5">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <span className="font-black uppercase text-blue-600 tracking-wide text-xs block">
                  📦 Peças Atendidas pelo Estoque Próprio da Oficina ({pecaItens.filter(p => p.desmarcado || p.statusPeca === 'estoque').length})
                </span>
                <p className="text-muted-foreground text-[11px] mt-0.5">
                  Estes itens possuem saldo disponível no seu estoque e foram removidos da cotação externa com fornecedores de autopeças.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {pecaItens.filter(p => p.desmarcado || p.statusPeca === 'estoque').map(p => (
                <span key={p.id} className="px-2.5 py-1 rounded-lg bg-card border border-blue-500/30 text-foreground text-[10px] font-bold">
                  {p.descricao} ({p.quantidade}x) • Custo: R$ {(p.valorCusto || 0).toFixed(2)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Matriz Comparativa de Tabela */}
        {fornecedoresCotação.length === 0 ? (
          <div className="bg-secondary/20 rounded-[2rem] p-10 border border-dashed border-border flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="p-4 bg-amber-500/10 text-amber-500 rounded-full">
              <FileSpreadsheet className="w-10 h-10" />
            </div>
            <div className="max-w-md space-y-1">
              <h4 className="text-sm font-black text-foreground uppercase tracking-wide">Nenhuma autopeças ativa na planilha</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                A sua planilha de comparação está limpa! Para preenchê-la, clique em <strong className="text-amber-500 font-bold">"Enviar Cotação"</strong> no topo para selecionar as autopeças parceiras (quantas você quiser) e enviar os itens via WhatsApp. Elas aparecerão instantaneamente aqui como colunas, prontas para você digitar os preços retornados!
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-xs min-w-[800px]">
              <thead>
                <tr className="bg-secondary/60 text-muted-foreground text-left border-b border-border">
                  <th className="p-3.5 font-black uppercase text-[10px] tracking-wider">Peça / Componente</th>
                  <th className="p-3.5 text-center font-black uppercase text-[10px] tracking-wider w-20">Qtd</th>
                  {fornecedoresCotação.map(f => (
                    <th key={f.id} className="p-3.5 text-center font-black uppercase text-[10px] tracking-wider w-36 bg-secondary/30">
                      <div className="flex flex-col items-center justify-center">
                        <span>{f.nome}</span>
                        {f.fone && (
                          <span className="text-[9px] font-mono text-muted-foreground font-normal">Tel: {f.fone}</span>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="p-3.5 text-right font-black uppercase text-[10px] tracking-wider w-40 bg-emerald-500/10 text-emerald-600">
                    Melhor Preço (Rateio)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pecaItens.filter(p => !p.desmarcado).map(p => {
                  const melhor = analiseMatriz.menorPrecoPorItem[p.id];

                  return (
                    <tr key={p.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-3.5 font-bold text-foreground uppercase">
                        {p.descricao}
                      </td>

                      <td className="p-3.5 text-center font-mono font-bold">
                        {p.quantidade}x
                      </td>

                      {fornecedoresCotação.map(f => {
                        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
                        const isMenor = melhor?.fornId === f.id;

                        return (
                          <td key={f.id} className={`p-3 text-center transition-all ${isMenor ? 'bg-emerald-500/10 font-black' : ''}`}>
                            <div className="relative inline-block w-28">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">R$</span>
                              <input
                                type="number"
                                step="0.01"
                                value={val || ''}
                                onChange={e => handleUpdateMatrizPrice(p.id, f.id, Number(e.target.value))}
                                className={`w-full border rounded-lg pl-6 pr-2 py-1.5 text-center font-mono font-bold text-xs outline-none focus:ring-2 transition-all ${
                                  isMenor 
                                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30' 
                                    : 'bg-secondary/50 border-border text-foreground focus:border-primary'
                                }`}
                              />
                              {isMenor && (
                                <span className="absolute -top-2 -right-1 text-[10px]" title="Menor Preço desta Peça">⭐</span>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="p-3.5 text-right font-mono font-bold bg-emerald-500/10 text-emerald-600">
                        {melhor ? (
                          <div className="flex flex-col items-end">
                            <span className="text-xs text-emerald-600 font-black">R$ {melhor.preco.toFixed(2)}</span>
                            <span className="text-[9px] text-emerald-500 font-bold uppercase">({melhor.fornNome})</span>
                          </div>
                        ) : (
                          <span>-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {/* LINHA DE TOTAIS DA MATRIZ */}
                <tr className="bg-secondary/80 font-bold text-foreground border-t-2 border-border">
                  <td colSpan={2} className="p-4 font-black uppercase text-xs">
                    TOTAL COMPRA CONCENTRADA (PACOTE ÚNICO)
                  </td>

                  {fornecedoresCotação.map(f => {
                    const totalF = analiseMatriz.totaisPorFornecedor[f.id] || 0;
                    const isCampeao = analiseMatriz.campeaoGeral?.id === f.id;

                    return (
                      <td key={f.id} className={`p-4 text-center font-mono font-black text-xs ${isCampeao ? 'bg-amber-500/20 text-amber-600 border-x-2 border-amber-500/40' : ''}`}>
                        <div className="flex flex-col items-center">
                          <span>R$ {totalF.toFixed(2)}</span>
                          {isCampeao && (
                            <span className="mt-0.5 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                              <Trophy className="w-2.5 h-2.5" /> Campeão
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}

                  <td className="p-4 text-right font-mono font-black text-sm bg-emerald-500/20 text-emerald-600 border-l-2 border-emerald-500/40">
                    <div className="flex flex-col items-end">
                      <span>R$ {analiseMatriz.totalRateio.toFixed(2)}</span>
                      <span className="text-[9px] font-black uppercase text-emerald-600 flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5" /> Rateio Ideal
                      </span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Banner de Economia do Rateio */}
        {analiseMatriz.economiaRateio > 0 && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-emerald-600 dark:text-emerald-400">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 rounded-xl">
                <TrendingDown className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-black uppercase">Economia Direta no Custo de Aquisição das Peças</h4>
                <p className="text-[11px] opacity-90 mt-0.5">
                  Comprando com o rateio dos menores fornecedores em vez de concentrar tudo em um único lugar, a oficina economiza <strong className="font-mono text-xs">R$ {analiseMatriz.economiaRateio.toFixed(2)}</strong>.
                </p>
              </div>
            </div>

            <button
              onClick={handleAplicarRateioNaOS}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase shadow-md transition-all active:scale-95 shrink-0"
            >
              Aplicar na OS Agora
            </button>
          </div>
        )}
      </div>

      {/* BARRAS DE AÇÃO INFERIORES */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border">
        <div className="text-xs text-muted-foreground">
          Total de itens: <strong className="text-foreground">{selectedOS.itens.length}</strong> ({servicoItens.length} serviço(s), {pecaItens.filter(p => !p.desmarcado).length} peça(s) ativa(s))
        </div>

        <button 
          disabled={selectedOS.itens.length === 0}
          onClick={onGenerateProposal}
          className="group relative w-full sm:w-auto px-10 py-4 bg-emerald-600 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.15em] shadow-xl shadow-emerald-600/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" />
          GERAR PROPOSTA COMERCIAL
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: "Escolha para qual autopeças deseja enviar a cotação." (EXATO DA IMAGEM 1) */}
      {/* ========================================================================= */}
      {showEnviarCotacaoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white text-slate-800 rounded-2xl p-6 shadow-2xl w-full max-w-md border border-slate-200 space-y-5 animate-in fade-in zoom-in-95">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-200 pb-3">
              Escolha para qual autopeças deseja enviar a cotação.
            </h3>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase">Buscar Autopeças</label>
                <input
                  type="text"
                  value={searchAutodepecas}
                  onChange={e => setSearchAutodepecas(e.target.value)}
                  placeholder="Digite nome ou número"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-amber-500 placeholder:text-slate-400"
                />
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1 border border-slate-200 rounded-xl p-3 bg-slate-50">
                {autopeçasFiltradas.map((forn) => {
                  const checked = selectedAutopeças.includes(forn.id);
                  return (
                    <label key={forn.id} className="flex items-center gap-3 p-2 hover:bg-white rounded-lg cursor-pointer transition-colors border border-transparent hover:border-slate-200">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked) {
                            setSelectedAutopeças(selectedAutopeças.filter(id => id !== forn.id));
                          } else {
                            setSelectedAutopeças([...selectedAutopeças, forn.id]);
                          }
                        }}
                        className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-800 uppercase">
                        {forn.nome} - {forn.telefone || 'Sem número'}
                      </span>
                    </label>
                  );
                })}

                {autopeçasFiltradas.length === 0 && (
                  <p className="text-xs text-slate-500 italic p-3 text-center">Nenhuma autopeça encontrada.</p>
                )}
              </div>
            </div>

            <div className="flex justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => setShowEnviarCotacaoModal(false)}
                className="px-8 py-2.5 bg-[#e0541d] hover:bg-[#c94513] text-white font-black text-xs rounded-full shadow-md transition-all"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmSendCotacaoWhatsApp}
                className="px-8 py-2.5 bg-[#e0541d] hover:bg-[#c94513] text-white font-black text-xs rounded-full shadow-md transition-all"
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: "Forma de Pgto / NF" */}
      {/* ========================================================================= */}
      {showFormaPgtoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-[2rem] p-6 shadow-2xl w-full max-w-lg space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-teal-600" /> Condições de Pagamento e Nota Fiscal
              </h3>
              <button onClick={() => setShowFormaPgtoModal(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Forma de Pagamento Principal</label>
                <select
                  value={formaPgtoLocal}
                  onChange={e => setFormaPgtoLocal(e.target.value)}
                  className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                >
                  <option value="pix">Pix Instantâneo (À Vista)</option>
                  <option value="credito">Cartão de Crédito</option>
                  <option value="debito">Cartão de Débito</option>
                  <option value="dinheiro">Dinheiro em Espécie</option>
                  <option value="boleto">Boleto Bancário</option>
                  <option value="faturado">Faturado / Prazo</option>
                </select>
              </div>

              {formaPgtoLocal === 'credito' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Quantidade de Parcelas</label>
                    <select
                      value={parcelasLocal}
                      onChange={e => setParcelasLocal(Number(e.target.value))}
                      className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                    >
                      {[1,2,3,4,5,6,7,8,9,10,11,12].map(n => (
                        <option key={n} value={n}>{n}x de R$ {(totalGeralOSCalculado / n).toFixed(2)}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">Entrada (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={entradaLocal}
                      onChange={e => setEntradaLocal(Number(e.target.value))}
                      className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1 pt-2 border-t border-border">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Número da Nota Fiscal (NF-e / NFS-e)</label>
                <input
                  type="text"
                  value={numeroNFLocal}
                  onChange={e => setNumeroNFLocal(e.target.value)}
                  placeholder="Ex: NF-000491"
                  className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowFormaPgtoModal(false)}
                className="flex-1 py-2.5 bg-secondary text-muted-foreground font-bold text-xs uppercase rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveFormaPgto}
                className="flex-1 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-black text-xs uppercase rounded-xl shadow-md"
              >
                Salvar Condições
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CONTEÚDO DA O.S */}
      {showConteudoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-[2rem] p-6 shadow-2xl w-full max-w-lg space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                <Database className="w-5 h-5 text-teal-600" /> Detalhes do Conteúdo do Veículo
              </h3>
              <button onClick={() => setShowConteudoModal(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-secondary/40 p-3 rounded-xl space-y-1">
                <span className="font-bold text-muted-foreground">KM de Entrada:</span>
                <p className="font-mono font-bold text-foreground">{checkIn?.kmEntrada || 'Não informado'} KM</p>
              </div>

              <div className="bg-secondary/40 p-3 rounded-xl space-y-1">
                <span className="font-bold text-muted-foreground">Nível de Combustível:</span>
                <p className="font-mono font-bold text-foreground">{checkIn?.nivelCombustivel || 50}%</p>
              </div>

              <div className="bg-secondary/40 p-3 rounded-xl space-y-1">
                <span className="font-bold text-muted-foreground">Pertences Deixados no Veículo:</span>
                <p className="font-bold text-foreground">{checkIn?.pertencesNoVeiculo || 'Nenhum pertenço informado'}</p>
              </div>

              <div className="bg-secondary/40 p-3 rounded-xl space-y-1">
                <span className="font-bold text-muted-foreground">Sintomas Relatados pelo Cliente:</span>
                <p className="font-bold text-foreground">{checkIn?.descricaoProblema || 'Nenhum sintoma relatado'}</p>
              </div>
            </div>

            <button
              onClick={() => setShowConteudoModal(false)}
              className="w-full py-2.5 bg-secondary text-foreground font-bold text-xs uppercase rounded-xl mt-2"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* MODAL 4: IMAGENS DA O.S */}
      {showImagensModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-[2rem] p-6 shadow-2xl w-full max-w-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                <Eye className="w-5 h-5 text-teal-600" /> Fotos Registradas no Check-in
              </h3>
              <button onClick={() => setShowImagensModal(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            {checkIn?.fotos && checkIn.fotos.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 max-h-80 overflow-y-auto">
                {checkIn.fotos.map((f, i) => (
                  <img key={i} src={f} alt={`Foto ${i + 1}`} className="w-full h-36 object-cover rounded-xl border border-border" />
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-muted-foreground italic bg-secondary/30 rounded-2xl">
                Nenhuma foto registrada para este veículo no check-in.
              </div>
            )}

            <button
              onClick={() => setShowImagensModal(false)}
              className="w-full py-2.5 bg-secondary text-foreground font-bold text-xs uppercase rounded-xl"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* IMPRESSÃO DE COTAÇÃO (PARA AUTOPEÇAS) */}
      {showPrintCotacaoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white text-slate-900 rounded-2xl p-8 shadow-2xl w-full max-w-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 uppercase">Solicitação de Cotação de Peças</h2>
                <p className="text-xs text-slate-500 font-bold">CARCONTROL Elite Service</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono font-bold text-slate-700">O.S. #{selectedOS.numero || selectedOS.id.slice(0, 6)}</p>
                <p className="text-[10px] text-slate-500">{new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1">
              <p><strong>Veículo:</strong> {carro?.marca} {carro?.modelo} ({carro?.anoFabricacao || ''})</p>
              <p><strong>Placa:</strong> {carro?.placa || 'Sem placa'}</p>
            </div>

            <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden">
              <thead className="bg-slate-100 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3">Item</th>
                  <th className="p-3 text-center">Qtd</th>
                  <th className="p-3">Qualidade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pecaItens.filter(p => !p.desmarcado).map((p, idx) => (
                  <tr key={p.id}>
                    <td className="p-3 font-bold uppercase">{p.descricao}</td>
                    <td className="p-3 text-center font-mono font-bold">{p.quantidade} un.</td>
                    <td className="p-3 font-bold">{p.qualidade ? p.qualidade.replace('_', ' ').toUpperCase() : 'NOVA'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex gap-3 justify-end pt-4 border-t border-slate-200">
              <button onClick={() => setShowPrintCotacaoModal(false)} className="px-6 py-2.5 bg-slate-200 text-slate-700 rounded-xl font-bold text-xs uppercase">
                Fechar
              </button>
              <button onClick={() => window.print()} className="px-6 py-2.5 bg-amber-600 text-white rounded-xl font-black text-xs uppercase shadow-md flex items-center gap-2">
                <Printer className="w-4 h-4" /> Imprimir Documento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPRESSÃO DE ORÇAMENTO / PROPOSTA DA O.S */}
      {showPrintOrcamentoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
          <div className="bg-background rounded-3xl max-w-5xl w-full p-4 sm:p-6 my-8 shadow-2xl">
            <ProposalDocument
              os={selectedOS}
              cliente={cliente}
              carro={carro}
              onClose={() => setShowPrintOrcamentoModal(false)}
            />
          </div>
        </div>
      )}

      {/* IMPRESSÃO DE ORDEM DE SERVIÇO TÉCNICA */}
      {showPrintOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto">
          <div className="bg-background rounded-3xl max-w-5xl w-full p-4 sm:p-6 my-8 shadow-2xl">
            <ProposalDocument
              os={selectedOS}
              cliente={cliente}
              carro={carro}
              onClose={() => setShowPrintOSModal(false)}
            />
          </div>
        </div>
      )}

      {/* MODAIS DE ADIÇÃO DE SERVIÇO E PEÇA AVULSA */}
      {showAddServicoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-[2rem] p-6 shadow-2xl w-full max-w-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-500" /> Adicionar Serviço
              </h3>
              <button onClick={() => setShowAddServicoModal(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1 relative">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Descrição do Serviço</label>
                <div className="relative">
                  <input
                    type="text"
                    value={novoServicoNome}
                    onChange={e => {
                      setNovoServicoNome(e.target.value);
                      setShowServicoSuggestions(true);
                    }}
                    onFocus={() => setShowServicoSuggestions(true)}
                    onBlur={() => setShowServicoSuggestions(false)}
                    placeholder="Ex: Troca de Correia Dentada, Revisão de Freios..."
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                  />
                  {showServicoSuggestions && filteredServicosCadastrados.length > 0 && (
                    <div className="absolute left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto bg-card border border-border rounded-xl shadow-lg divide-y divide-border">
                      {filteredServicosCadastrados.map(servico => (
                        <button
                          key={servico.id}
                          type="button"
                          onMouseDown={() => {
                            setNovoServicoNome(servico.nome);
                            setNovoServicoPreco(servico.precoBase || 0);
                            setShowServicoSuggestions(false);
                          }}
                          className="w-full px-3 py-2.5 text-left text-xs font-bold hover:bg-secondary/80 text-foreground flex justify-between items-start gap-3 transition-colors"
                        >
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="whitespace-normal break-words text-foreground font-black text-xs uppercase leading-snug">{servico.nome}</span>
                            {servico.categoria && (
                              <span className="text-[9px] text-muted-foreground font-bold uppercase mt-0.5">{servico.categoria}</span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-black text-amber-500 shrink-0 ml-2 mt-0.5">
                            R$ {servico.precoBase?.toFixed(2) || '0.00'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Sugestão Inteligente Histórica para o Serviço */}
              {(() => {
                const histServ = findHistoricalPrice(data, {
                  itemName: novoServicoNome,
                  tipo: 'mao_de_obra',
                  carro,
                  cliente
                });
                if (!histServ.hasHistoricalData) return null;

                return (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs flex items-center justify-between gap-2 animate-in fade-in">
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase text-amber-600 block">💡 Sugestão Automática ({histServ.matchLabel})</span>
                      <p className="text-xs font-bold text-foreground truncate">{histServ.summaryText}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNovoServicoPreco(histServ.lastSalePrice)}
                      className="px-3 py-1.5 bg-amber-500 text-white rounded-xl font-bold text-[10px] uppercase shadow-sm hover:opacity-90 shrink-0"
                    >
                      Aplicar R$ {histServ.lastSalePrice.toFixed(2)}
                    </button>
                  </div>
                );
              })()}

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Mecânico Responsável</label>
                <select
                  value={novoServicoMecanicoId}
                  onChange={e => setNovoServicoMecanicoId(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                >
                  <option value="">Selecione o Mecânico...</option>
                  {mecanicos.map(m => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Valor Mão de Obra (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={novoServicoPreco}
                    onChange={e => setNovoServicoPreco(Number(e.target.value))}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={novoServicoQtd}
                    onChange={e => setNovoServicoQtd(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowAddServicoModal(false)}
                className="flex-1 px-4 py-2.5 bg-secondary text-muted-foreground rounded-xl font-bold text-xs uppercase"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmAddServico}
                className="flex-1 px-4 py-2.5 bg-amber-500 text-white rounded-xl font-black text-xs uppercase shadow-md hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> Avançar / Kit de Peças
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddPecaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-[2rem] p-6 shadow-2xl w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-black text-foreground uppercase flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-500" /> Adicionar Peça / Componente
              </h3>
              <button onClick={() => setShowAddPecaModal(false)} className="p-1 text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Descrição da Peça</label>
                <input
                  type="text"
                  value={novaPecaNome}
                  onChange={e => setNovaPecaNome(e.target.value)}
                  placeholder="Ex: Correia Dentada, Filtro de Óleo, Pastilhas..."
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                />
              </div>

              {/* Sugestão Inteligente Histórica para a Peça */}
              {(() => {
                const histPeca = findHistoricalPrice(data, {
                  itemName: novaPecaNome,
                  tipo: 'peca',
                  carro,
                  cliente
                });
                if (!histPeca.hasHistoricalData) return null;

                return (
                  <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl text-xs flex items-center justify-between gap-2 animate-in fade-in">
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase text-blue-600 block">💡 Histórico ({histPeca.matchLabel})</span>
                      <p className="text-xs font-bold text-foreground truncate">{histPeca.summaryText}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (histPeca.lastCostPrice && histPeca.lastCostPrice > 0) {
                          setNovaPecaPrecoCusto(histPeca.lastCostPrice);
                        } else {
                          setNovaPecaPrecoCusto(Number((histPeca.lastSalePrice / (1 + novaPecaMargem / 100)).toFixed(2)));
                        }
                      }}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-[10px] uppercase shadow-sm hover:opacity-90 shrink-0"
                    >
                      Aplicar Custo
                    </button>
                  </div>
                );
              })()}

              {/* Botão de Estimar com Carlos IA */}
              <div>
                <button
                  type="button"
                  onClick={() => handleEstimarMercadoCarlos(novaPecaNome)}
                  disabled={isEstimatingMarket || !novaPecaNome.trim()}
                  className="w-full py-2 px-3 bg-secondary/80 hover:bg-secondary text-primary font-bold text-xs rounded-xl border border-primary/20 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  {isEstimatingMarket ? 'Consultando Mercado...' : 'Estimar Mercado 1ª Linha (Carlos IA)'}
                </button>

                {estimativaMercado && (
                  <div className="mt-2 p-3 bg-secondary/40 border border-border rounded-xl space-y-1.5 text-xs animate-in fade-in">
                    <div className="flex justify-between font-bold text-foreground">
                      <span>Custo Médio Sugerido:</span>
                      <span className="font-mono text-primary">R$ {estimativaMercado.avgCost.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>Faixa de Mercado:</span>
                      <span>R$ {estimativaMercado.minCost} a R$ {estimativaMercado.maxCost}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      <strong>Marcas 1ª Linha:</strong> {estimativaMercado.brands.join(', ')}
                    </div>
                    <button
                      type="button"
                      onClick={() => setNovaPecaPrecoCusto(estimativaMercado.avgCost)}
                      className="w-full mt-1 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg hover:opacity-90"
                    >
                      Usar Custo de R$ {estimativaMercado.avgCost.toFixed(2)}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Preço de Custo (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={novaPecaPrecoCusto}
                    onChange={e => setNovaPecaPrecoCusto(Number(e.target.value))}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">% Ganho Oficina</label>
                  <input
                    type="number"
                    value={novaPecaMargem}
                    onChange={e => setNovaPecaMargem(Number(e.target.value))}
                    className="w-full bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-700 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-muted-foreground">Preço Venda Calculado</label>
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl font-mono font-bold text-emerald-600 text-xs flex justify-between">
                  <span>Venda Unitária:</span>
                  <span>R$ {(novaPecaPrecoCusto * (1 + novaPecaMargem / 100)).toFixed(2)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={novaPecaQtd}
                    onChange={e => setNovaPecaQtd(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-muted-foreground">Qualidade</label>
                  <select
                    value={novaPecaQualidade}
                    onChange={e => setNovaPecaQualidade(e.target.value)}
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                  >
                    {qualidadeOpts.map(q => (
                      <option key={q.id} value={q.id}>{q.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowAddPecaModal(false)}
                className="flex-1 px-4 py-2.5 bg-secondary text-muted-foreground rounded-xl font-bold text-xs uppercase"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmAddPeca}
                className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-black text-xs uppercase shadow-md hover:opacity-90"
              >
                Incluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE KIT INTELIGENTE DE PEÇAS PARA O SERVIÇO */}
      {showServicoKitModal && servicoParaKit && (
        <ServicoKitModal
          servicoNome={servicoParaKit.nome}
          servicoPreco={servicoParaKit.preco}
          servicoQtd={servicoParaKit.quantidade}
          servicoMecanicoId={servicoParaKit.mecanicoId}
          carro={carro}
          onConfirm={handleConfirmKitModal}
          onClose={() => {
            setShowServicoKitModal(false);
            setServicoParaKit(null);
          }}
        />
      )}

      {/* ===== MODAL IMPRESSÃO DA MATRIZ COMPARATIVA DE COTAÇÕES (CARLOS IA) ===== */}
      {showPrintMatrizModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-black rounded-3xl max-w-4xl w-full p-8 space-y-6 shadow-2xl my-8">
            {/* Header de Impressão */}
            <div className="flex justify-between items-start border-b pb-6 border-gray-200">
              <div>
                <h2 className="text-xl font-black uppercase text-gray-900 tracking-tight">
                  {data.oficinaConfig?.nome || 'MAZINHO CAR SERVICE'}
                </h2>
                <p className="text-xs text-gray-600">
                  {data.oficinaConfig?.endereco}, {data.oficinaConfig?.numero} - {data.oficinaConfig?.bairro}, {data.oficinaConfig?.cidade} - {data.oficinaConfig?.estado}
                </p>
                <p className="text-xs text-gray-600">CNPJ: {data.oficinaConfig?.cnpj} | Tel: {data.oficinaConfig?.telefone}</p>
              </div>

              <div className="text-right">
                <span className="px-3 py-1 bg-gray-100 border border-gray-300 text-gray-800 rounded-full text-xs font-bold uppercase">
                  Relatório Executivo de Cotação
                </span>
                <p className="text-xs font-mono font-bold mt-2">OS: #{String(selectedOS.numero).padStart(4, '0')}</p>
                <p className="text-[11px] text-gray-500">Data: {new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* Dados do Veículo */}
            <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-[10px] text-gray-500 uppercase font-bold block">Cliente</span>
                <span className="font-bold text-gray-900">{cliente?.nome || 'Cliente Balcão'}</span>
              </div>
              <div>
                <span className="text-[10px] text-gray-500 uppercase font-bold block">Veículo</span>
                <span className="font-bold text-gray-900">{carro?.modelo || 'N/I'}</span>
              </div>
              <div>
                <span className="text-[10px] text-gray-500 uppercase font-bold block">Placa</span>
                <span className="font-mono font-bold text-gray-900">{carro?.placa || 'N/I'}</span>
              </div>
              <div>
                <span className="text-[10px] text-gray-500 uppercase font-bold block">KM Atual</span>
                <span className="font-mono font-bold text-gray-900">{checkIn?.kmEntrada || '0'} km</span>
              </div>
            </div>

            {/* Parecer do Carlos IA na Impressão */}
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-xs space-y-1">
              <h4 className="font-black text-blue-900 uppercase">🤖 Análise Financeira Carlos IA</h4>
              {analiseMatriz.campeaoGeral && (
                <p className="text-blue-800">
                  O menor preço global para fornecedor único pertence a <strong>{analiseMatriz.campeaoGeral.nome}</strong> (R$ {analiseMatriz.campeaoGeral.total.toFixed(2)}). Aplicando o rateio de menor preço por item, o valor cai para <strong>R$ {analiseMatriz.totalRateio.toFixed(2)}</strong>, resultando em uma economia de <strong>R$ {analiseMatriz.economiaRateio.toFixed(2)}</strong>.
                </p>
              )}
            </div>

            {/* Tabela de Impressão */}
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-700 border-b border-gray-300">
                  <th className="p-2.5 text-left font-bold uppercase">Peça / Produto</th>
                  <th className="p-2.5 text-center font-bold uppercase">Qtd</th>
                  {fornecedoresCotação.map(f => (
                    <th key={f.id} className="p-2.5 text-center font-bold uppercase">{f.nome}</th>
                  ))}
                  <th className="p-2.5 text-right font-bold uppercase bg-gray-200">Vencedor Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pecaItens.filter(p => !p.desmarcado).map(p => {
                  const melhor = analiseMatriz.menorPrecoPorItem[p.id];
                  return (
                    <tr key={p.id}>
                      <td className="p-2.5 font-bold uppercase text-gray-900">{p.descricao}</td>
                      <td className="p-2.5 text-center font-mono">{p.quantidade}x</td>
                      {fornecedoresCotação.map(f => {
                        const val = cotacoesMatriz[p.id]?.[f.id] ?? (p.valorCusto || 0);
                        const isMenor = melhor?.fornId === f.id;
                        return (
                          <td key={f.id} className={`p-2.5 text-center font-mono ${isMenor ? 'font-bold text-green-700 bg-green-50' : 'text-gray-700'}`}>
                            R$ {val.toFixed(2)}
                          </td>
                        );
                      })}
                      <td className="p-2.5 text-right font-mono font-bold text-green-800 bg-gray-50">
                        {melhor ? `R$ ${melhor.preco.toFixed(2)} (${melhor.fornNome})` : '-'}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-gray-100 font-bold border-t-2 border-gray-300">
                  <td colSpan={2} className="p-3 text-left font-black uppercase">Total Compra Direta</td>
                  {fornecedoresCotação.map(f => (
                    <td key={f.id} className="p-3 text-center font-mono">
                      R$ {(analiseMatriz.totaisPorFornecedor[f.id] || 0).toFixed(2)}
                    </td>
                  ))}
                  <td className="p-3 text-right font-mono font-black text-green-800 bg-gray-200">
                    R$ {analiseMatriz.totalRateio.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Ações do Modal de Impressão */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
              <button
                onClick={() => setShowPrintMatrizModal(false)}
                className="px-5 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-bold text-xs uppercase"
              >
                Fechar
              </button>
              <button
                onClick={() => window.print()}
                className="px-6 py-2.5 bg-black hover:bg-gray-800 text-white rounded-xl font-black text-xs uppercase flex items-center gap-2 shadow-lg"
              >
                <Printer className="w-4 h-4" /> Imprimir Documento / Salvar PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO INDIVIDUAL DE ITEM (LÁPIS) */}
      {itemParaEditar && (
        <ModalEditarItemOS
          item={itemParaEditar}
          mecanicos={mecanicos}
          onClose={() => setItemParaEditar(null)}
          onSave={(updatedFields) => {
            Object.entries(updatedFields).forEach(([field, val]) => {
              updateItemValue(itemParaEditar.id, field as keyof ItemOS, val);
            });
            setItemParaEditar(null);
            toast.success('Item atualizado com sucesso!');
          }}
        />
      )}
    </div>
  );
}

// COMPONENTE DO MODAL DE EDIÇÃO INDIVIDUAL ITEM A ITEM
interface ModalEditarItemOSProps {
  item: ItemOS;
  mecanicos: { id: string; nome: string }[];
  onClose: () => void;
  onSave: (updates: Partial<ItemOS>) => void;
}

function ModalEditarItemOS({ item, mecanicos, onClose, onSave }: ModalEditarItemOSProps) {
  const isServico = item.tipo === 'servico';
  const [descricao, setDescricao] = useState(item.descricao || '');
  const [mecanicoId, setMecanicoId] = useState(item.mecanicoId || '');
  const [quantidade, setQuantidade] = useState(item.quantidade || 1);
  const [valorCusto, setValorCusto] = useState(item.valorCusto || 0);
  const [margemLucro, setMargemLucro] = useState(item.margemLucro !== undefined ? item.margemLucro : 30);
  const [valorUnitario, setValorUnitario] = useState(item.valorUnitario || 0);
  const [tipoDesconto, setTipoDesconto] = useState<'valor' | 'porcentagem'>(item.tipoDesconto || 'valor');
  const [desconto, setDesconto] = useState(item.desconto || 0);

  // Recalcular quando altera custo ou margem (se peça)
  const handleCostChange = (novoCusto: number) => {
    setValorCusto(novoCusto);
    if (!isServico) {
      const precoVenda = novoCusto > 0 ? novoCusto * (1 + margemLucro / 100) : 0;
      setValorUnitario(Number(precoVenda.toFixed(2)));
    }
  };

  const handleMargemChange = (novaMargem: number) => {
    setMargemLucro(novaMargem);
    if (!isServico && valorCusto > 0) {
      const precoVenda = valorCusto * (1 + novaMargem / 100);
      setValorUnitario(Number(precoVenda.toFixed(2)));
    }
  };

  const handleSalePriceChange = (novoPreco: number) => {
    setValorUnitario(novoPreco);
    if (!isServico && valorCusto > 0) {
      const margemCalculada = ((novoPreco - valorCusto) / valorCusto) * 100;
      setMargemLucro(Number(margemCalculada.toFixed(1)));
    }
  };

  // Subtotal calculado
  const bruto = quantidade * valorUnitario;
  const descReais = tipoDesconto === 'porcentagem' 
    ? Math.max(0, (bruto * (desconto || 0)) / 100)
    : Math.max(0, desconto || 0);
  const subtotalCalculado = Math.max(0, bruto - descReais);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!descricao.trim()) {
      toast.error('A descrição do item é obrigatória.');
      return;
    }

    onSave({
      descricao: descricao.trim().toUpperCase(),
      mecanicoId: isServico ? mecanicoId : undefined,
      quantidade: Math.max(1, quantidade),
      valorUnitario: Math.max(0, valorUnitario),
      valorCusto: !isServico ? Math.max(0, valorCusto) : undefined,
      margemLucro: !isServico ? margemLucro : undefined,
      tipoDesconto,
      desconto: Math.max(0, desconto),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs">
      <div className="bg-card w-full max-w-xl rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="p-4 border-b border-border flex items-center justify-between bg-secondary/30">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${isServico ? 'bg-amber-500/10 text-amber-600' : 'bg-blue-600/10 text-blue-600'}`}>
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm uppercase text-foreground">
                Editar {isServico ? 'Serviço / Mão de Obra' : 'Peça / Componente'}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Ajuste os dados e valores deste item na cotação da O.S.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Descrição do Item */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-muted-foreground mb-1.5">
              Descrição / Nome {isServico ? 'do Serviço' : 'da Peça'}
            </label>
            <textarea
              rows={3}
              value={descricao}
              onChange={e => setDescricao(e.target.value)}
              placeholder="Digite o nome completo..."
              className="w-full bg-secondary/50 border border-border rounded-xl p-3 text-xs font-bold text-foreground uppercase outline-none focus:border-primary resize-none leading-relaxed"
              required
            />
          </div>

          {/* Mecânico Responsável (se Serviço) */}
          {isServico && (
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-muted-foreground mb-1.5">
                Mecânico Responsável
              </label>
              <select
                value={mecanicoId}
                onChange={e => setMecanicoId(e.target.value)}
                className="w-full bg-secondary/50 border border-border rounded-xl p-2.5 text-xs font-bold text-foreground outline-none focus:border-primary"
              >
                <option value="">Selecione um Mecânico...</option>
                {mecanicos.map(m => (
                  <option key={m.id} value={m.id}>{m.nome}</option>
                ))}
              </select>
            </div>
          )}

          {/* Grid de Quantidade e Preços */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {/* Quantidade */}
            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                {isServico ? 'Qtd / Horas' : 'Quantidade'}
              </label>
              <div className="flex items-center bg-secondary/50 border border-border rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantidade(Math.max(1, quantidade - 1))}
                  className="px-3 py-2.5 hover:bg-secondary text-muted-foreground"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min="1"
                  value={quantidade}
                  onChange={e => setQuantidade(Math.max(1, Number(e.target.value)))}
                  className="w-full text-center font-mono font-bold text-xs bg-transparent outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantidade(quantidade + 1)}
                  className="px-3 py-2.5 hover:bg-secondary text-muted-foreground"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Preço de Custo (se Peça) */}
            {!isServico && (
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  Preço Custo (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    value={valorCusto || ''}
                    onChange={e => handleCostChange(Number(e.target.value))}
                    placeholder="0.00"
                    className="w-full bg-secondary/50 border border-border rounded-xl pl-8 pr-2.5 py-2 text-right font-mono font-bold text-xs text-blue-600 outline-none focus:border-primary"
                  />
                </div>
              </div>
            )}

            {/* % Margem de Ganho (se Peça) */}
            {!isServico && (
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                  % Ganho Oficina
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    value={margemLucro}
                    onChange={e => handleMargemChange(Number(e.target.value))}
                    className="w-full bg-amber-500/10 border border-amber-500/30 rounded-xl pr-6 pl-2.5 py-2 text-center font-mono font-bold text-xs text-amber-700 outline-none focus:border-amber-500"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-700">%</span>
                </div>
              </div>
            )}

            {/* Preço Unitário de Venda */}
            <div className={!isServico ? 'col-span-2 sm:col-span-3' : 'col-span-1'}>
              <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1">
                {isServico ? 'Preço Unitário' : 'Preço de Venda Unitário'}
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={valorUnitario || ''}
                  onChange={e => handleSalePriceChange(Number(e.target.value))}
                  placeholder="0.00"
                  className="w-full bg-secondary/50 border border-border rounded-xl pl-8 pr-2.5 py-2 text-right font-mono font-bold text-xs text-emerald-600 outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Desconto */}
          <div className="p-3 bg-secondary/20 rounded-xl border border-border">
            <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-2">
              Desconto do Item
            </label>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-secondary/80 border border-border p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setTipoDesconto('valor')}
                  className={`px-3 py-1 text-xs font-black rounded-lg transition-all ${
                    tipoDesconto === 'valor'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  R$ (Valor Fixo)
                </button>
                <button
                  type="button"
                  onClick={() => setTipoDesconto('porcentagem')}
                  className={`px-3 py-1 text-xs font-black rounded-lg transition-all ${
                    tipoDesconto === 'porcentagem'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  % (Porcentagem)
                </button>
              </div>

              <div className="relative flex-1">
                <input
                  type="number"
                  step={tipoDesconto === 'porcentagem' ? "0.5" : "0.01"}
                  value={desconto || ''}
                  onChange={e => setDesconto(Number(e.target.value))}
                  placeholder="0"
                  className="w-full bg-card border border-border rounded-xl px-3 py-1.5 text-right font-mono font-bold text-xs text-rose-600 outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Card Resumo / Preço Total */}
          <div className="p-3 bg-primary/5 rounded-xl border border-primary/20 flex items-center justify-between">
            <span className="text-xs font-black uppercase text-foreground">Preço Total do Item</span>
            <span className="text-base font-mono font-black text-primary">
              R$ {subtotalCalculado.toFixed(2)}
            </span>
          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs rounded-xl uppercase transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-primary hover:bg-primary/90 text-primary-foreground font-black text-xs rounded-xl uppercase flex items-center gap-1.5 transition-all shadow-md shadow-primary/20"
            >
              <Check className="w-4 h-4" /> Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
