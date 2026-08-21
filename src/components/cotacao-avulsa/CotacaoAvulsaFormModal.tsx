"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { 
  CotacaoAvulsa, 
  CotacaoAvulsaItem, 
  Cliente, 
  Carro, 
  TipoItem, 
  StatusCotacaoAvulsa 
} from '@/types/mecanicaflow';
import { 
  X, Plus, Trash2, Zap, Clock, Wrench, Package, 
  DollarSign, Calendar, Smartphone, User, Car as CarIcon, 
  Tag, Percent, Check, AlertCircle, FileText, Sparkles, ChevronRight,
  History, ArrowRight, Loader2, Info
} from 'lucide-react';
import { 
  generateNextCANumber, 
  calculateExpiryDate, 
  calculateCATotals, 
  getCAItemSubtotal 
} from '@/utils/cotacaoAvulsaUtils';
import { ServicoKitModal } from '@/components/checkin/ServicoKitModal';
import { getKitPecasParaServico } from '@/utils/serviceKitEngine';
import { 
  findHistoricalPrice, 
  estimateMarketPriceWithCarlos, 
  estimateServiceLaborWithCarlos,
  type MarketEstimateResult,
  type ServiceLaborEstimateResult
} from '@/utils/pricingEngine';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialData?: CotacaoAvulsa | null;
  onSaved?: (ca: CotacaoAvulsa, openProposal?: boolean) => void;
}

