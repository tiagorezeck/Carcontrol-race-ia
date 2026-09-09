"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, ScanBarcode, Plus, Minus, Database, Wrench, 
  Trash2, CheckCircle2, ArrowRight, Percent, Calendar, FileText, X,
  ShieldCheck, Package, Eye, Edit, Pencil, Printer, Sliders, MessageCircle,
  CreditCard, FileCode, Check, DollarSign, Image as ImageIcon, Send,
  Trophy, Bot, Sparkles, Zap, TrendingDown, FileSpreadsheet, Upload, MousePointer, UserPlus, History
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import type { OrdemServico, ItemOS, TipoItem, Fornecedor, Produto, StatusPeca, Servico } from '@/types/mecanicaflow';
import { ProposalDocument } from '@/components/checkin/ProposalDocument';
import { ServicoKitModal } from '@/components/checkin/ServicoKitModal';
import { findHistoricalPrice, estimateMarketPriceWithCarlos, findLatestStockPurchasePrice, type MarketEstimateResult } from '@/utils/pricingEngine';
import { getKitPecasParaServico, cadastrarPecasComCarlosIA } from '@/utils/serviceKitEngine';
import { formatOSNumber } from '@/utils/osNumber';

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

export interface CotacaoItemFornecedor {
  precoCusto: number;
  desconto: number;
  tipoDesconto: 'valor' | 'porcentagem';
  qualidade: string;
}

export function getCotacaoCell(
  matriz: Record<string, Record<string, CotacaoItemFornecedor>>,
  itemId: string,
  fornId: string,
  defaultCusto = 0,
  defaultQualidade = '1ª Linha'
): CotacaoItemFornecedor {
  const cell = matriz[itemId]?.[fornId];
  if (!cell) {
    return {
      precoCusto: defaultCusto,
      desconto: 0,
      tipoDesconto: 'porcentagem',
      qualidade: defaultQualidade || '1ª Linha',
    };
  }
  return cell;
}