export function CotacaoAvulsaFormModal({ isOpen, onClose, initialData, onSaved }: Props) {
  const { data, setData } = useApp();

  // Modo de Cliente (Novo Rápido vs Cadastrado)
  const [isClienteExistente, setIsClienteExistente] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState('');
  const [selectedCarroId, setSelectedCarroId] = useState('');
  const [clienteSearch, setClienteSearch] = useState('');

  // Dados do Cliente Rápido
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [veiculoModelo, setVeiculoModelo] = useState('');
  const [veiculoPlaca, setVeiculoPlaca] = useState('');
  const [veiculoMarca, setVeiculoMarca] = useState('');
  const [veiculoAno, setVeiculoAno] = useState<number | undefined>(undefined);
  const [veiculoKm, setVeiculoKm] = useState<number | undefined>(undefined);

  // Vigência da Proposta (Dias)
  const [validadeDias, setValidadeDias] = useState<number>(15);
  const [dataValidade, setDataValidade] = useState<string>(calculateExpiryDate(15));

  // Itens da Cotação
  const [itens, setItens] = useState<CotacaoAvulsaItem[]>([]);

  // Novo item em edição
  const [itemTipo, setItemTipo] = useState<TipoItem>('mao_de_obra');
  const [itemDescricao, setItemDescricao] = useState('');
  const [itemQtd, setItemQtd] = useState(1);
  const [itemPreco, setItemPreco] = useState(0);
  const [itemCusto, setItemCusto] = useState(0);
  const [itemQualidade, setItemQualidade] = useState('primeira_linha');
  const [itemDesconto, setItemDesconto] = useState(0);
  const [itemTipoDesconto, setItemTipoDesconto] = useState<'valor' | 'porcentagem'>('porcentagem');

  // Integração com Kit de Peças & Carlos IA
  const [showServicoKitModal, setShowServicoKitModal] = useState(false);
  const [servicoParaKit, setServicoParaKit] = useState<{
    nome: string;
    preco: number;
    quantidade: number;
  } | null>(null);

  const [isEstimatingWithCarlos, setIsEstimatingWithCarlos] = useState(false);
  const [carlosEstimateResult, setCarlosEstimateResult] = useState<MarketEstimateResult | ServiceLaborEstimateResult | null>(null);

  // Condições Comerciais e Descontos Globais
  const [formaPagamento, setFormaPagamento] = useState('');
  const [previsaoEntrega, setPrevisaoEntrega] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [descontoAdicionalGeral, setDescontoAdicionalGeral] = useState(0);
  const [tipoDescontoAdicionalGeral, setTipoDescontoAdicionalGeral] = useState<'valor' | 'porcentagem'>('valor');
  const [vendedorResponsavel, setVendedorResponsavel] = useState('');

  // Atualiza data de validade quando os dias mudam
  useEffect(() => {
    setDataValidade(calculateExpiryDate(validadeDias));
  }, [validadeDias]);

  // Carregar dados se for edição
  useEffect(() => {
    if (initialData) {
      setIsClienteExistente(!!initialData.isClienteExistente);
      setSelectedClienteId(initialData.clienteId || '');
      setSelectedCarroId(initialData.carroId || '');
      setClienteNome(initialData.clienteNome || '');
      setClienteTelefone(initialData.clienteTelefone || '');
      setClienteEmail(initialData.clienteEmail || '');
      setVeiculoModelo(initialData.veiculoModelo || '');
      setVeiculoPlaca(initialData.veiculoPlaca || '');
      setVeiculoMarca(initialData.veiculoMarca || '');
      setVeiculoAno(initialData.veiculoAno);
      setVeiculoKm(initialData.veiculoKm);
      setValidadeDias(initialData.validadeDias || 15);
      setDataValidade(initialData.dataValidade || calculateExpiryDate(initialData.validadeDias || 15));
      setItens(initialData.itens || []);
      setFormaPagamento(initialData.formaPagamento || '');
      setPrevisaoEntrega(initialData.previsaoEntrega || '');
      setObservacoes(initialData.observacoes || '');
      setDescontoAdicionalGeral(initialData.descontoAdicionalGeral || 0);
      setTipoDescontoAdicionalGeral(initialData.tipoDescontoAdicionalGeral || 'valor');
      setVendedorResponsavel(initialData.vendedorResponsavel || '');
    } else {
      // Padrão novo
      setIsClienteExistente(false);
      setSelectedClienteId('');
      setSelectedCarroId('');
      setClienteNome('');
      setClienteTelefone('');
      setClienteEmail('');
      setVeiculoModelo('');
      setVeiculoPlaca('');
      setVeiculoMarca('');
      setVeiculoAno(undefined);
      setVeiculoKm(undefined);
      setValidadeDias(15);
      setDataValidade(calculateExpiryDate(15));
      setItens([]);
      setFormaPagamento('À vista no Pix ou até 6x no cartão de crédito');
      setPrevisaoEntrega('1 a 2 dias úteis após aprovação');
      setObservacoes('');
      setDescontoAdicionalGeral(0);
      setTipoDescontoAdicionalGeral('valor');
      setVendedorResponsavel('');
    }
  }, [initialData, isOpen]);

  // Clientes filtrados para busca
  const clientesFiltrados = useMemo(() => {
    if (!clienteSearch.trim()) return data.clientes.slice(0, 10);
    const s = clienteSearch.toLowerCase();
    return data.clientes.filter(c => 
      c.nome.toLowerCase().includes(s) || 
      (c.telefone && c.telefone.includes(s)) ||
      (c.cpfCnpj && c.cpfCnpj.includes(s))
    );
  }, [data.clientes, clienteSearch]);

  // Carros do cliente selecionado
  const carrosDoCliente = useMemo(() => {
    if (!selectedClienteId) return [];
    return data.carros.filter(c => c.clienteId === selectedClienteId);
  }, [data.carros, selectedClienteId]);

  // Objeto do Carro atual para contexto de kits e estimativas
  const currentCarro = useMemo<Carro | null>(() => {
    if (isClienteExistente && selectedCarroId) {
      const c = data.carros.find(car => car.id === selectedCarroId);
      if (c) return c;
    }
    if (veiculoModelo.trim()) {
      return {
        id: 'temp-car',
        clienteId: selectedClienteId || 'temp-cli',
        modelo: veiculoModelo.trim(),
        placa: veiculoPlaca.trim() || 'SEM-PLACA',
        marca: veiculoMarca.trim() || '',
        ano: veiculoAno || new Date().getFullYear(),
        km: veiculoKm || 0
      } as Carro;
    }
    return null;
  }, [isClienteExistente, selectedCarroId, data.carros, veiculoModelo, veiculoPlaca, veiculoMarca, veiculoAno, veiculoKm, selectedClienteId]);

  // Objeto do Cliente atual para contexto de histórico
  const currentCliente = useMemo<Cliente | null>(() => {
    if (isClienteExistente && selectedClienteId) {
      return data.clientes.find(c => c.id === selectedClienteId) || null;
    }
    if (clienteNome.trim()) {
      return {
        id: 'temp-cli',
        nome: clienteNome.trim(),
        telefone: clienteTelefone.trim() || undefined,
        email: clienteEmail.trim() || undefined,
      } as Cliente;
    }
    return null;
  }, [isClienteExistente, selectedClienteId, data.clientes, clienteNome, clienteTelefone, clienteEmail]);

  // Histórico de preços em tempo real
  const historicoPreco = useMemo(() => {
    if (!itemDescricao.trim() || itemDescricao.trim().length < 2) return null;
    return findHistoricalPrice(data, {
      itemName: itemDescricao.trim(),
      tipo: itemTipo,
      carro: currentCarro,
      cliente: currentCliente
    });
  }, [data, itemDescricao, itemTipo, currentCarro, currentCliente]);

  // Detecção de Kit de Peças para o serviço digitado
  const detectedKitPecas = useMemo(() => {
    if (itemTipo !== 'mao_de_obra' || !itemDescricao.trim() || itemDescricao.trim().length < 2) return [];
    const servCad = (data.servicos || []).find(s => s.nome.toLowerCase() === itemDescricao.trim().toLowerCase());
    return getKitPecasParaServico(itemDescricao.trim(), servCad, data, currentCarro);
  }, [itemTipo, itemDescricao, data, currentCarro]);

  // Quando seleciona um cliente existente
  const handleSelectCliente = (cliente: Cliente) => {
    setSelectedClienteId(cliente.id);
    setClienteNome(cliente.nome);
    setClienteTelefone(cliente.telefone || '');
    setClienteEmail(cliente.email || '');
    
    // Se tiver carros, seleciona o primeiro
    const carros = data.carros.filter(c => c.clienteId === cliente.id);
    if (carros.length > 0) {
      const primeiro = carros[0];
      setSelectedCarroId(primeiro.id);
      setVeiculoModelo(primeiro.modelo);
      setVeiculoPlaca(primeiro.placa);
      setVeiculoMarca(primeiro.marca || '');
      setVeiculoAno(primeiro.ano);
      setVeiculoKm(primeiro.km);
    } else {
      setSelectedCarroId('');
      setVeiculoModelo('');
      setVeiculoPlaca('');
      setVeiculoMarca('');
    }
  };

  // Quando seleciona um carro do cliente existente
  const handleSelectCarro = (carro: Carro) => {
    setSelectedCarroId(carro.id);
    setVeiculoModelo(carro.modelo);
    setVeiculoPlaca(carro.placa);
    setVeiculoMarca(carro.marca || '');
    setVeiculoAno(carro.ano);
    setVeiculoKm(carro.km);
  };

  // Sugestões de catálogo (Serviços e Produtos)
  const produtosSugestoes = useMemo(() => {
    if (itemTipo === 'peca') {
      if (!itemDescricao.trim()) return data.produtos.slice(0, 8);
      const s = itemDescricao.toLowerCase();
      return data.produtos.filter(p => p.nome.toLowerCase().includes(s) || (p.codigo && p.codigo.toLowerCase().includes(s)));
    } else {
      if (!itemDescricao.trim()) return data.servicos.slice(0, 8);
      const s = itemDescricao.toLowerCase();
      return data.servicos.filter(sv => sv.nome.toLowerCase().includes(s));
    }
  }, [itemTipo, itemDescricao, data.produtos, data.servicos]);

  // Executar Estimativa de Mercado / Mão de Obra com Carlos IA
  const handleEstimarComCarlosIA = async (manualDesc?: string) => {
    const desc = (manualDesc || itemDescricao).trim();
    if (!desc) {
      toast.error('Informe a descrição do item para estimar com Carlos IA.');
      return;
    }

    const vehDesc = currentCarro 
      ? `${currentCarro.marca || ''} ${currentCarro.modelo || ''} ${currentCarro.ano || ''}`.trim() 
      : (veiculoModelo.trim() || 'Veículo Padrão');

    setIsEstimatingWithCarlos(true);
    try {
      if (itemTipo === 'mao_de_obra') {
        const hourlyRate = data.oficinaConfig?.valorHoraMecanica || 140;
        const res = await estimateServiceLaborWithCarlos(desc, vehDesc, hourlyRate);
        setCarlosEstimateResult(res);
        setItemPreco(res.suggestedPrice);
        const suggestedPrice = Number(res?.suggestedPrice || 0);
        toast.success(`🤖 Carlos IA: Mão de obra estimada em R$ ${suggestedPrice.toFixed(2)} (${res.tempoEstimadoHoras || 0}h de serviço)`, {
          icon: '✨'
        });
      } else {
        const margin = data.oficinaConfig?.percentualGanhoPeca || 35;
        const res = await estimateMarketPriceWithCarlos(desc, vehDesc, margin);
        setCarlosEstimateResult(res);
        setItemPreco(res.suggestedSalePrice);
        setItemCusto(res.avgCost);
        const salePrice = Number(res?.suggestedSalePrice || 0);
        const costPrice = Number(res?.avgCost || 0);
        toast.success(`🤖 Carlos IA: Peça estimada em R$ ${salePrice.toFixed(2)} (Custo Médio: R$ ${costPrice.toFixed(2)})`, {
          icon: '✨'
        });
      }
    } catch {
      toast.error('Não foi possível calcular a estimativa com Carlos IA.');
    } finally {
      setIsEstimatingWithCarlos(false);
    }
  };

  // Selecionar sugestão do catálogo
  const handleSelectSuggestion = (sug: { id: string; nome: string; precoVenda?: number; precoBase?: number; precoCusto?: number; valor?: number }) => {
    setItemDescricao(sug.nome);
    let preco = sug.precoVenda || sug.precoBase || ('valor' in sug ? (sug.valor as number) : 0) || 0;
    const custo = ('precoCusto' in sug ? (sug.precoCusto as number) : 0) || 0;
    
    // Se preço for 0, buscar histórico ou acionar Carlos IA
    if (preco === 0) {
      const hist = findHistoricalPrice(data, {
        itemName: sug.nome,
        tipo: itemTipo,
        carro: currentCarro,
        cliente: currentCliente
      });
      if (hist.hasHistoricalData && hist.lastSalePrice > 0) {
        preco = hist.lastSalePrice;
        toast.info(`Preço obtido do histórico: R$ ${Number(preco || 0).toFixed(2)}`);
      } else {
        // Estimar automaticamente com Carlos IA
        handleEstimarComCarlosIA(sug.nome);
        return;
      }
    }

    setItemPreco(preco);
    setItemCusto(custo);
  };

  // Adicionar Item (com detecção inteligente de Kit de Peças)
  const handleAddItem = () => {
    if (!itemDescricao.trim()) {
      toast.error('Informe a descrição do serviço ou peça.');
      return;
    }

    // Se for serviço de mão de obra e tiver kit de peças vinculado/sugerido
    if (itemTipo === 'mao_de_obra') {
      const servCad = (data.servicos || []).find(s => s.nome.toLowerCase() === itemDescricao.trim().toLowerCase());
      const kit = getKitPecasParaServico(itemDescricao.trim(), servCad, data, currentCarro);
      
      if (kit.length > 0) {
        let finalPreco = itemPreco;
        if (finalPreco <= 0) {
          if (historicoPreco?.hasHistoricalData) {
            finalPreco = historicoPreco.lastSalePrice;
          } else if (servCad?.precoBase) {
            finalPreco = servCad.precoBase;
          } else {
            finalPreco = 120;
          }
        }
        setServicoParaKit({
          nome: itemDescricao.trim(),
          preco: finalPreco,
          quantidade: itemQtd > 0 ? itemQtd : 1,
        });
        setShowServicoKitModal(true);
        return;
      }
    }

    if (itemPreco <= 0) {
      toast.error('Informe um valor unitário maior que zero ou use a estimativa do Carlos IA.');
      return;
    }

    const newItem: CotacaoAvulsaItem = {
      id: crypto.randomUUID(),
      descricao: itemDescricao.trim(),
      tipo: itemTipo,
      quantidade: itemQtd > 0 ? itemQtd : 1,
      valorUnitario: itemPreco,
      valorCusto: itemCusto > 0 ? itemCusto : undefined,
      qualidade: itemTipo === 'peca' ? itemQualidade : undefined,
      desconto: itemDesconto > 0 ? itemDesconto : undefined,
      tipoDesconto: itemTipoDesconto,
    };

    setItens(prev => [...prev, newItem]);
    
    // Limpar campos de inclusão
    setItemDescricao('');
    setItemQtd(1);
    setItemPreco(0);
    setItemCusto(0);
    setItemDesconto(0);
    setCarlosEstimateResult(null);
    toast.success(`${itemTipo === 'peca' ? 'Peça' : 'Serviço'} adicionado com sucesso!`);
  };

  // Confirmação do Kit de Peças Modal
  const handleConfirmKitModal = (payload: {
    servico: { nome: string; preco: number; quantidade: number; mecanicoId?: string };
    pecas: Array<{ nome: string; quantidade: number; precoUnitario: number; precoCusto?: number }>;
  }) => {
    const novosItens: CotacaoAvulsaItem[] = [];

    // Mão de Obra do Serviço
    novosItens.push({
      id: crypto.randomUUID(),
      descricao: payload.servico.nome,
      tipo: 'mao_de_obra',
      quantidade: payload.servico.quantidade,
      valorUnitario: payload.servico.preco,
    });

    // Peças vinculadas ao kit
    payload.pecas.forEach(p => {
      novosItens.push({
        id: crypto.randomUUID(),
        descricao: p.nome,
        tipo: 'peca',
        quantidade: p.quantidade,
        valorUnitario: p.precoUnitario,
        valorCusto: p.precoCusto,
        qualidade: 'primeira_linha'
      });
    });

    setItens(prev => [...prev, ...novosItens]);

    // Limpar formulário
    setItemDescricao('');
    setItemQtd(1);
    setItemPreco(0);
    setItemCusto(0);
    setItemDesconto(0);
    setCarlosEstimateResult(null);
    setServicoParaKit(null);
    setShowServicoKitModal(false);

    toast.success(`⚡ Serviço e ${payload.pecas.length} peças do kit adicionados com sucesso!`);
  };

  const handleRemoveItem = (id: string) => {
    setItens(prev => prev.filter(i => i.id !== id));
  };

  // Cálculos em tempo real
  const currentPreviewData: Partial<CotacaoAvulsa> = {
    itens,
    descontoAdicionalGeral,
    tipoDescontoAdicionalGeral
  };
  const totals = useMemo(() => calculateCATotals(currentPreviewData), [itens, descontoAdicionalGeral, tipoDescontoAdicionalGeral]);

  // Salvar a Cotação Avulsa
  const handleSave = (openProposal: boolean = false) => {
    if (!clienteNome.trim()) {
      toast.error('Informe o nome do cliente.');
      return;
    }
    if (!veiculoModelo.trim()) {
      toast.error('Informe o modelo do veículo.');
      return;
    }
    if (itens.length === 0) {
      toast.error('Adicione pelo menos 1 serviço ou peça na cotação.');
      return;
    }

    const nowIso = new Date().toISOString();
    let caSaved: CotacaoAvulsa;

    if (initialData) {
      // Atualização
      caSaved = {
        ...initialData,
        isClienteExistente,
        clienteId: isClienteExistente ? selectedClienteId : undefined,
        carroId: isClienteExistente ? selectedCarroId : undefined,
        clienteNome: clienteNome.trim(),
        clienteTelefone: clienteTelefone.trim(),
        clienteEmail: clienteEmail.trim() || undefined,
        veiculoModelo: veiculoModelo.trim(),
        veiculoPlaca: veiculoPlaca.trim().toUpperCase(),
        veiculoMarca: veiculoMarca.trim() || undefined,
        veiculoAno: veiculoAno,
        veiculoKm: veiculoKm,
        validadeDias: validadeDias || 15,
        dataValidade,
        itens,
        formaPagamento: formaPagamento.trim(),
        previsaoEntrega: previsaoEntrega.trim(),
        observacoes: observacoes.trim(),
        descontoAdicionalGeral: descontoAdicionalGeral || 0,
        tipoDescontoAdicionalGeral,
        vendedorResponsavel: vendedorResponsavel.trim() || undefined,
        ultimaInteracao: nowIso,
        historicoInteracoes: [
          ...(initialData.historicoInteracoes || []),
          {
            id: crypto.randomUUID(),
            data: nowIso,
            usuario: vendedorResponsavel || 'Atendente',
            tipo: 'negociacao',
            descricao: 'Orçamento rápido / Cotação avulsa atualizada.'
          }
        ]
      };

      setData(prev => ({
        ...prev,
        cotacoesAvulsas: (prev.cotacoesAvulsas || []).map(c => c.id === initialData.id ? caSaved : c)
      }));

      toast.success(`Cotação ${caSaved.codigo} atualizada com sucesso!`);
    } else {
      // Nova Cotação Avulsa (CA#202600001)
      const { numero, codigo } = generateNextCANumber(data.cotacoesAvulsas || []);
      
      caSaved = {
        id: `CA-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        codigo,
        numero,
        ano: new Date().getFullYear(),
        dataCriacao: nowIso,
        validadeDias: validadeDias || 15,
        dataValidade,
        isClienteExistente,
        clienteId: isClienteExistente ? selectedClienteId : undefined,
        carroId: isClienteExistente ? selectedCarroId : undefined,
        clienteNome: clienteNome.trim(),
        clienteTelefone: clienteTelefone.trim(),
        clienteEmail: clienteEmail.trim() || undefined,
        veiculoModelo: veiculoModelo.trim(),
        veiculoPlaca: veiculoPlaca.trim().toUpperCase(),
        veiculoMarca: veiculoMarca.trim() || undefined,
        veiculoAno: veiculoAno,
        veiculoKm: veiculoKm,
        itens,
        formaPagamento: formaPagamento.trim(),
        previsaoEntrega: previsaoEntrega.trim(),
        observacoes: observacoes.trim(),
        descontoAdicionalGeral: descontoAdicionalGeral || 0,
        tipoDescontoAdicionalGeral,
        status: 'novo',
        vendedorResponsavel: vendedorResponsavel.trim() || undefined,
        ultimaInteracao: nowIso,
        historicoInteracoes: [
          {
            id: crypto.randomUUID(),
            data: nowIso,
            usuario: vendedorResponsavel || 'Atendente',
            tipo: 'criacao',
            descricao: `Orçamento rápido criado (${codigo}) com validade de ${validadeDias} dias.`
          }
        ]
      };

      setData(prev => ({
        ...prev,
        cotacoesAvulsas: [caSaved, ...(prev.cotacoesAvulsas || [])],
        contadorCotacaoAvulsa: Math.max(prev.contadorCotacaoAvulsa || 0, numero)
      }));

      toast.success(`🎉 ${caSaved.codigo} gerada com sucesso! Cadastrada no radar comercial.`);
    }

    if (onSaved) {
      onSaved(caSaved, openProposal);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
        <div className="bg-card border border-border w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
          
          {/* Header do Modal */}
          <div className="p-5 sm:p-6 border-b border-border bg-card/60 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-black">
                <Zap className="w-5 h-5 fill-amber-500 text-amber-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-black text-foreground">
                    {initialData ? `Editar ${initialData.codigo}` : 'Nova Cotação Avulsa (Orçamento Rápido)'}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-xs border border-amber-500/20">
                    Lead Comercial Quente
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Elabore uma estimativa ágil com IA Carlos, histórico de preços e kits automáticos de peças.
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Corpo com Scroll */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">

            {/* 1. SELEÇÃO DO CLIENTE & VEÍCULO */}
            <div className="p-4 sm:p-5 rounded-2xl bg-secondary/30 border border-border space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-foreground uppercase tracking-wider">
                  <User className="w-4 h-4 text-primary" />
                  <span>1. Identificação do Cliente & Veículo</span>
                </div>

                {/* Toggle Cliente Novo vs Cadastrado */}
                <div className="flex items-center bg-secondary p-1 rounded-xl border border-border">
                  <button
                    type="button"
                    onClick={() => setIsClienteExistente(false)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                      !isClienteExistente 
                        ? 'bg-card text-foreground shadow-xs' 
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    ⚡ Orçamento Rápido (Novo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsClienteExistente(true)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                      isClienteExistente 
                        ? 'bg-card text-foreground shadow-xs' 
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    👤 Cliente Já Cadastrado
                  </button>
                </div>
              </div>

              {/* SE FOR CLIENTE JÁ CADASTRADO */}
              {isClienteExistente ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1">Buscar Cliente Cadastrado:</label>
                    <input
                      type="text"
                      value={clienteSearch}
                      onChange={e => setClienteSearch(e.target.value)}
                      placeholder="Digite o nome, telefone ou CPF/CNPJ..."
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-card border border-border text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                    />
                    {clienteSearch.trim() && (
                      <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-border bg-card p-1 space-y-1">
                        {clientesFiltrados.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              handleSelectCliente(c);
                              setClienteSearch('');
                            }}
                            className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-secondary flex items-center justify-between"
                          >
                            <span className="font-bold text-foreground">{c.nome}</span>
                            <span className="text-muted-foreground">{c.telefone || 'Sem tel'}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {selectedClienteId && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div className="p-3 rounded-xl bg-card border border-border text-xs">
                        <p className="font-bold text-foreground">{clienteNome}</p>
                        <p className="text-muted-foreground">WhatsApp: {clienteTelefone || 'Não informado'}</p>
                      </div>

                      {carrosDoCliente.length > 0 ? (
                        <div>
                          <label className="text-xs font-bold text-muted-foreground block mb-1">Veículo do Cliente:</label>
                          <select
                            value={selectedCarroId}
                            onChange={e => {
                              const carro = carrosDoCliente.find(c => c.id === e.target.value);
                              if (carro) handleSelectCarro(carro);
                            }}
                            className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground font-bold"
                          >
                            {carrosDoCliente.map(carro => (
                              <option key={carro.id} value={carro.id}>
                                {carro.modelo} - Placa: {carro.placa} ({carro.ano || 'N/I'})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={veiculoModelo}
                            onChange={e => setVeiculoModelo(e.target.value)}
                            placeholder="Modelo do carro *"
                            className="px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                          />
                          <input
                            type="text"
                            value={veiculoPlaca}
                            onChange={e => setVeiculoPlaca(e.target.value.toUpperCase())}
                            placeholder="Placa"
                            className="px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground uppercase font-mono"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* SE FOR ORÇAMENTO RÁPIDO (NOVO CLIENTE - APENAS 4 CAMPOS ESSENCIAIS) */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1">Nome do Cliente *</label>
                    <input
                      type="text"
                      value={clienteNome}
                      onChange={e => setClienteNome(e.target.value)}
                      placeholder="Ex: João da Silva"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1">WhatsApp / Celular</label>
                    <input
                      type="text"
                      value={clienteTelefone}
                      onChange={e => setClienteTelefone(e.target.value)}
                      placeholder="(24) 99999-9999"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1">Modelo do Carro *</label>
                    <input
                      type="text"
                      value={veiculoModelo}
                      onChange={e => setVeiculoModelo(e.target.value)}
                      placeholder="Ex: Civic 2.0 2018"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground block mb-1">Placa (Opcional)</label>
                    <input
                      type="text"
                      value={veiculoPlaca}
                      onChange={e => setVeiculoPlaca(e.target.value.toUpperCase())}
                      placeholder="ABC-1234"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground uppercase font-mono focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. VIGÊNCIA DA PROPOSTA (DIAS CONFIGURÁVEIS) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/5 border border-amber-500/20 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  <Clock className="w-4 h-4" />
                  <span>2. Prazo de Vigência da Proposta (Validade dos Preços)</span>
                </div>
                <span className="text-xs font-bold text-foreground">
                  Válida até: <strong className="text-amber-600 dark:text-amber-400">{format(parseISO(dataValidade), 'dd/MM/yyyy')}</strong>
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground">Dias de Validade:</span>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={validadeDias}
                    onChange={e => setValidadeDias(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-20 px-3 py-1.5 text-xs font-black text-center rounded-xl bg-card border border-border text-foreground focus:ring-2 focus:ring-amber-500/30"
                  />
                  <span className="text-xs text-muted-foreground">dias</span>
                </div>

                {/* Botões Rápidos de Vigência */}
                <div className="flex items-center gap-1.5">
                  {[7, 15, 30, 45, 60].map(dias => (
                    <button
                      key={dias}
                      type="button"
                      onClick={() => setValidadeDias(dias)}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                        validadeDias === dias
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-secondary hover:bg-secondary/80 text-muted-foreground'
                      }`}
                    >
                      {dias} dias
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. SERVIÇOS E PEÇAS ESTIMADOS (COM CARLOS IA & KITS AUTOMÁTICOS) */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-black text-foreground uppercase tracking-wider">
                  <Wrench className="w-4 h-4 text-primary" />
                  <span>3. Serviços e Peças ({itens.length})</span>
                </div>
              </div>

              {/* Formulário de Adição Rápida de Item */}
              <div className="p-4 rounded-2xl bg-secondary/40 border border-border space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setItemTipo('mao_de_obra');
                        setCarlosEstimateResult(null);
                      }}
                      className={`px-3 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${
                        itemTipo === 'mao_de_obra'
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Mão de Obra / Serviço
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setItemTipo('peca');
                        setCarlosEstimateResult(null);
                      }}
                      className={`px-3 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${
                        itemTipo === 'peca'
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5" />
                      Peça / Produto
                    </button>
                  </div>

                  {/* Botão de Estimativa Inteligente Carlos IA */}
                  <button
                    type="button"
                    onClick={() => handleEstimarComCarlosIA()}
                    disabled={isEstimatingWithCarlos || !itemDescricao.trim()}
                    className="px-3 py-1 text-xs font-bold rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 flex items-center gap-1.5 transition-all disabled:opacity-50"
                  >
                    {isEstimatingWithCarlos ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 fill-purple-400" />
                    )}
                    <span>{itemTipo === 'mao_de_obra' ? 'Carlos IA: Estimar Serviço' : 'Carlos IA: Pesquisar Preço'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-6 relative">
                    <input
                      type="text"
                      value={itemDescricao}
                      onChange={e => setItemDescricao(e.target.value)}
                      placeholder={itemTipo === 'peca' ? 'Descrição da peça (ex: Pastilha de Freio Dianteira)' : 'Descrição do serviço (ex: Troca de Óleo e Filtros)'}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground focus:ring-2 focus:ring-primary/20"
                    />

                    {/* Sugestões Rápidas do Catálogo */}
                    {itemDescricao.length >= 2 && produtosSugestoes.length > 0 && (
                      <div className="mt-1.5 max-h-28 overflow-y-auto rounded-xl border border-border bg-card p-1 space-y-1 shadow-lg z-20">
                        {produtosSugestoes.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => handleSelectSuggestion(sug as { id: string; nome: string; precoVenda?: number; precoBase?: number; precoCusto?: number; valor?: number })}
                            className="w-full text-left px-2.5 py-1.5 text-xs rounded-lg hover:bg-secondary flex items-center justify-between"
                          >
                            <span className="font-medium text-foreground truncate">{sug.nome}</span>
                            <span className="font-bold text-primary shrink-0 ml-2">
                              R$ {Number(sug.precoVenda || ('precoBase' in sug ? (sug.precoBase as number) : 0) || ('valor' in sug ? (sug.valor as number) : 0) || 0).toFixed(2)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      min="1"
                      value={itemQtd}
                      onChange={e => setItemQtd(Math.max(1, parseFloat(e.target.value) || 1))}
                      placeholder="Qtd"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground text-center"
                      title="Quantidade"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={itemPreco || ''}
                      onChange={e => setItemPreco(parseFloat(e.target.value) || 0)}
                      placeholder="R$ Preço"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground font-bold text-right"
                      title="Valor Unitário de Venda"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="w-full py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 shadow-xs transition-transform active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      {detectedKitPecas.length > 0 && itemTipo === 'mao_de_obra' ? 'Com Kit' : 'Adicionar'}
                    </button>
                  </div>
                </div>

                {/* DETECÇÃO DE KIT INTELIGENTE DE PEÇAS */}
                {itemTipo === 'mao_de_obra' && detectedKitPecas.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
                      <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>✨ Kit Sugerido: <strong>{detectedKitPecas.length} peça(s)</strong> vinculadas a este serviço ({detectedKitPecas.map(p => p.nome).slice(0, 2).join(', ')}{detectedKitPecas.length > 2 ? '...' : ''})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        let finalPreco = itemPreco;
                        if (finalPreco <= 0) {
                          if (historicoPreco?.hasHistoricalData) {
                            finalPreco = historicoPreco.lastSalePrice;
                          } else {
                            finalPreco = 120;
                          }
                        }
                        setServicoParaKit({
                          nome: itemDescricao.trim(),
                          preco: finalPreco,
                          quantidade: itemQtd > 0 ? itemQtd : 1
                        });
                        setShowServicoKitModal(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs"
                    >
                      <span>Montar Kit de Peças</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* RESULTADO DA ESTIMATIVA CARLOS IA */}
                {carlosEstimateResult && (
                  <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/20 space-y-1.5 text-xs text-purple-900 dark:text-purple-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-black text-purple-700 dark:text-purple-400">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Estimativa de Mercado Carlos IA ({carlosEstimateResult.vehicle})</span>
                      </div>
                      {'tempoEstimadoHoras' in carlosEstimateResult && (
                        <span className="font-bold bg-purple-500/10 px-2 py-0.5 rounded-md text-[11px]">
                          ⏱️ Tempo: {carlosEstimateResult.tempoEstimadoHoras}h
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between flex-wrap gap-2 text-muted-foreground">
                      <span>
                        Faixa de Mercado: <strong>R$ {carlosEstimateResult.minPrice || ('minCost' in carlosEstimateResult ? (carlosEstimateResult.minCost as number) : 0)}</strong> a <strong>R$ {carlosEstimateResult.maxPrice || ('maxCost' in carlosEstimateResult ? (carlosEstimateResult.maxCost as number) : 0)}</strong>
                      </span>
                      <span className="text-foreground font-black">
                        Valor Sugerido: <strong className="text-purple-600 dark:text-purple-400">R$ {Number(('suggestedPrice' in carlosEstimateResult ? carlosEstimateResult.suggestedPrice : (carlosEstimateResult as MarketEstimateResult).suggestedSalePrice) || 0).toFixed(2)}</strong>
                      </span>
                    </div>
                    {carlosEstimateResult.notes && (
                      <p className="text-[11px] text-muted-foreground italic">
                        💡 {carlosEstimateResult.notes}
                      </p>
                    )}
                  </div>
                )}

                {/* INDICADOR DE HISTÓRICO DE PREÇOS */}
                {historicoPreco && historicoPreco.hasHistoricalData && (
                  <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
                      <History className="w-3.5 h-3.5" />
                      <span>
                        {historicoPreco.matchLabel}: <strong>R$ {Number(historicoPreco.lastSalePrice || 0).toFixed(2)}</strong>
                        {historicoPreco.lastOSNumero ? ` (OS #${historicoPreco.lastOSNumero})` : ''}
                        {historicoPreco.lastDateFormatted ? ` em ${historicoPreco.lastDateFormatted}` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setItemPreco(historicoPreco.lastSalePrice);
                        if (historicoPreco.lastCostPrice) {
                          setItemCusto(historicoPreco.lastCostPrice);
                        }
                        toast.success(`Preço histórico de R$ ${Number(historicoPreco.lastSalePrice || 0).toFixed(2)} aplicado!`);
                      }}
                      className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold"
                    >
                      Aplicar R$ {Number(historicoPreco.lastSalePrice || 0).toFixed(2)}
                    </button>
                  </div>
                )}

                {/* Qualidade e Desconto Opcionais */}
                {itemTipo === 'peca' && (
                  <div className="flex items-center gap-3 pt-1 text-xs">
                    <span className="text-muted-foreground font-medium">Qualidade:</span>
                    <div className="flex items-center gap-1">
                      {[
                        { id: 'primeira_linha', label: '1ª Linha' },
                        { id: 'original', label: 'Original' },
                        { id: 'paralela', label: 'Paralela' },
                      ].map(q => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setItemQualidade(q.id)}
                          className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                            itemQualidade === q.id ? 'bg-card border border-border text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Lista de Itens Inseridos */}
              {itens.length > 0 ? (
                <div className="rounded-2xl border border-border overflow-hidden bg-card">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/60 text-muted-foreground uppercase font-black text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Tipo / Item</th>
                        <th className="py-2.5 px-3 text-center w-16">Qtd</th>
                        <th className="py-2.5 px-3 text-right w-24">Vlr. Unit.</th>
                        <th className="py-2.5 px-3 text-right w-28">Subtotal</th>
                        <th className="py-2.5 px-3 text-center w-12">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {itens.map((item) => {
                        const subtotal = getCAItemSubtotal(item);
                        return (
                          <tr key={item.id} className="hover:bg-secondary/20 transition-colors">
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  item.tipo === 'peca' ? 'bg-blue-500/10 text-blue-600' : 'bg-emerald-500/10 text-emerald-600'
                                }`}>
                                  {item.tipo === 'peca' ? 'Peça' : 'Serviço'}
                                </span>
                                <span className="font-medium text-foreground">{item.descricao}</span>
                                {item.qualidade && (
                                  <span className="text-[10px] text-muted-foreground border border-border px-1 rounded">
                                    {item.qualidade === 'primeira_linha' ? '1ª Linha' : item.qualidade}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center text-muted-foreground">{item.quantidade}</td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">R$ {Number(item.valorUnitario || 0).toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-right font-black text-foreground">R$ {Number(subtotal || 0).toFixed(2)}</td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                className="p-1 hover:bg-rose-500/10 text-rose-500 rounded-lg transition-colors"
                                title="Remover item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center rounded-2xl border border-dashed border-border bg-secondary/10 text-muted-foreground text-xs">
                  Nenhum serviço ou peça adicionado ainda. Insira os itens acima.
                </div>
              )}
            </div>

            {/* 4. CONDIÇÕES COMERCIAIS & TOTAIS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-secondary/30 border border-border space-y-3 text-xs">
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">
                  4. Condições Comerciais & Observações
                </span>
                <div>
                  <label className="text-muted-foreground font-bold block mb-1">Forma de Pagamento:</label>
                  <input
                    type="text"
                    value={formaPagamento}
                    onChange={e => setFormaPagamento(e.target.value)}
                    placeholder="Ex: Pix com 5% de desconto ou até 6x no cartão"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                  />
                </div>
                <div>
                  <label className="text-muted-foreground font-bold block mb-1">Previsão de Execução / Entrega:</label>
                  <input
                    type="text"
                    value={previsaoEntrega}
                    onChange={e => setPrevisaoEntrega(e.target.value)}
                    placeholder="Ex: 1 dia útil após autorização"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                  />
                </div>
                <div>
                  <label className="text-muted-foreground font-bold block mb-1">Observações Internas / Cliente:</label>
                  <textarea
                    value={observacoes}
                    onChange={e => setObservacoes(e.target.value)}
                    rows={2}
                    placeholder="Observações ou detalhes da negociação..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground resize-none"
                  />
                </div>
              </div>

              {/* Resumo dos Valores */}
              <div className="p-5 rounded-2xl bg-secondary/50 border border-border space-y-2.5 text-xs flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">
                    Resumo Financeiro da Estimativa
                  </span>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal Serviços:</span>
                    <span>R$ {Number(totals?.subtotalServicosBruto || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal Peças:</span>
                    <span>R$ {Number(totals?.subtotalPecasBruto || 0).toFixed(2)}</span>
                  </div>

                  {/* Desconto Adicional Geral */}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                    <span className="text-muted-foreground font-medium">Desconto Especial:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={descontoAdicionalGeral || ''}
                        onChange={e => setDescontoAdicionalGeral(Math.max(0, parseFloat(e.target.value) || 0))}
                        placeholder="0"
                        className="w-20 px-2 py-1 text-xs rounded-lg bg-card border border-border text-right font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => setTipoDescontoAdicionalGeral(prev => prev === 'valor' ? 'porcentagem' : 'valor')}
                        className="px-2 py-1 text-xs font-bold rounded-lg bg-secondary text-foreground border border-border"
                      >
                        {tipoDescontoAdicionalGeral === 'valor' ? 'R$' : '%'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex items-center justify-between">
                  <div>
                    <span className="text-muted-foreground block text-[10px] uppercase font-bold">Total Geral Estimado</span>
                    <span className="text-xl font-black text-primary">R$ {Number(totals?.totalGeralFinal || 0).toFixed(2)}</span>
                  </div>
                  <div className="text-right text-[11px] text-muted-foreground">
                    <span className="block font-medium">Validade: {validadeDias} dias</span>
                    <span className="block text-emerald-600 font-bold">Lead Comercial</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Footer com Ações */}
          <div className="p-4 sm:p-5 border-t border-border bg-card/80 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary text-xs font-bold transition-colors"
            >
              Cancelar
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold transition-all shadow-xs"
              >
                Salvar Cotação
              </button>
              
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black transition-all shadow-md flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span>Salvar & Gerar Proposta</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* MODAL DE KIT INTELIGENTE DE PEÇAS */}
      {showServicoKitModal && servicoParaKit && (
        <ServicoKitModal
          servicoNome={servicoParaKit.nome}
          servicoPreco={servicoParaKit.preco}
          servicoQtd={servicoParaKit.quantidade}
          carro={currentCarro}
          onConfirm={handleConfirmKitModal}
          onClose={() => {
            setShowServicoKitModal(false);
            setServicoParaKit(null);
          }}
        />
      )}
    </>
  );
}