export function getCustoLiquidoCell(cell: CotacaoItemFornecedor): number {
  const preco = Number(cell.precoCusto) || 0;
  const desc = Number(cell.desconto) || 0;
  // O desconto na planilha comparativa é sempre em % (porcentagem)
  return Math.max(0, preco - (preco * desc) / 100);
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
  const [showSendCotacaoChoiceModal, setShowSendCotacaoChoiceModal] = useState(false);
  const [showUploadDocModal, setShowUploadDocModal] = useState(false);
  const [supplierDocs, setSupplierDocs] = useState<{ id: string; nome: string; fornecedorNome: string; url?: string; data: string }[]>([]);
  const [customSuppliers, setCustomSuppliers] = useState<{ id: string; nome: string; fone?: string }[]>([]);
  const [showAddCustomSupplierModal, setShowAddCustomSupplierModal] = useState(false);
  const [customFornNome, setCustomFornNome] = useState('');
  const [customFornFone, setCustomFornFone] = useState('');
  const [estrategiaCotacao, setEstrategiaCotacao] = useState<'rateio' | 'melhor_total' | 'manual'>('rateio');
  const [selecaoManualFornecedores, setSelecaoManualFornecedores] = useState<Record<string, string>>({});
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

  // Estado do Botão Histórico (Analisar no estoque o último valor de compra)
  const [historicoEstoqueAtivo, setHistoricoEstoqueAtivo] = useState(false);
  const [celulasPreenchidasPeloHistorico, setCelulasPreenchidasPeloHistorico] = useState<Array<{ itemId: string; fornId: string }>>([]);

  // Estado de fornecedores marcados/habilitados para o comparativo de cotações nesta OS
  const [fornecedoresMarcados, setFornecedoresMarcados] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`marcador_fornecedores_os_${selectedOS.id}`);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error(e);
    }
    const initialIds = new Set<string>();
    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        initialIds.add(c.fornecedorId);
      });
    }
    return Array.from(initialIds);
  });

  useEffect(() => {
    localStorage.setItem(`marcador_fornecedores_os_${selectedOS.id}`, JSON.stringify(fornecedoresMarcados));
  }, [fornecedoresMarcados, selectedOS.id]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`marcador_fornecedores_os_${selectedOS.id}`);
      if (saved) {
        setFornecedoresMarcados(JSON.parse(saved));
        return;
      }
    } catch (e) {
      console.error(e);
    }
    const initialIds = new Set<string>();
    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        initialIds.add(c.fornecedorId);
      });
    }
    setFornecedoresMarcados(Array.from(initialIds));
  }, [selectedOS.id, selectedOS.cotacoesFornecedores]);

  // Função para excluir um fornecedor da planilha (marcando como inativo e limpando cotações)
  const handleExcluirFornecedorDaPlanilha = (fornId: string, fornNome: string) => {
    setFornecedoresMarcados(prev => {
      return prev.filter(id => id !== fornId);
    });

    // Remover do cotacoesFornecedores da OS
    if (selectedOS.cotacoesFornecedores) {
      const updated = selectedOS.cotacoesFornecedores.filter(c => c.fornecedorId !== fornId);
      handleUpdateOS(selectedOS.id, { cotacoesFornecedores: updated });
    }

    setCustomSuppliers(prev => prev.filter(cs => cs.id !== fornId));
    toast.info(`Fornecedor "${fornNome}" excluído do comparativo.`);
  };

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

  // Estado Local da Matriz de Cotação dos Fornecedores por Peça: [pecaId][fornecedorId] -> CotacaoItemFornecedor
  const [cotacoesMatriz, setCotacoesMatriz] = useState<Record<string, Record<string, CotacaoItemFornecedor>>>(() => {
    const initial: Record<string, Record<string, CotacaoItemFornecedor>> = {};
    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        if (!initial[c.itemOSId]) initial[c.itemOSId] = {};
        const itemWithDiscount = c as { desconto?: number; tipoDesconto?: 'valor' | 'porcentagem' };
        initial[c.itemOSId][c.fornecedorId] = {
          precoCusto: c.precoCusto,
          desconto: itemWithDiscount.desconto || 0,
          tipoDesconto: itemWithDiscount.tipoDesconto || 'porcentagem',
          qualidade: c.qualidade || '1ª Linha',
        };
      });
    }
    return initial;
  });

  // Autopeças dinâmicas da O.S. (com fallback para as principais cadastradas + fornecedores avulsos)
  const fornecedoresCotação = useMemo(() => {
    const list: { id: string; nome: string; fone?: string }[] = [];
    const idsVistos = new Set<string>();

    const addToList = (id: string, nome: string, fone?: string) => {
      if (!idsVistos.has(id)) {
        idsVistos.add(id);
        list.push({ id, nome, fone });
      }
    };

    const effectiveMarcados = fornecedoresMarcados;

    // 1. Fornecedores avulsos adicionados manualmente nesta O.S.
    customSuppliers.forEach(cs => {
      if (effectiveMarcados.includes(cs.id)) {
        addToList(cs.id, cs.nome, cs.fone);
      }
    });

    // 2. Fornecedores com cotações já registradas na O.S.
    if (selectedOS.cotacoesFornecedores && selectedOS.cotacoesFornecedores.length > 0) {
      selectedOS.cotacoesFornecedores.forEach(c => {
        if (effectiveMarcados.includes(c.fornecedorId)) {
          const f = listaAutopeças.find(item => item.id === c.fornecedorId);
          addToList(
            c.fornecedorId,
            c.fornecedorNome || f?.nome || 'Fornecedor',
            f?.telefone || f?.fone
          );
        }
      });
    }

    // 3. Fornecedores que estão marcados mas não têm cotações nem são custom avulsos ainda
    effectiveMarcados.forEach(id => {
      if (!idsVistos.has(id)) {
        const f = listaAutopeças.find(item => item.id === id);
        if (f) {
          addToList(f.id, f.nome, f.telefone || f.fone);
        } else {
          const cs = customSuppliers.find(item => item.id === id);
          if (cs) {
            addToList(cs.id, cs.nome, cs.fone);
          }
        }
      }
    });

    return list;
  }, [selectedOS.cotacoesFornecedores, listaAutopeças, customSuppliers, fornecedoresMarcados]);

  // Cálculo e Análise da Matriz Comparativa pelo Carlos IA
  const analiseMatriz = useMemo(() => {
    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
    if (pecasAtivas.length === 0 || fornecedoresCotação.length === 0) {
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
        const cell = getCotacaoCell(cotacoesMatriz, p.id, f.id, 0, p.qualidade || '1ª Linha');
        const liq = getCustoLiquidoCell(cell);
        return acc + (liq * p.quantidade);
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

    const menorPrecoPorItem: Record<string, { fornId: string; fornNome: string; precoLiquido: number; cell: CotacaoItemFornecedor }> = {};
    let totalRateio = 0;

    pecasAtivas.forEach(p => {
      let menor: { fornId: string; fornNome: string; precoLiquido: number; cell: CotacaoItemFornecedor } | null = null;
      fornecedoresCotação.forEach(f => {
        const cell = getCotacaoCell(cotacoesMatriz, p.id, f.id, 0, p.qualidade || '1ª Linha');
        const liq = getCustoLiquidoCell(cell);
        if (liq > 0 && (!menor || liq < menor.precoLiquido)) {
          menor = { fornId: f.id, fornNome: f.nome, precoLiquido: liq, cell };
        }
      });

      if (menor) {
        menorPrecoPorItem[p.id] = menor;
        totalRateio += (menor.precoLiquido * p.quantidade);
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

  // Atualizar Célula da Matriz (Preço, Desconto, Qualidade)
  const handleUpdateMatrizCell = (itemId: string, fornId: string, updates: Partial<CotacaoItemFornecedor>) => {
    setCotacoesMatriz(prev => {
      const itemPrev = prev[itemId] || {};
      const cellPrev = itemPrev[fornId] || {
        precoCusto: 0,
        desconto: 0,
        tipoDesconto: 'porcentagem' as const,
        qualidade: '1ª Linha'
      };

      const newCell: CotacaoItemFornecedor = {
        ...cellPrev,
        ...updates
      };

      const nextMatriz = {
        ...prev,
        [itemId]: {
          ...itemPrev,
          [fornId]: newCell
        }
      };

      const currentCotacoes = selectedOS.cotacoesFornecedores || [];
      const filtered = currentCotacoes.filter(c => !(c.itemOSId === itemId && c.fornecedorId === fornId));
      const fornObj = listaAutopeças.find(f => f.id === fornId) || customSuppliers.find(f => f.id === fornId);

      const updatedCotacoes = [
        ...filtered,
        {
          id: crypto.randomUUID(),
          itemOSId: itemId,
          fornecedorId: fornId,
          fornecedorNome: fornObj ? fornObj.nome : 'Fornecedor',
          precoCusto: newCell.precoCusto,
          desconto: newCell.desconto,
          tipoDesconto: newCell.tipoDesconto,
          qualidade: newCell.qualidade
        }
      ];

      handleUpdateOS(selectedOS.id, { cotacoesFornecedores: updatedCotacoes as unknown as typeof selectedOS.cotacoesFornecedores });

      return nextMatriz;
    });
  };

  const handleSelectManualSupplierCell = (itemId: string, fornId: string) => {
    setSelecaoManualFornecedores(prev => ({ ...prev, [itemId]: fornId }));
    setEstrategiaCotacao('manual');
  };

  const getWinningFornecedorForItem = (itemId: string) => {
    if (fornecedoresCotação.length === 0) return null;

    if (estrategiaCotacao === 'manual') {
      const fornId = selecaoManualFornecedores[itemId];
      if (fornId) {
        const forn = fornecedoresCotação.find(f => f.id === fornId);
        if (forn) {
          const itemOS = pecaItens.find(i => i.id === itemId);
          const cell = getCotacaoCell(cotacoesMatriz, itemId, forn.id, 0, itemOS?.qualidade || '1ª Linha');
          if (cell.precoCusto > 0) {
            return { fornId: forn.id, fornNome: forn.nome, cell };
          }
        }
      }
    }

    if (estrategiaCotacao === 'melhor_total' && analiseMatriz.campeaoGeral && analiseMatriz.campeaoGeral.total > 0) {
      const fornId = analiseMatriz.campeaoGeral.id;
      const forn = fornecedoresCotação.find(f => f.id === fornId);
      if (forn) {
        const itemOS = pecaItens.find(i => i.id === itemId);
        const cell = getCotacaoCell(cotacoesMatriz, itemId, forn.id, 0, itemOS?.qualidade || '1ª Linha');
        if (cell.precoCusto > 0) {
          return { fornId: forn.id, fornNome: forn.nome, cell };
        }
      }
    }

    // Default: Rateio (somente se houver cotação válida com preço > 0)
    const menor = analiseMatriz.menorPrecoPorItem[itemId];
    if (menor && menor.precoLiquido > 0) {
      return { fornId: menor.fornId, fornNome: menor.fornNome, cell: menor.cell };
    }

    // Sem vencedor enquanto todas as cotações estiverem zeradas
    return null;
  };

  // Função para Alternar o Histórico de Compras do Estoque
  const handleToggleHistoricoEstoque = () => {
    if (historicoEstoqueAtivo) {
      // DESABILITAR: Reverter células preenchidas pelo histórico para 0 (zeradas)
      setHistoricoEstoqueAtivo(false);

      setCotacoesMatriz(prev => {
        const next = { ...prev };
        celulasPreenchidasPeloHistorico.forEach(({ itemId, fornId }) => {
          if (next[itemId]?.[fornId]) {
            next[itemId] = {
              ...next[itemId],
              [fornId]: {
                ...next[itemId][fornId],
                precoCusto: 0,
                desconto: 0,
              }
            };
          }
        });
        return next;
      });

      if (selectedOS.cotacoesFornecedores) {
        const updated = selectedOS.cotacoesFornecedores.map(c => {
          const wasFilled = celulasPreenchidasPeloHistorico.some(
            item => item.itemId === c.itemOSId && item.fornId === c.fornecedorId
          );
          if (wasFilled) {
            return { ...c, precoCusto: 0, desconto: 0 };
          }
          return c;
        });
        handleUpdateOS(selectedOS.id, { cotacoesFornecedores: updated });
      }

      setCelulasPreenchidasPeloHistorico([]);
      toast.info("Histórico de estoque desativado. Peças mantidas zeradas para cotação manual ou anexo de orçamento.");
    } else {
      // HABILITAR: Analisar no estoque qual foi o último valor de compra desse produto
      const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
      if (pecasAtivas.length === 0) {
        toast.warning("Nenhuma peça ativa na OS para analisar histórico de compra.");
        return;
      }

      let preenchidasCount = 0;
      const novasCelulas: Array<{ itemId: string; fornId: string }> = [];
      const fornecedoresParaAdicionar = new Set<string>();

      // Se não há nenhum fornecedor na planilha, habilita os padrões
      if (fornecedoresMarcados.length === 0 && listaAutopeças.length > 0) {
        listaAutopeças.slice(0, 3).forEach(f => fornecedoresParaAdicionar.add(f.id));
      }

      pecasAtivas.forEach(p => {
        const hist = findLatestStockPurchasePrice(data, p.descricao, p.produtoId);
        if (hist && hist.valorCompra > 0 && hist.fornecedorId) {
          if (!fornecedoresMarcados.includes(hist.fornecedorId)) {
            fornecedoresParaAdicionar.add(hist.fornecedorId);
          }
        }
      });

      if (fornecedoresParaAdicionar.size > 0) {
        setFornecedoresMarcados(prev => Array.from(new Set([...prev, ...Array.from(fornecedoresParaAdicionar)])));
      }

      setCotacoesMatriz(prev => {
        const next = { ...prev };
        const currentCotacoes = [...(selectedOS.cotacoesFornecedores || [])];

        pecasAtivas.forEach(p => {
          const hist = findLatestStockPurchasePrice(data, p.descricao, p.produtoId);
          if (hist && hist.valorCompra > 0) {
            // Se o histórico encontrou o fornecedor que vendeu, usa ele; senão usa o primeiro da lista
            let targetFornId = hist.fornecedorId;
            if (!targetFornId || !fornecedoresCotação.some(f => f.id === targetFornId)) {
              targetFornId = fornecedoresCotação[0]?.id || (listaAutopeças[0]?.id);
            }

            if (targetFornId) {
              if (!next[p.id]) next[p.id] = {};
              const cellPrev = next[p.id][targetFornId];

              // Só substitui se a célula estava zerada
              if (!cellPrev || cellPrev.precoCusto === 0) {
                next[p.id] = {
                  ...next[p.id],
                  [targetFornId]: {
                    precoCusto: hist.valorCompra,
                    desconto: 0,
                    tipoDesconto: 'porcentagem',
                    qualidade: p.qualidade || '1ª Linha'
                  }
                };
                novasCelulas.push({ itemId: p.id, fornId: targetFornId });
                preenchidasCount++;

                const idx = currentCotacoes.findIndex(c => c.itemOSId === p.id && c.fornecedorId === targetFornId);
                const fornObj = listaAutopeças.find(f => f.id === targetFornId) || customSuppliers.find(f => f.id === targetFornId);
                if (idx >= 0) {
                  currentCotacoes[idx] = {
                    ...currentCotacoes[idx],
                    precoCusto: hist.valorCompra,
                  };
                } else {
                  currentCotacoes.push({
                    id: crypto.randomUUID(),
                    itemOSId: p.id,
                    fornecedorId: targetFornId,
                    fornecedorNome: fornObj?.nome || 'Fornecedor',
                    precoCusto: hist.valorCompra,
                  });
                }
              }
            }
          }
        });

        handleUpdateOS(selectedOS.id, { cotacoesFornecedores: currentCotacoes });
        return next;
      });

      setHistoricoEstoqueAtivo(true);
      setCelulasPreenchidasPeloHistorico(novasCelulas);

      if (preenchidasCount > 0) {
        toast.success(`Histórico de estoque ativado! ${preenchidasCount} peça(s) preenchidas com o último valor de compra registrado.`);
      } else {
        toast.info("Nenhum histórico anterior de compras encontrado no estoque para estas peças. Permanece zerado.");
      }
    }
  };

  const handleAplicarCotacaoSelecionadaNoOrcamento = () => {
    const pecasAtivas = pecaItens.filter(p => !p.desmarcado);
    if (pecasAtivas.length === 0) {
      toast.warning("Nenhuma peça na OS para atualizar o orçamento.");
      return;
    }

    if (fornecedoresCotação.length === 0) {
      toast.warning("Nenhum fornecedor de autopeças selecionado.");
      return;
    }

    let alterados = 0;

    const novosItens = selectedOS.itens.map(item => {
      if (item.tipo !== 'peca' || item.desmarcado) return item;

      const winner = getWinningFornecedorForItem(item.id);
      if (!winner) return item;

      const cell = winner.cell;
      const custoLiquido = getCustoLiquidoCell(cell);

      if (custoLiquido <= 0 && cell.precoCusto <= 0) return item;

      const margem = item.margemLucro !== undefined ? item.margemLucro : (data.oficinaConfig?.percentualGanhoPeca || 30);
      const novoValorVenda = custoLiquido > 0 ? custoLiquido * (1 + margem / 100) : item.valorUnitario;

      alterados++;

      return {
        ...item,
        valorCusto: Number(custoLiquido.toFixed(2)),
        valorUnitario: Number(novoValorVenda.toFixed(2)),
        qualidade: cell.qualidade || item.qualidade || '1ª Linha',
      };
    });

    handleUpdateOS(selectedOS.id, { itens: novosItens });

    const descEstrategia = estrategiaCotacao === 'rateio'
      ? 'Rateio Inteligente (Menor Preço por Item)'
      : estrategiaCotacao === 'melhor_total'
      ? 'Melhor Cotação Total (Pacote Único)'
      : 'Seleção Manual por Item';

    toast.success(`⚡ Orçamento do Cliente atualizado para ${alterados} peça(s) com base na estratégia "${descEstrategia}"!`);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const newDoc = {
        id: crypto.randomUUID(),
        nome: file.name,
        fornecedorNome: 'Orçamento do Fornecedor',
        url: reader.result as string,
        data: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      };
      setSupplierDocs(prev => [...prev, newDoc]);
      toast.success(`📄 Orçamento "${file.name}" anexado com sucesso!`);
    };
    reader.readAsDataURL(file);
  };

  const handleEnviarRelatorioCotacaoWhatsApp = () => {
    const gestorFone = (data.oficinaConfig?.whatsapp || '24999890127').replace(/\D/g, '');
    const link = `${window.location.origin}/public/cotacao/${selectedOS.id}`;
    const osCode = `OS-${String(selectedOS.numero).padStart(4, '0')}`;
    const msg = `Aprove a cotação da ${osCode} pelo link ${link}`;

    window.open(`https://wa.me/55${gestorFone}?text=${encodeURIComponent(msg)}`, '_blank');
    toast.success("Abrindo WhatsApp com o link de aprovação para o Gestor!");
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

    // Habilitar automaticamente na planilha os fornecedores enviados ao WhatsApp
    setFornecedoresMarcados(prev => {
      const next = [...prev];
      selectedAutopeças.forEach(fornId => {
        if (!next.includes(fornId)) {
          next.push(fornId);
        }
      });
      return next;
    });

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

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowSendCotacaoChoiceModal(true)}
              className="w-full px-5 py-3 bg-[#008b8b] hover:bg-[#007373] text-white font-black text-xs uppercase rounded-xl transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
            >
              <Send className="w-4 h-4 text-emerald-300" /> Enviar Cotação
            </button>
          </div>
        </div>
      </div>

      {/* ===== SEÇÃO 5: PLANILHA DE COMPARAÇÃO DE COTAÇÕES DE AUTOPEÇAS / FORNECEDORES ===== */}
      <div className="bg-card border-2 border-primary/20 rounded-[2.5rem] p-6 shadow-lg space-y-6">
        {/* Header da Planilha */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 text-primary rounded-2xl border border-primary/20">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black uppercase text-foreground tracking-wide leading-tight">
                Comparativo<br />de cotações
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap md:flex-nowrap items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={() => {
                setCustomFornNome('');
                setCustomFornFone('');
                setShowAddCustomSupplierModal(true);
              }}
              className="flex-1 md:flex-none px-3.5 py-2.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Pesquisar fornecedores cadastrados ou inserir um novo fornecedor"
            >
              <UserPlus className="w-4 h-4" /> + Fornecedor
            </button>

            {/* Botão Histórico ao lado de Fornecedores */}
            <button
              type="button"
              onClick={handleToggleHistoricoEstoque}
              className={`flex-1 md:flex-none px-3.5 py-2.5 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 whitespace-nowrap border cursor-pointer ${
                historicoEstoqueAtivo
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-500 shadow-md shadow-amber-500/25 ring-2 ring-amber-400/40 font-black'
                  : 'bg-secondary/60 hover:bg-secondary text-muted-foreground border-border/80'
              }`}
              title={
                historicoEstoqueAtivo
                  ? 'Histórico de Estoque: HABILITADO. Clique para desabilitar e manter os valores zerados.'
                  : 'Histórico de Estoque: DESABILITADO. Clique para analisar no estoque o último valor de compra desse produto e preencher as peças.'
              }
            >
              <History className={`w-4 h-4 ${historicoEstoqueAtivo ? 'text-slate-950 stroke-[2.5]' : 'text-muted-foreground'}`} />
              <span>Histórico</span>
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-black tracking-wider uppercase ${
                historicoEstoqueAtivo
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-background/80 text-muted-foreground border border-border/60'
              }`}>
                {historicoEstoqueAtivo ? 'Habilitado' : 'Desabilitado'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowUploadDocModal(true)}
              className="flex-1 md:flex-none px-3.5 py-2.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Anexar ou arrastar documentos e PDFs de orçamento de fornecedores"
            >
              <Upload className="w-4 h-4" /> Anexar Orçamento
            </button>

            <button
              type="button"
              onClick={handleEnviarRelatorioCotacaoWhatsApp}
              className="flex-1 md:flex-none px-3.5 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Envia a planilha de cotação para aprovação do Gestor da oficina via WhatsApp"
            >
              <MessageCircle className="w-4 h-4" /> Enviar p/ Gestor
            </button>

            <button
              type="button"
              onClick={() => setShowPrintMatrizModal(true)}
              className="flex-1 md:flex-none px-3.5 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Imprimir ou salvar PDF da Planilha Comparativa"
            >
              <Printer className="w-4 h-4" /> Imprimir / PDF
            </button>
          </div>
        </div>

        {/* LISTA DE DOCUMENTOS DE FORNECEDORES ANEXADOS */}
        {supplierDocs.length > 0 && (
          <div className="p-4 bg-secondary/30 rounded-2xl border border-border space-y-2">
            <span className="text-xs font-black uppercase text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" /> Documentos e PDFs de Orçamentos Anexados ({supplierDocs.length})
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {supplierDocs.map(doc => (
                <div key={doc.id} className="p-2.5 bg-card border border-border rounded-xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <FileCode className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div className="truncate">
                      <p className="font-bold truncate text-foreground text-[11px]">{doc.nome}</p>
                      <p className="text-[9px] text-muted-foreground">{doc.data}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSupplierDocs(prev => prev.filter(d => d.id !== doc.id))}
                    className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-md"
                    title="Remover documento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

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
                  "O fornecedor <strong className="text-amber-600">{analiseMatriz.campeaoGeral.nome}</strong> é a <span className="font-bold underline">Melhor Cotação Total</span> com total de <strong>R$ {analiseMatriz.campeaoGeral.total.toFixed(2)}</strong>. Com o <span className="text-emerald-600 font-black">Rateio de Menor Preço por Item</span>, o custo total cai para <strong>R$ {analiseMatriz.totalRateio.toFixed(2)}</strong> (Economia de <strong>R$ {analiseMatriz.economiaRateio.toFixed(2)}</strong>)!"
                </p>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Preencha os valores de ao menos um fornecedor para que o Carlos IA efetue os cálculos comparativos automaticamente.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ESTRATÉGIA DE COMPRA DE PEÇAS / RATEIO OU SELEÇÃO MANUAL */}
        <div className="bg-secondary/40 border border-border rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-black uppercase text-foreground flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" /> Escolha a Estratégia de Compra das Peças:
            </span>
            <span className="text-[11px] text-muted-foreground">
              Define qual fornecedor será atribuído para cada peça
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setEstrategiaCotacao('rateio')}
              className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                estrategiaCotacao === 'rateio'
                  ? 'bg-emerald-500/15 border-emerald-500 ring-2 ring-emerald-500/30 text-foreground'
                  : 'bg-card border-border hover:border-primary/50 text-muted-foreground'
              }`}
            >
              <Zap className={`w-4 h-4 mt-0.5 shrink-0 ${estrategiaCotacao === 'rateio' ? 'text-emerald-600' : ''}`} />
              <div>
                <p className="font-black text-xs uppercase text-foreground">1. Rateio (Menor Preço por Item)</p>
                <p className="text-[10px] mt-0.5 text-muted-foreground">Seleciona automaticamente o menor valor de cada peça entre os fornecedores.</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEstrategiaCotacao('melhor_total')}
              className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                estrategiaCotacao === 'melhor_total'
                  ? 'bg-amber-500/15 border-amber-500 ring-2 ring-amber-500/30 text-foreground'
                  : 'bg-card border-border hover:border-primary/50 text-muted-foreground'
              }`}
            >
              <Trophy className={`w-4 h-4 mt-0.5 shrink-0 ${estrategiaCotacao === 'melhor_total' ? 'text-amber-600' : ''}`} />
              <div>
                <p className="font-black text-xs uppercase text-foreground">2. Melhor Cotação Total</p>
                <p className="text-[10px] mt-0.5 text-muted-foreground">Compra todo o lote com a empresa que apresentou o menor valor total somado.</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEstrategiaCotacao('manual')}
              className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                estrategiaCotacao === 'manual'
                  ? 'bg-blue-500/15 border-blue-500 ring-2 ring-blue-500/30 text-foreground'
                  : 'bg-card border-border hover:border-primary/50 text-muted-foreground'
              }`}
            >
              <MousePointer className={`w-4 h-4 mt-0.5 shrink-0 ${estrategiaCotacao === 'manual' ? 'text-blue-600' : ''}`} />
              <div>
                <p className="font-black text-xs uppercase text-foreground">3. Seleção Manual por Item</p>
                <p className="text-[10px] mt-0.5 text-muted-foreground">Clique direto na célula da tabela para escolher de qual fornecedor comprar cada item.</p>
              </div>
            </button>
          </div>
        </div>

        {/* ALERTA / RESUMO DE PEÇAS EM ESTOQUE PRÓPRIO */}
        {pecaItens.filter(p => p.desmarcado || p.statusPeca === 'estoque').length > 0 && (
          <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-500/20 text-blue-600 rounded-xl shrink-0 mt-0.5">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <span className="font-black uppercase text-blue-600 tracking-wide text-xs block">
                  📦 Peças Atendidas pelo Estoque Próprio ({pecaItens.filter(p => p.desmarcado || p.statusPeca === 'estoque').length})
                </span>
                <p className="text-muted-foreground text-[11px] mt-0.5">
                  Estes itens possuem saldo disponível no estoque da oficina e foram removidos da cotação externa.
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
          <div className="bg-secondary/20 rounded-[2rem] p-10 border border-dashed border-border flex flex-col items-center justify-center text-center space-y-4">
            <div className="p-4 bg-amber-500/10 text-amber-500 rounded-full">
              <FileSpreadsheet className="w-10 h-10" />
            </div>
            <div className="max-w-md space-y-1">
              <h4 className="text-sm font-black text-foreground uppercase tracking-wide">Nenhuma autopeças na planilha</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Adicione peças na OS para habilitar a comparação entre fornecedores.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-xs min-w-[950px]">
              <thead>
                <tr className="bg-secondary/70 text-muted-foreground text-left border-b border-border">
                  <th className="p-3.5 font-black uppercase text-[10px] tracking-wider w-48">Peça / Componente</th>
                  <th className="p-3.5 text-center font-black uppercase text-[10px] tracking-wider w-16">Qtd</th>
                  {fornecedoresCotação.map(f => (
                    <th key={f.id} className="p-3.5 text-center font-black uppercase text-[10px] tracking-wider bg-secondary/40 min-w-[200px] relative group">
                      <div className="flex flex-col items-center justify-center">
                        <div className="flex items-center gap-1.5 justify-center w-full">
                          <span className="text-foreground font-black tracking-tight">{f.nome}</span>
                          <button
                            type="button"
                            onClick={() => handleExcluirFornecedorDaPlanilha(f.id, f.nome)}
                            className="text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 p-1 rounded-lg transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0"
                            title="Excluir fornecedor do comparativo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {f.fone && (
                          <span className="text-[9px] font-mono text-muted-foreground font-normal mt-0.5">Tel: {f.fone}</span>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="p-3.5 text-right font-black uppercase text-[10px] tracking-wider w-40 bg-emerald-500/10 text-emerald-600">
                    Fornecedor Selecionado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pecaItens.filter(p => !p.desmarcado).map(p => {
                  const winner = getWinningFornecedorForItem(p.id);

                  // Cálculos de comparação de preços do item entre fornecedores
                  const itemQuotes = fornecedoresCotação.map(f => {
                    const cell = getCotacaoCell(cotacoesMatriz, p.id, f.id, 0, p.qualidade || '1ª Linha');
                    const liq = getCustoLiquidoCell(cell);
                    const bruto = Number(cell.precoCusto) || 0;
                    return { fornId: f.id, cell, liq, bruto };
                  });

                  const validPrices = itemQuotes.filter(q => q.bruto > 0 && q.liq > 0).map(q => q.liq);
                  const maxPrice = validPrices.length > 1 ? Math.max(...validPrices) : -1;

                  return (
                    <tr key={p.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-3.5 font-bold text-foreground uppercase">
                        <div>{p.descricao}</div>
                        <div className="text-[10px] font-normal text-muted-foreground mt-0.5 flex items-center gap-2">
                          <span>Tipo: <span className="font-semibold text-primary">{p.qualidade || '1ª Linha'}</span></span>
                        </div>
                      </td>

                      <td className="p-3.5 text-center font-mono font-bold">
                        {p.quantidade}x
                      </td>

                      {fornecedoresCotação.map(f => {
                        const q = itemQuotes.find(item => item.fornId === f.id)!;
                        const cell = q.cell;
                        const custoLiq = q.liq;
                        const isZerado = q.bruto === 0 || custoLiq === 0;
                        const isWinner = !isZerado && winner?.fornId === f.id && custoLiq > 0;
                        const isMaisCaro = !isZerado && !isWinner && validPrices.length > 1 && custoLiq === maxPrice;
                        const isFromHistorico = historicoEstoqueAtivo && celulasPreenchidasPeloHistorico.some(c => c.itemId === p.id && c.fornId === f.id);

                        // Estilos de Cor Conforme Especificado:
                        // 1. SELECIONADO / VENCEDOR COM VALOR = VERDE
                        // 2. ZERADO = NEUTRO / PONTILHADO (Aguardando cotação)
                        // 3. MAIS CARO = AMARELO
                        // 4. RESTO = CARD PADRÃO
                        let cellClass = "bg-card border border-border/80 text-foreground hover:border-primary/50";
                        let btnClass = "bg-secondary/80 text-foreground border-border/80 hover:bg-primary/10";

                        if (isWinner) {
                          cellClass = "bg-emerald-500/15 border-2 border-emerald-500 text-emerald-950 dark:text-emerald-200 shadow-xs";
                          btnClass = "bg-emerald-600 text-white border-emerald-600 font-black shadow-xs";
                        } else if (isZerado) {
                          cellClass = "bg-secondary/20 border border-dashed border-border/80 text-muted-foreground hover:border-primary/50";
                          btnClass = "bg-secondary/60 text-muted-foreground border-border/60 font-medium";
                        } else if (isMaisCaro) {
                          cellClass = "bg-amber-500/15 border-2 border-amber-500/80 text-amber-950 dark:text-amber-200 font-bold";
                          btnClass = "bg-amber-500/25 text-amber-800 dark:text-amber-200 border-amber-500/50 font-bold";
                        }

                        return (
                          <td
                            key={f.id}
                            onClick={() => handleSelectManualSupplierCell(p.id, f.id)}
                            className={`p-3 text-center transition-all cursor-pointer rounded-xl ${cellClass}`}
                          >
                            <div className="flex flex-col items-center justify-center min-w-[215px] space-y-2 text-center" onClick={e => e.stopPropagation()}>
                              {/* Headers Row */}
                              <div className="flex items-center justify-between w-full text-[10px] font-black uppercase tracking-wider opacity-85 select-none">
                                <div className="flex-1 text-center">Preço</div>
                                <div className="text-muted-foreground font-light shrink-0 px-2">|</div>
                                <div className="flex-1 text-center">Desc (%)</div>
                                <div className="text-muted-foreground font-light shrink-0 px-2">|</div>
                                <div className="flex-1 text-center font-extrabold">Total</div>
                              </div>

                              {/* Values / Inputs Row */}
                              <div className="flex items-center justify-between w-full font-mono font-bold text-xs">
                                {/* Preço Input */}
                                <div className="flex-1 flex items-center justify-center min-w-0">
                                  <span className="text-[10px] select-none opacity-80 mr-0.5">R$</span>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={cell.precoCusto || ''}
                                    onChange={e => handleUpdateMatrizCell(p.id, f.id, { precoCusto: Number(e.target.value) })}
                                    placeholder="0,00"
                                    className="w-full bg-transparent border-0 p-0 text-center font-mono font-bold text-xs focus:ring-0 focus:outline-none focus:border-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                </div>

                                <div className="text-muted-foreground font-light shrink-0 px-2">|</div>

                                {/* Desconto Input */}
                                <div className="flex-1 flex items-center justify-center min-w-0">
                                  <input
                                    type="number"
                                    step="0.1"
                                    value={cell.desconto || ''}
                                    onChange={e => handleUpdateMatrizCell(p.id, f.id, { desconto: Number(e.target.value) })}
                                    placeholder="0"
                                    className="w-12 bg-transparent border-0 p-0 text-center font-mono font-bold text-xs focus:ring-0 focus:outline-none focus:border-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  <span className="text-[11px] font-extrabold text-muted-foreground select-none shrink-0 ml-0.5">
                                    %
                                  </span>
                                </div>

                                <div className="text-muted-foreground font-light shrink-0 px-2">|</div>

                                {/* Total (Liquido) */}
                                <div className="flex-1 text-center font-black">
                                  R$ {custoLiq.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                              </div>

                              {isFromHistorico && (
                                <div className="w-full flex items-center justify-center gap-1 text-[9px] font-black text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded py-0.5">
                                  <History className="w-2.5 h-2.5" /> Última Compra Estoque
                                </div>
                              )}

                              {/* Bottom Selector & Quality row */}
                              <div className="pt-2 border-t border-dashed border-muted-foreground/20 w-full flex items-center justify-between gap-1 text-[10px]">
                                <select
                                  value={cell.qualidade || '1ª Linha'}
                                  onChange={e => handleUpdateMatrizCell(p.id, f.id, { qualidade: e.target.value })}
                                  className="bg-transparent border-0 p-0 text-[10px] font-black text-muted-foreground focus:ring-0 focus:outline-none cursor-pointer hover:text-foreground transition-colors"
                                >
                                  <option value="1ª Linha">1ª Linha</option>
                                  <option value="Original">Original</option>
                                  <option value="Paralelo">Paralelo</option>
                                  <option value="2ª Linha">2ª Linha</option>
                                  <option value="Recondicionado">Recondicionado</option>
                                  <option value="Usado">Usado</option>
                                </select>

                                <button
                                  type="button"
                                  onClick={() => handleSelectManualSupplierCell(p.id, f.id)}
                                  className={`px-2 py-0.5 rounded text-[9px] font-black uppercase transition-all ${
                                    isWinner 
                                      ? 'bg-emerald-600 text-white shadow-xs' 
                                      : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                                  }`}
                                >
                                  {isWinner ? '✓ Campeão' : 'Escolher'}
                                </button>
                              </div>
                            </div>
                          </td>
                        );
                      })}

                      <td className="p-3.5 text-right font-mono font-bold bg-emerald-500/10 text-emerald-600">
                        {winner ? (
                          <div className="flex flex-col items-end space-y-0.5">
                            <span className="text-xs text-emerald-600 font-black">R$ {getCustoLiquidoCell(winner.cell).toFixed(2)}</span>
                            <span className="text-[9px] text-emerald-600 font-bold uppercase">({winner.fornNome})</span>
                            <span className="text-[9px] text-muted-foreground font-medium">{winner.cell.qualidade || '1ª Linha'}</span>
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
                    TOTAL DA COTAÇÃO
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
                              <Trophy className="w-2.5 h-2.5" /> Campeão Total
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

        {/* RODAPÉ DO CARD DA MATRIZ - BOTÃO DE APLICAR NO ORÇAMENTO DO CLIENTE */}
        <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs font-black uppercase text-foreground block">
              Estratégia Escolhida: <span className="text-primary underline">{estrategiaCotacao === 'rateio' ? 'Rateio por Menor Preço' : estrategiaCotacao === 'melhor_total' ? 'Melhor Cotação Total' : 'Seleção Manual por Item'}</span>
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Ao aplicar, os valores das peças na proposta do cliente serão atualizados e o histórico de preços será atualizado.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAplicarCotacaoSelecionadaNoOrcamento}
            className="w-full sm:w-auto px-6 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase rounded-xl transition-all shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-95 shrink-0"
          >
            <Zap className="w-4 h-4" /> aplicar no orçamento do cliente
          </button>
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
      </div>

      {/* MODAL: Adicionar Fornecedor (+ Cadastrado ou Novo) */}
      {showAddCustomSupplierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-card text-foreground rounded-2xl p-6 shadow-2xl w-full max-w-lg border border-border space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-500/10 text-blue-600 rounded-xl">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase text-foreground">
                    Adicionar Fornecedor ao Comparativo
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Pesquise entre os cadastrados ou insira um fornecedor novo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCustomSupplierModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Campo de Busca / Nome */}
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                  Buscar Cadastrado ou Digitar Nome do Fornecedor *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={customFornNome}
                  onChange={e => setCustomFornNome(e.target.value)}
                  placeholder="Digite o nome (ex: VR BRUNO ou Auto Peças Modelo)..."
                  className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground outline-none focus:border-primary"
                />
              </div>

              {/* Lista de Fornecedores Cadastrados Encontrados */}
              {listaAutopeças.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">
                    Fornecedores Cadastrados
                  </span>
                  <div className="space-y-1">
                    {listaAutopeças
                      .filter(f => !customFornNome.trim() || f.nome.toLowerCase().includes(customFornNome.toLowerCase()) || (f.telefone && f.telefone.includes(customFornNome)))
                      .map(f => {
                        const isMarcado = fornecedoresMarcados.includes(f.id);

                        return (
                          <div
                            key={f.id}
                            onClick={() => {
                              setFornecedoresMarcados(prev => {
                                if (isMarcado) {
                                  toast.info(`Fornecedor "${f.nome}" removido do comparativo.`);
                                  return prev.filter(id => id !== f.id);
                                } else {
                                  toast.success(`Fornecedor "${f.nome}" habilitado no comparativo!`);
                                  return [...prev, f.id];
                                }
                              });
                            }}
                            className={`p-2.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                              isMarcado
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-foreground'
                                : 'bg-secondary/30 border-border/60 hover:bg-secondary/60 text-muted-foreground'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isMarcado}
                                onChange={() => {}} // Handled by outer div click
                                className="w-4 h-4 rounded accent-emerald-500 shrink-0 pointer-events-none"
                              />
                              <div>
                                <span className={`text-xs font-bold block ${isMarcado ? 'text-foreground' : 'text-muted-foreground'}`}>{f.nome}</span>
                                {f.telefone && (
                                  <span className="text-[10px] text-muted-foreground font-mono">Tel: {f.telefone}</span>
                                )}
                              </div>
                            </div>
                            <span className={`text-[9px] font-black uppercase px-2 py-1 rounded ${
                              isMarcado 
                                ? 'bg-emerald-500/20 text-emerald-600' 
                                : 'bg-secondary text-muted-foreground'
                            }`}>
                              {isMarcado ? 'Ativo' : 'Inativo'}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Seção para cadastrar novo avulso caso queira */}
              <div className="pt-2 border-t border-border space-y-3">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider block">
                  Ou Adicionar Fornecedor Não Cadastrado
                </span>
 
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-muted-foreground">
                    Telefone / WhatsApp (Opcional)
                  </label>
                  <input
                    type="text"
                    value={customFornFone}
                    onChange={e => setCustomFornFone(e.target.value)}
                    placeholder="Ex: (24) 99999-8888"
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground outline-none focus:border-primary"
                  />
                </div>
 
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCustomSupplierModal(false)}
                    className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs rounded-xl uppercase transition-all"
                  >
                    Cancelar
                  </button>
 
                  <button
                    type="button"
                    disabled={!customFornNome.trim()}
                    onClick={() => {
                      if (!customFornNome.trim()) return;
                      const newFornId = `custom_forn_${Date.now()}`;
                      const newForn = {
                        id: newFornId,
                        nome: customFornNome.trim(),
                        fone: customFornFone.trim() || undefined
                      };
                      setCustomSuppliers(prev => [...prev, newForn]);
                      setFornecedoresMarcados(prev => [...prev, newFornId]);
                      setCustomFornNome('');
                      setCustomFornFone('');
                      setShowAddCustomSupplierModal(false);
                      toast.success(`Fornecedor "${newForn.nome}" adicionado e habilitado no comparativo!`);
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl uppercase flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20 disabled:opacity-40"
                  >
                    <UserPlus className="w-4 h-4" /> Inserir Novo "{customFornNome.trim() || 'Fornecedor'}"
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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

      {/* IMPRESSÃO / PDF DE COTAÇÃO (APENAS PEÇAS E DADOS DO CARRO) */}
      {showPrintCotacaoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs print:p-0 print:bg-white print:fixed print:inset-0">
          <div className="bg-white text-slate-900 rounded-2xl p-8 shadow-2xl w-full max-w-2xl space-y-6 max-h-[90vh] overflow-y-auto print:max-h-none print:shadow-none print:p-0 print:w-full print:border-0">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">Solicitação de Cotação de Peças</h2>
                <p className="text-xs text-slate-500 font-bold">CARCONTROL Elite Service</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono font-bold text-slate-700">O.S. #{formatOSNumber(selectedOS.numero)}</p>
                <p className="text-[10px] text-slate-500">{new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            {/* Informações do Veículo e Cliente */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-800">
                <span>Veículo: </span> 
                <span className="font-extrabold">{carro?.marca} {carro?.modelo} ({carro?.anoFabricacao || 'Ano N/I'})</span>
              </p>
              <p className="font-bold text-slate-800">
                <span>Placa: </span>
                <span className="font-mono font-extrabold">{carro?.placa || 'Sem placa'}</span>
              </p>
              {cliente?.nome && (
                <p className="font-bold text-slate-800">
                  <span>Cliente: </span>
                  <span>{cliente.nome}</span>
                </p>
              )}
            </div>

            {/* Lista de Peças Solicitadas para Cotação (Apenas Peças) */}
            <div>
              <h3 className="text-xs font-black uppercase text-slate-600 mb-2">Peças Solicitadas para Cotação</h3>
              <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden">
                <thead className="bg-slate-100 border-b border-slate-200 font-bold">
                  <tr>
                    <th className="p-3 w-10 text-center">#</th>
                    <th className="p-3">Peça / Item</th>
                    <th className="p-3 text-center">Qtd</th>
                    <th className="p-3">Qualidade / Linha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pecaItens.filter(p => !p.desmarcado).map((p, idx) => (
                    <tr key={p.id}>
                      <td className="p-3 text-center font-mono text-slate-400 font-bold">{idx + 1}</td>
                      <td className="p-3 font-bold uppercase text-slate-900">{p.descricao}</td>
                      <td className="p-3 text-center font-mono font-bold text-slate-900">{p.quantidade} un.</td>
                      <td className="p-3 font-bold text-slate-700">{p.qualidade ? p.qualidade.replace('_', ' ').toUpperCase() : 'NOVA / 1ª LINHA'}</td>
                    </tr>
                  ))}
                  {pecaItens.filter(p => !p.desmarcado).length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-500 italic font-medium">
                        Nenhuma peça cadastrada para cotação nesta O.S.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex gap-3 justify-end pt-4 border-t border-slate-200 print:hidden">
              <button onClick={() => setShowPrintCotacaoModal(false)} className="px-6 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-bold text-xs uppercase transition-colors">
                Fechar
              </button>
              <button onClick={() => window.print()} className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-black text-xs uppercase shadow-md flex items-center gap-2 transition-colors">
                <Printer className="w-4 h-4" /> Baixar PDF / Imprimir Cotação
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

              {/* Painel Inteligente Carlos IA: Peças Utilizadas no Serviço */}
              {(() => {
                if (!novoServicoNome || novoServicoNome.trim().length < 2) return null;
                const servCadastrado = (data.servicos || []).find((s: Servico) => 
                  s.nome.toLowerCase() === novoServicoNome.trim().toLowerCase()
                );
                const pecasDetectadas = getKitPecasParaServico(novoServicoNome.trim(), servCadastrado, data, carro);
                if (pecasDetectadas.length === 0) return null;

                const naoCadastradas = pecasDetectadas.filter(p => !p.cadastradoNoEstoque || !p.produtoId);

                return (
                  <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border/80 space-y-2.5 animate-in fade-in">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-primary" />
                        <span className="text-xs font-black uppercase text-foreground">
                          Peças Utilizadas Neste Serviço ({pecasDetectadas.length})
                        </span>
                      </div>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border uppercase ${
                        pecasDetectadas[0]?.origem === 'cadastro'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          : pecasDetectadas[0]?.origem === 'historico_os'
                          ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                          : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                      }`}>
                        {pecasDetectadas[0]?.origem === 'cadastro' && '✅ Cadastradas no Serviço'}
                        {pecasDetectadas[0]?.origem === 'historico_os' && '📜 Histórico de OS'}
                        {pecasDetectadas[0]?.origem === 'carlos_ia' && '🤖 Recomendação Carlos IA'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {pecasDetectadas.map(p => (
                        <span
                          key={p.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                            p.cadastradoNoEstoque
                              ? 'bg-background border-border text-foreground'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {p.imageUrl && (
                            <img
                              src={p.imageUrl}
                              alt=""
                              className="w-4 h-4 rounded-md object-cover shrink-0"
                              referrerPolicy="no-referrer"
                            />
                          )}
                          <span>{p.nome}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">({p.quantidade}x)</span>
                          {p.grupoSugerido && (
                            <span className="text-[9px] px-1 py-0.2 rounded bg-secondary text-foreground/80 font-semibold">
                              {p.grupoSugerido.split(' / ')[0]}
                            </span>
                          )}
                          {p.cadastradoNoEstoque ? (
                            <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-black">✓ Estoque</span>
                          ) : (
                            <span className="text-[9px] text-amber-600 dark:text-amber-400 font-black">⚠️ Não cadastrado</span>
                          )}
                        </span>
                      ))}
                    </div>

                    {/* Quando não tiver cadastro apresentado no histórico: Carlos IA pergunta se pode cadastrar para o usuário dar um OK */}
                    {naoCadastradas.length > 0 ? (
                      <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 space-y-2 mt-2">
                        <div className="flex items-start gap-2.5">
                          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-foreground">Carlos IA — Cadastro Completo Ideal</span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-600 dark:text-purple-400 font-bold uppercase">
                                {naoCadastradas.length} pendente(s)
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              {naoCadastradas.length === 1 ? 'Esta peça não consta' : 'Estas peças não constam'} no catálogo. Posso cadastrar com <strong>foto, marca 1ª linha, código/SKU e valores de histórico ou mercado</strong> automaticamente?
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              cadastrarPecasComCarlosIA(
                                naoCadastradas.map(p => ({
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
                                servCadastrado?.id || novoServicoNome.trim(),
                                data,
                                setData,
                                carro
                              );
                              toast.success(`Carlos IA cadastrou ${naoCadastradas.length} peça(s) no estoque com foto, marca e dados completos!`);
                            }}
                            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm shrink-0 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>OK, Carlos pode cadastrar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span><strong>Carlos IA:</strong> Todas as peças deste serviço estão cadastradas e verificadas no estoque.</span>
                      </div>
                    )}
                  </div>
                );
              })()}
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

      {/* MODAL DE ESCOLHA DE ENVIO DA COTAÇÃO (WHATSAPP COM PDF OU BAIXAR/IMPRIMIR PDF) */}
      {showSendCotacaoChoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-card w-full max-w-lg rounded-3xl border border-border shadow-2xl overflow-hidden p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-[#008b8b]/10 text-[#008b8b] rounded-2xl border border-[#008b8b]/20">
                  <Send className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base uppercase text-foreground">Enviar Cotação de Peças</h3>
                  <p className="text-xs text-muted-foreground">Escolha como deseja transmitir a cotação das peças</p>
                </div>
              </div>
              <button
                onClick={() => setShowSendCotacaoChoiceModal(false)}
                className="p-2 rounded-xl text-muted-foreground hover:bg-secondary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowSendCotacaoChoiceModal(false);
                  setShowEnviarCotacaoModal(true);
                }}
                className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-left transition-all flex items-center gap-4 group"
              >
                <div className="p-3 bg-emerald-600 text-white rounded-xl shadow-md group-hover:scale-105 transition-transform">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <span className="font-black text-sm uppercase text-emerald-600 dark:text-emerald-400 block">
                    Enviar via WhatsApp (Anexando PDF)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Abre o seletor de autopeças e envia a lista de peças formatada com link do PDF da cotação.
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSendCotacaoChoiceModal(false);
                  setShowPrintCotacaoModal(true);
                }}
                className="p-4 rounded-2xl border border-border bg-secondary/50 hover:bg-secondary text-left transition-all flex items-center gap-4 group"
              >
                <div className="p-3 bg-primary text-white rounded-xl shadow-md group-hover:scale-105 transition-transform">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <span className="font-black text-sm uppercase text-foreground block">
                    Baixar / Imprimir PDF da Cotação
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Gera o documento limpo com dados do veículo e lista de peças para impressão ou envio direto.
                  </span>
                </div>
              </button>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowSendCotacaoChoiceModal(false)}
                className="px-5 py-2.5 bg-secondary text-foreground hover:bg-secondary/80 rounded-xl text-xs font-bold uppercase"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE UPLOAD / DRAG AND DROP DE ORÇAMENTOS DE FORNECEDORES */}
      {showUploadDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-card w-full max-w-md rounded-3xl border border-border shadow-2xl overflow-hidden p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/10 text-primary rounded-2xl border border-primary/20">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base uppercase text-foreground">Anexar Orçamento do Fornecedor</h3>
                  <p className="text-xs text-muted-foreground">Arraste ou selecione o arquivo PDF/Imagem</p>
                </div>
              </div>
              <button
                onClick={() => setShowUploadDocModal(false)}
                className="p-2 rounded-xl text-muted-foreground hover:bg-secondary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleFileUpload(e.dataTransfer.files[0]);
                  setShowUploadDocModal(false);
                }
              }}
              className="border-2 border-dashed border-primary/40 hover:border-primary bg-primary/5 rounded-2xl p-8 text-center space-y-3 cursor-pointer transition-all"
              onClick={() => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'application/pdf,image/*';
                input.onchange = (e) => {
                  const target = e.target as HTMLInputElement;
                  if (target?.files && target.files[0]) {
                    handleFileUpload(target.files[0]);
                    setShowUploadDocModal(false);
                  }
                };
                input.click();
              }}
            >
              <div className="p-4 bg-primary/10 text-primary rounded-full inline-block">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-black text-xs uppercase text-foreground">Clique para escolher ou arraste o arquivo aqui</p>
                <p className="text-[11px] text-muted-foreground mt-1">Suporta arquivos PDF, JPG ou PNG de propostas de fornecedores</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowUploadDocModal(false)}
                className="px-5 py-2.5 bg-secondary text-foreground hover:bg-secondary/80 rounded-xl text-xs font-bold uppercase"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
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
