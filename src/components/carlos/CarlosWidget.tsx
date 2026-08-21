import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  Bot, Mic, MicOff, Send, X, Check, Edit2, Sparkles, 
  Settings, Loader2, ArrowUpRight, ArrowDownLeft, Trash2, Volume2, VolumeX,
  Calendar, Wrench, Package, UserCheck, AlertCircle, Phone, Car as CarIcon, DollarSign
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { 
  chatWithCarlos, 
  type AIConfig, 
  type CarlosResponse,
  type CarlosUniversalDraft,
  type AgendamentoDraft,
  type OrdemServicoDraft,
  type CotacaoDraft,
  type FinanceiroDraft,
  type CadastroProdutoDraft,
  type CadastroClienteDraft,
  type RaceControlAvancoDraft
} from '@/services/carlosAssistant';
import type { 
  Despesa, 
  Venda, 
  FormaPagamento, 
  Compromisso, 
  OrdemServico, 
  Cliente, 
  Carro, 
  Produto,
  ItemOS
} from '@/types/mecanicaflow';
import { generateNextOSNumber } from '@/utils/osNumber';
import { toast } from 'sonner';

interface Message {
  id: string;
  sender: 'user' | 'carlos';
  text: string;
  timestamp: string;
  draft?: CarlosUniversalDraft;
}

export function CarlosWidget() {
  const { data, setData } = useApp();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [activeDraft, setActiveDraft] = useState<CarlosUniversalDraft | null>(null);

  // Posição flutuante arrastável
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number; hasMoved: boolean }>({
    startX: 0,
    startY: 0,
    posX: 0,
    posY: 0,
    hasMoved: false
  });

  useEffect(() => {
    setPosition({ x: 0, y: 0 });
  }, [location.pathname]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      posX: position.x,
      posY: position.y,
      hasMoved: false
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - dragRef.current.startX;
      const dy = moveEvent.clientY - dragRef.current.startY;

      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragRef.current.hasMoved = true;
        setIsDragging(true);
      }

      if (dragRef.current.hasMoved) {
        setPosition({
          x: dragRef.current.posX + dx,
          y: dragRef.current.posY + dy
        });
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      setTimeout(() => setIsDragging(false), 50);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const handleButtonClick = () => {
    if (!dragRef.current.hasMoved) {
      setIsOpen(prev => !prev);
    }
  };
  
  // Custom API key state from localStorage
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => {
    const saved = localStorage.getItem('carcontrol_carlos_config');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return {
      activeProvider: 'google',
      googleKey: '',
      openRouterKey: '',
      modelId: 'gemini-2.5-flash'
    };
  });

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'carlos',
      text: 'Olá! Sou o **Carlos**, seu assistente operacional e executivo do **CarControl**.\n\nVocê pode conversar comigo naturalmente para realizar ações no sistema! Experimente:\n\n📅 *"Carlos, agenda o Corsa do João para amanhã às 8:00h"*\n🚗 *"Abre uma O.S pro Onix do Pedro"*\n💸 *"Paguei 150 de peças no dinheiro hoje"*\n📦 *"Chegaram 10 pastilhas de freio a R$ 65 cada"*\n📊 *"Como está o radar gerencial da oficina?"*',
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const [editingDraft, setEditingDraft] = useState<{ msgId: string; draft: CarlosUniversalDraft } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    localStorage.setItem('carcontrol_carlos_config', JSON.stringify(aiConfig));
  }, [aiConfig]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Voz sintetizada (TTS)
  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*_#`[\]()]/g, '').replace(/https?:\/\/\S+/g, '');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'pt-BR';
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn("TTS não suportado:", e);
    }
  };

  // Reconhecimento de Voz do Navegador (Google Speech API)
  const startSpeechRecognition = () => {
    const windowWithSpeech = window as unknown as {
      SpeechRecognition?: new () => unknown;
      webkitSpeechRecognition?: new () => unknown;
    };
    const SpeechRecognitionClass = windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;

    if (!SpeechRecognitionClass) {
      toast.error('Reconhecimento de voz não suportado neste navegador. Utilize o Google Chrome.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new (SpeechRecognitionClass as new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onstart: () => void;
        onresult: (e: { results: Array<Array<{ transcript: string }>> }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      })();

      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        toast.info('Carlos ouvindo... Pode falar!');
      };

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(result => result[0]?.transcript || '')
          .join('');
        setInputMessage(transcript);
      };

      recognition.onerror = (event) => {
        console.error('Erro no microfone:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.error(e);
      setIsListening(false);
    }
  };

  const mapPaymentMethod = (methodStr?: string): FormaPagamento => {
    const lower = (methodStr || '').toLowerCase();
    if (lower.includes('pix')) return 'pix';
    if (lower.includes('debito') || lower.includes('débito')) return 'debito';
    if (lower.includes('credito') || lower.includes('crédito')) return 'credito';
    if (lower.includes('boleto')) return 'boleto';
    return 'dinheiro';
  };

  // --- EXECUTORES DE AÇÃO NO SISTEMA ---

  // 1. Executar Agendamento na Agenda
  const handleConfirmAgendamento = (msgId: string, draft: AgendamentoDraft) => {
    let clienteId = data.clientes?.find(c => c.nome.toLowerCase() === draft.clienteNome.toLowerCase())?.id;
    let carroId = data.carros?.find(c => draft.placa && c.placa.replace(/[-\s]/g, '').toUpperCase() === draft.placa.replace(/[-\s]/g, '').toUpperCase())?.id;
    const origem = draft.origem || 'WhatsApp';
    const tipo = draft.tipoCompromisso || 'Serviço';
    const isServicoOuDiagnostico = tipo === 'Serviço' || tipo === 'Diagnóstico' || tipo === 'Revisão';

    setData(prev => {
      let updatedClientes = prev.clientes || [];
      let updatedCarros = prev.carros || [];
      let updatedOS = prev.ordensServico || [];
      let updatedOportunidades = prev.oportunidades || [];
      let novoContadorOS = prev.contadorOS;

      // Se cliente não existe, cria
      if (!clienteId) {
        clienteId = 'cli_' + Date.now();
        const newClient: Cliente = {
          id: clienteId,
          nome: draft.clienteNome,
          telefone: draft.clienteTelefone || '',
          email: '',
          dataCriacao: new Date().toISOString()
        };
        updatedClientes = [newClient, ...updatedClientes];
      }

      // Se carro não existe e tem placa/modelo, cria
      if (!carroId && (draft.placa || draft.veiculoModelo)) {
        carroId = 'car_' + Date.now();
        const newCar: Carro = {
          id: carroId,
          clienteId: clienteId!,
          placa: draft.placa || '---',
          modelo: draft.veiculoModelo || 'Veículo',
          marca: 'Geral',
          ano: new Date().getFullYear(),
          cor: 'Não informada',
          km: 0
        };
        updatedCarros = [newCar, ...updatedCarros];
      }

      // Se for Serviço / Diagnóstico -> entra no fluxo da oficina, pátio e race circuit
      if (isServicoOuDiagnostico) {
        novoContadorOS = generateNextOSNumber(prev.ordensServico);
        const targetStage = tipo === 'Diagnóstico' ? 'wf_diagnostico' : 'wf_agendamento';
        const novaOS: OrdemServico = {
          id: crypto.randomUUID(),
          numero: novoContadorOS,
          checkInId: '',
          carroId: carroId || '',
          clienteId: clienteId || '',
          statusId: targetStage,
          itens: [],
          aprovadoPeloCliente: false,
          dataCriacao: new Date().toISOString(),
          dataAgendamento: draft.dataHora,
          dataPrevistaInicio: draft.dataHora,
          tempoDecorrido: 0,
          timerAtivo: false,
          origemLead: origem,
          observacoes: `Agendado via Carlos IA. Origem Lead: ${origem}. Serviço: ${draft.servico || 'Revisão'}`,
          historicoStatus: [{ statusId: targetStage, data: new Date().toISOString(), tipoTempo: 'parado' }]
        };
        updatedOS = [...updatedOS, novaOS];

        // Oportunidade no CRM com Origem
        const novaOpt = {
          id: `OPT-${Date.now()}`,
          cliente: draft.clienteNome,
          clienteId,
          carroId,
          titulo: `${draft.servico || 'Serviço'} - ${draft.veiculoModelo || 'Veículo'}`,
          valor: 0,
          vendedor: draft.responsavel || 'Carlos IA',
          status: 'crm_agendamento',
          origem,
          dataCriacao: draft.dataHora,
          timeline: [{
            id: crypto.randomUUID(),
            tipo: 'agendamento' as const,
            titulo: `Agendado via Carlos IA (Origem: ${origem})`,
            descricao: `Serviço agendado para ${draft.dataHoraFormatada || draft.dataHora}`,
            data: new Date().toISOString(),
            usuario: 'Carlos IA'
          }]
        };
        updatedOportunidades = [...updatedOportunidades, novaOpt];
      }

      const newCompromisso: Compromisso = {
        id: 'comp_' + Date.now(),
        titulo: `${draft.servico || tipo} - ${draft.veiculoModelo || draft.clienteNome}`,
        descricao: `Agendado via Carlos IA. Origem: ${origem}. Contato: ${draft.clienteTelefone || 'N/I'}. Placa: ${draft.placa || 'N/I'}`,
        dataHora: draft.dataHora,
        tipo,
        status: 'agendado',
        origem,
        ehTarefa: !isServicoOuDiagnostico,
        clienteId,
        carroId,
        responsavel: draft.responsavel || 'Carlos IA'
      };

      return {
        ...prev,
        clientes: updatedClientes,
        carros: updatedCarros,
        ordensServico: updatedOS,
        oportunidades: updatedOportunidades,
        contadorOS: novoContadorOS,
        compromissos: [newCompromisso, ...(prev.compromissos || [])]
      };
    });

    if (isServicoOuDiagnostico) {
      toast.success(`Agendamento gravado! Enviado para Agenda, CRM (${origem}), Pátio e Estacionamento do Race Circuit.`);
    } else {
      toast.success(`${tipo} agendado e adicionado à Central de Tarefas/Lembretes!`);
    }
    
    setMessages(prev => prev.map(m => m.id === msgId ? {
      ...m,
      draft: undefined,
      text: `✅ **Agendamento Confirmado com Sucesso!**\n📅 **Data:** ${draft.dataHoraFormatada || draft.dataHora}\n👤 **Cliente:** ${draft.clienteNome} (${draft.clienteTelefone || 'Sem tel'})\n🚗 **Veículo:** ${draft.veiculoModelo || 'Veículo'} — Placa: **${draft.placa || 'Sem placa'}**\n🎯 **Origem do Lead:** ${origem}\n🔧 **Tipo:** ${tipo} (${draft.servico || 'Serviço'})\n\n${isServicoOuDiagnostico ? '🏁 *Posicionado no Estacionamento do Race Circuit e Pátio Operacional.*' : '📋 *Adicionado aos Lembretes e Central de Tarefas.*'}`
    } : m));

    setActiveDraft(null);
    setEditingDraft(null);
  };

  // 2. Executar Abertura de Ordem de Serviço
  const handleConfirmOS = (msgId: string, draft: OrdemServicoDraft) => {
    let clienteId = data.clientes?.find(c => c.nome.toLowerCase() === draft.clienteNome.toLowerCase())?.id;
    let carroId = data.carros?.find(c => draft.placa && c.placa.replace(/[-\s]/g, '').toUpperCase() === draft.placa.replace(/[-\s]/g, '').toUpperCase())?.id;

    setData(prev => {
      let updatedClientes = prev.clientes || [];
      let updatedCarros = prev.carros || [];

      if (!clienteId) {
        clienteId = 'cli_' + Date.now();
        const newClient: Cliente = {
          id: clienteId,
          nome: draft.clienteNome,
          telefone: draft.clienteTelefone || '',
          email: '',
          dataCriacao: new Date().toISOString()
        };
        updatedClientes = [newClient, ...updatedClientes];
      }

      if (!carroId) {
        carroId = 'car_' + Date.now();
        const newCar: Carro = {
          id: carroId,
          clienteId: clienteId!,
          placa: draft.placa || 'SEM-PLACA',
          modelo: draft.veiculoModelo || 'Veículo',
          marca: 'Geral',
          ano: new Date().getFullYear(),
          cor: 'Prata',
          km: draft.km || 0
        };
        updatedCarros = [newCar, ...updatedCarros];
      }

      const nextNum = generateNextOSNumber(prev.ordensServico);

      const newOS: OrdemServico = {
        id: 'os_' + Date.now(),
        numero: nextNum,
        clienteId: clienteId!,
        carroId: carroId!,
        km: draft.km || 0,
        statusId: 'st1', // Orçamento / Check-in
        prioridade: draft.prioridade || 'normal',
        relatoCliente: draft.defeitoRelatado || 'Check-in e Diagnóstico Geral',
        dataAbertura: new Date().toISOString(),
        itens: [
          {
            id: crypto.randomUUID(),
            descricao: draft.defeitoRelatado || 'Mão de Obra de Diagnóstico',
            tipo: 'mao_de_obra',
            quantidade: 1,
            valorUnitario: 120
          }
        ],
        checklist: [],
        historico: [
          {
            statusId: 'st1',
            data: new Date().toISOString(),
            tipoTempo: 'andamento',
            relato: 'Ordem de Serviço aberta via Carlos IA'
          }
        ]
      };

      return {
        ...prev,
        clientes: updatedClientes,
        carros: updatedCarros,
        ordensServico: [newOS, ...(prev.ordensServico || [])]
      };
    });

    toast.success(`Ordem de Serviço #${(data.ordensServico?.length || 0) + 1001} criada com sucesso no Pátio!`);

    setMessages(prev => prev.map(m => m.id === msgId ? {
      ...m,
      draft: undefined,
      text: `✅ **Ordem de Serviço Criada com Sucesso!**\n🚗 ${draft.veiculoModelo} — Placa: **${draft.placa}**\n👤 ${draft.clienteNome}\n🔧 ${draft.defeitoRelatado}\nEncaminhado para a fila de diagnóstico no pátio!`
    } : m));

    setActiveDraft(null);
    setEditingDraft(null);
  };

  // 2.1 Executar Criação de Cotação / Orçamento Inteligente
  const handleConfirmCotacao = (msgId: string, draft: CotacaoDraft) => {
    let clienteId = data.clientes?.find(c => c.nome.toLowerCase() === draft.clienteNome.toLowerCase())?.id;
    let carroId = data.carros?.find(c => draft.placa && c.placa.replace(/[-\s]/g, '').toUpperCase() === draft.placa.replace(/[-\s]/g, '').toUpperCase())?.id;

    setData(prev => {
      let updatedClientes = prev.clientes || [];
      let updatedCarros = prev.carros || [];
      const updatedOS = prev.ordensServico || [];

      if (!clienteId) {
        clienteId = 'cli_' + Date.now();
        const newClient: Cliente = {
          id: clienteId,
          nome: draft.clienteNome,
          telefone: draft.clienteTelefone || '',
          email: '',
          dataCriacao: new Date().toISOString()
        };
        updatedClientes = [newClient, ...updatedClientes];
      }

      if (!carroId) {
        carroId = 'car_' + Date.now();
        const newCar: Carro = {
          id: carroId,
          clienteId: clienteId!,
          placa: draft.placa || 'SEM-PLACA',
          modelo: draft.veiculoModelo || 'Veículo',
          marca: 'Geral',
          ano: new Date().getFullYear(),
          cor: 'Prata',
          km: 0
        };
        updatedCarros = [newCar, ...updatedCarros];
      }

      // Converte serviços e peças do draft para ItemOS
      const itensOS: ItemOS[] = [];
      draft.servicos.forEach(s => {
        itensOS.push({
          id: crypto.randomUUID(),
          descricao: s.nome,
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: s.preco,
          desmarcado: false
        });
      });

      draft.pecas.forEach(p => {
        const stockProd = (prev.produtos || []).find(prod => prod.nome.toLowerCase().includes(p.nome.toLowerCase()));
        itensOS.push({
          id: crypto.randomUUID(),
          produtoId: stockProd?.id,
          descricao: p.nome,
          tipo: 'peca',
          quantidade: p.quantidade,
          valorCusto: p.precoCusto || (p.precoVenda * 0.7),
          margemLucro: 30,
          valorUnitario: p.precoVenda,
          qualidade: 'primeira_linha',
          desmarcado: !!p.temEstoque,
          statusPeca: p.temEstoque ? 'estoque' : 'a_comprar'
        });
      });

      const nextNum = generateNextOSNumber(prev.ordensServico);
      const novaOS: OrdemServico = {
        id: crypto.randomUUID(),
        numero: nextNum,
        clienteId: clienteId!,
        carroId: carroId!,
        statusId: 'wf_orcamento', // Etapa de Cotação & Orçamento
        itens: itensOS,
        dataCriacao: new Date().toISOString(),
        tempoDecorrido: 0,
        timerAtivo: false,
        observacoes: draft.observacoes || 'Cotação gerada via Carlos IA',
        historicoStatus: [{ statusId: 'wf_orcamento', data: new Date().toISOString(), tipoTempo: 'parado' }]
      };

      return {
        ...prev,
        clientes: updatedClientes,
        carros: updatedCarros,
        ordensServico: [novaOS, ...updatedOS],
        contadorOS: nextNum
      };
    });

    toast.success(`Cotação para ${draft.veiculoModelo} criada com sucesso e encaminhada para Cotação & Orçamento!`);

    setMessages(prev => prev.map(m => m.id === msgId ? {
      ...m,
      draft: undefined,
      text: `✅ **Cotação Criada com Sucesso!**\n🚗 **Veículo:** ${draft.veiculoModelo} (${draft.placa})\n👤 **Cliente:** ${draft.clienteNome}\n🔧 **Mão de Obra:** R$ ${draft.valorTotalServicos.toFixed(2)}\n📦 **Peças:** R$ ${draft.valorTotalPecas.toFixed(2)}\n💰 **TOTAL DA COTAÇÃO: R$ ${draft.valorTotalGeral.toFixed(2)}**\n\n*A cotação foi registrada na aba Cotação & Orçamento e está pronta para disparo ou envio de proposta.*`
    } : m));

    setActiveDraft(null);
    setEditingDraft(null);
  };

  // 3. Executar Entrada no Estoque
  const handleConfirmProduto = (msgId: string, draft: CadastroProdutoDraft) => {
    const newProd: Produto = {
      id: 'prod_' + Date.now(),
      nome: draft.nome,
      codigo: draft.codigo || 'COD-' + Math.floor(1000 + Math.random() * 9000),
      categoria: draft.categoria || 'Geral',
      estoque: draft.quantidade || 1,
      estoqueMinimo: 2,
      precoCusto: draft.precoCusto,
      precoVenda: draft.precoVenda || draft.precoCusto * 1.5,
      unidade: 'UN'
    };

    setData(prev => ({
      ...prev,
      produtos: [newProd, ...(prev.produtos || [])]
    }));

    toast.success(`Item "${draft.nome}" (${draft.quantidade} un) adicionado ao Estoque!`);

    setMessages(prev => prev.map(m => m.id === msgId ? {
      ...m,
      draft: undefined,
      text: `✅ **Item Cadastrado no Estoque!**\n📦 ${draft.nome} (${draft.quantidade} un)\n💰 Custo: R$ ${draft.precoCusto.toFixed(2)} | Venda: R$ ${(draft.precoVenda || draft.precoCusto * 1.5).toFixed(2)}`
    } : m));

    setActiveDraft(null);
    setEditingDraft(null);
  };

  // 4. Confirmação do Lançamento Financeiro no Sistema
  const handleConfirmFinanceiro = (msgId: string, draftToSave: FinanceiroDraft) => {
    const launchId = crypto.randomUUID();
    const isPago = draftToSave.status === 'confirmado';
    const formaPagto = mapPaymentMethod(draftToSave.paymentMethod);
    const plano = (data.planoContas || []).find(p => p.codigo === draftToSave.categoryId);
    const conta = (data.contasBancarias || []).find(c => c.id === draftToSave.toAccountId);

    setData(prev => {
      let updatedDespesas = prev.despesas || [];
      let updatedVendas = prev.vendas || [];
      let updatedMovimentacoes = prev.movimentacoesCaixa || [];
      let updatedContas = prev.contasBancarias || [];
      let updatedOS = prev.ordensServico || [];

      if (draftToSave.financialType === 'saida') {
        const novaDespesa: Despesa = {
          id: launchId,
          descricao: draftToSave.description || 'Despesa via Carlos AI',
          valor: Number(draftToSave.amount) || 0,
          categoria: draftToSave.categoryId || plano?.codigo || '3.1.01',
          dataVencimento: draftToSave.date || new Date().toISOString().split('T')[0],
          dataPagamento: isPago ? draftToSave.date : undefined,
          pago: isPago,
          formaPagamento: formaPagto,
          contaId: draftToSave.toAccountId,
          fornecedorId: draftToSave.contact
        };
        updatedDespesas = [novaDespesa, ...updatedDespesas];

        if (isPago) {
          updatedMovimentacoes = [
            {
              id: crypto.randomUUID(),
              tipo: 'saida',
              status: 'realizado',
              descricao: `Pagamento: ${draftToSave.description}`,
              valor: Number(draftToSave.amount),
              data: draftToSave.date || new Date().toISOString().split('T')[0],
              formaPagamento: formaPagto,
              banco: conta?.nome || 'Caixa',
              responsavel: draftToSave.person || 'Carlos AI',
              categoria: plano?.nome || 'Despesas Gerais',
              referencia: launchId,
              contaId: draftToSave.toAccountId
            },
            ...updatedMovimentacoes
          ];

          updatedContas = updatedContas.map(acc => {
            if (acc.id === draftToSave.toAccountId) {
              return { ...acc, saldo: (acc.saldo || 0) - Number(draftToSave.amount) };
            }
            return acc;
          });
        }
      } else if (draftToSave.financialType === 'entrada') {
        const novaVenda: Venda = {
          id: launchId,
          tipo: draftToSave.osMatch ? 'ordem_servico' : 'balcao',
          status: isPago ? 'paga' : 'pendente',
          ordemServicoId: draftToSave.osMatch?.osId,
          itens: [
            {
              id: crypto.randomUUID(),
              descricao: draftToSave.description || 'Serviço via Carlos AI',
              quantidade: 1,
              valorUnitario: Number(draftToSave.amount),
              tipo: 'servico'
            }
          ],
          valorTotal: Number(draftToSave.amount),
          desconto: 0,
          formaPagamento: formaPagto,
          dataVenda: draftToSave.date || new Date().toISOString().split('T')[0],
          valorRecebido: Number(draftToSave.amount)
        };
        updatedVendas = [novaVenda, ...updatedVendas];

        if (isPago) {
          updatedMovimentacoes = [
            {
              id: crypto.randomUUID(),
              tipo: 'entrada',
              status: 'realizado',
              descricao: `Recebimento: ${draftToSave.description}`,
              valor: Number(draftToSave.amount),
              data: draftToSave.date || new Date().toISOString().split('T')[0],
              formaPagamento: formaPagto,
              banco: conta?.nome || 'Caixa',
              responsavel: draftToSave.person || 'Carlos AI',
              categoria: plano?.nome || 'Receitas de Serviços',
              referencia: launchId,
              contaId: draftToSave.toAccountId
            },
            ...updatedMovimentacoes
          ];

          updatedContas = updatedContas.map(acc => {
            if (acc.id === draftToSave.toAccountId) {
              return { ...acc, saldo: (acc.saldo || 0) + Number(draftToSave.amount) };
            }
            return acc;
          });
        }
      }

      if (draftToSave.osMatch) {
        updatedOS = updatedOS.map(os => {
          if (os.id === draftToSave.osMatch?.osId) {
            return {
              ...os,
              statusId: 'wf_finalizado',
              dataFinalizacao: new Date().toISOString(),
              historico: [
                ...(os.historico || []),
                {
                  statusId: 'wf_finalizado',
                  data: new Date().toISOString(),
                  tipoTempo: 'concluido' as const,
                  relato: `OS baixada e quitada via Carlos AI (R$ ${draftToSave.amount.toFixed(2)})`
                }
              ]
            };
          }
          return os;
        });
      }

      return {
        ...prev,
        despesas: updatedDespesas,
        vendas: updatedVendas,
        movimentacoesCaixa: updatedMovimentacoes,
        contasBancarias: updatedContas,
        ordensServico: updatedOS
      };
    });

    toast.success(`Lançamento de R$ ${Number(draftToSave.amount).toFixed(2)} confirmado no Financeiro!`);

    setMessages(prev => prev.map(m => m.id === msgId ? { 
      ...m, 
      draft: undefined, 
      text: `✅ Lançamento de R$ ${Number(draftToSave.amount).toFixed(2)} registrado com sucesso no Caixa e Financeiro!` 
    } : m));

    setActiveDraft(null);
    setEditingDraft(null);
  };

  // 5. Confirmação de Avanço no Race Control / Pista
  const handleConfirmRaceControlAvanco = (msgId: string, draftToSave: RaceControlAvancoDraft) => {
    setData(prev => {
      const updatedOS = prev.ordensServico.map(os => {
        if (os.id === draftToSave.osId) {
          const isFinal = draftToSave.stageDestino === 'wf_finalizado' || draftToSave.stageDestino === 'st6';
          return {
            ...os,
            statusId: draftToSave.stageDestino,
            dataFinalizacao: isFinal ? new Date().toISOString() : os.dataFinalizacao,
            historico: [
              ...(os.historico || []),
              {
                statusId: draftToSave.stageDestino,
                data: new Date().toISOString(),
                tipoTempo: 'transicao' as const,
                relato: `Avançado via Carlos AI: ${draftToSave.stageOrigemNome} ➔ ${draftToSave.stageDestinoNome}. ${draftToSave.proximaAcaoSugerida}`
              }
            ]
          };
        }
        return os;
      });

      return {
        ...prev,
        ordensServico: updatedOS
      };
    });

    toast.success(`Veículo ${draftToSave.veiculoModelo} (${draftToSave.placa}) avançado para ${draftToSave.stageDestinoNome}!`, {
      description: draftToSave.proximaAcaoSugerida
    });

    setMessages(prev => prev.map(m => m.id === msgId ? { 
      ...m, 
      draft: undefined, 
      text: `✅ Veículo **${draftToSave.veiculoModelo}** (${draftToSave.placa}) avançado com sucesso para **${draftToSave.stageDestinoNome}** no Race Control!` 
    } : m));

    setActiveDraft(null);
  };

  // Envio de Mensagens para o Carlos
  const handleSendMessage = async (textToSend?: string) => {
    const promptText = (textToSend || inputMessage).trim();
    if (!promptText) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: promptText,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      const activeModel = data.oficinaConfig?.aiModels?.find(m => m.isActive);
      const effectiveGoogleKey = data.oficinaConfig?.geminiApiKey?.trim() || aiConfig.googleKey?.trim() || '';
      const effectiveOpenRouterKey = data.oficinaConfig?.openRouterApiKey?.trim() || aiConfig.openRouterKey?.trim() || '';
      const effectiveModelId = activeModel?.modelId || aiConfig.modelId || 'gemini-2.5-flash';
      const effectiveProvider = (activeModel?.provider as 'google' | 'openrouter') || aiConfig.activeProvider || 'google';

      const effectiveConfig: AIConfig = {
        activeProvider: effectiveProvider,
        googleKey: effectiveGoogleKey,
        openRouterKey: effectiveOpenRouterKey,
        modelId: effectiveModelId
      };

      const companyName = data.oficinaConfig?.nomeOficina || data.oficinaConfig?.nome || 'CarControl Oficina';

      const response: CarlosResponse = await chatWithCarlos(
        promptText,
        effectiveConfig,
        data.planoContas || [],
        data.contasBancarias || [],
        data.despesas || [],
        data.vendas || [],
        data.movimentacoesCaixa || [],
        data.ordensServico || [],
        data.clientes || [],
        data.carros || [],
        data.produtos || [],
        data.compromissos || [],
        data.leads || [],
        companyName,
        activeDraft
      );

      const msgId = crypto.randomUUID();

      // Se a resposta foi uma execução direta por texto ("Pode confirmar", "Sim", etc.)
      if (response.action === 'executed' && activeDraft) {
        if (activeDraft.tipo === 'agendamento') {
          handleConfirmAgendamento(msgId, activeDraft as AgendamentoDraft);
        } else if (activeDraft.tipo === 'ordem_servico') {
          handleConfirmOS(msgId, activeDraft as OrdemServicoDraft);
        } else if (activeDraft.tipo === 'cadastro_produto') {
          handleConfirmProduto(msgId, activeDraft as CadastroProdutoDraft);
        } else if (activeDraft.tipo === 'financeiro_despesa' || activeDraft.tipo === 'financeiro_receita') {
          handleConfirmFinanceiro(msgId, activeDraft as FinanceiroDraft);
        } else if (activeDraft.tipo === 'race_control_avanco') {
          handleConfirmRaceControlAvanco(msgId, activeDraft as RaceControlAvancoDraft);
        }
        return;
      }

      if (response.action === 'cancelled') {
        setActiveDraft(null);
      } else if (response.draft) {
        setActiveDraft(response.draft);
      }

      const carlosMsg: Message = {
        id: msgId,
        sender: 'carlos',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        draft: response.draft
      };

      setMessages(prev => [...prev, carlosMsg]);
      speakText(response.reply);
    } catch (error: unknown) {
      console.warn("Carlos error:", error);
      const errorMsg: Message = {
        id: crypto.randomUUID(),
        sender: 'carlos',
        text: 'Não consegui processar seu comando no momento. Experimente pedir "Agendar Corsa do João amanhã às 8h" ou "Radar Gerencial".',
        timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Botão Flutuante do Carlos AI */}
      <div 
        className="fixed z-40 transition-transform duration-75 select-none"
        style={{
          bottom: '24px',
          right: '24px',
          transform: `translate(${position.x}px, ${position.y}px)`,
          touchAction: 'none'
        }}
      >
        <button
          onPointerDown={handlePointerDown}
          onClick={handleButtonClick}
          className={`relative group p-4 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ${
            isOpen 
              ? 'bg-secondary border-2 border-primary text-primary rotate-90 scale-95' 
              : 'bg-gradient-to-tr from-primary to-primary/80 hover:from-primary/90 hover:to-primary text-primary-foreground hover:scale-110 hover:shadow-primary/25 ring-4 ring-primary/20'
          }`}
          title="Fale com Carlos (Assistente IA)"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Bot className="w-6 h-6 animate-pulse" />}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-background"></span>
            </span>
          )}
        </button>
      </div>

      {/* Janela de Chat do Carlos AI */}
      {isOpen && (
        <div 
          className="fixed z-50 bottom-24 right-6 w-[92vw] sm:w-[440px] h-[580px] max-h-[82vh] bg-card border border-border/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-300"
        >
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="relative p-2 bg-primary/20 rounded-2xl text-primary flex items-center justify-center">
                <Bot className="w-5 h-5" />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-card" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-black text-sm text-foreground tracking-tight">Carlos IA</h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-primary uppercase">
                    Operacional
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">Assistente Executivo & Ações do Sistema</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setTtsEnabled(!ttsEnabled)}
                className={`p-1.5 rounded-xl transition-colors ${ttsEnabled ? 'text-primary bg-primary/20' : 'text-muted-foreground hover:bg-secondary'}`}
                title={ttsEnabled ? 'Voz ativada (clique para desativar)' : 'Ativar voz sintetizada (TTS)'}
              >
                {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setShowConfig(!showConfig)}
                className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors"
                title="Configurações de IA"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={() => setMessages([{
                  id: 'welcome',
                  sender: 'carlos',
                  text: 'Olá! Sou o **Carlos IA**. Em que posso te ajudar hoje?',
                  timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                }])}
                className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors"
                title="Limpar histórico"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Configurações Dropdown */}
          {showConfig && (
            <div className="p-3 bg-secondary/40 border-b border-border space-y-2.5 text-xs animate-in slide-in-from-top-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-primary" /> Provedor de IA
                </span>
                <select
                  value={aiConfig.activeProvider}
                  onChange={e => setAiConfig({ ...aiConfig, activeProvider: e.target.value as 'google' | 'openrouter' })}
                  className="bg-card border border-border rounded-lg px-2 py-1 text-xs font-semibold"
                >
                  <option value="google">Google Gemini</option>
                  <option value="openrouter">OpenRouter (Multi-modelos)</option>
                </select>
              </div>

              {aiConfig.activeProvider === 'google' ? (
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase font-bold block mb-1">Chave Google Gemini</label>
                  <input
                    type="password"
                    placeholder="AIzaSy..."
                    value={aiConfig.googleKey || ''}
                    onChange={e => setAiConfig({ ...aiConfig, googleKey: e.target.value })}
                    className="w-full bg-card border border-border rounded-xl p-2 text-xs font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase font-bold block mb-1">Chave OpenRouter</label>
                  <input
                    type="password"
                    placeholder="sk-or-v1-..."
                    value={aiConfig.openRouterKey || ''}
                    onChange={e => setAiConfig({ ...aiConfig, openRouterKey: e.target.value })}
                    className="w-full bg-card border border-border rounded-xl p-2 text-xs font-mono"
                  />
                </div>
              )}
            </div>
          )}

            {/* Quick Prompts Chips */}
            <div className="px-3 py-2 bg-secondary/30 border-b border-border flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px]">
              <button
                onClick={() => handleSendMessage("Carlos, cotação para o HB20 do Lucas: troca de correia dentada e esticador")}
                className="whitespace-nowrap px-2.5 py-1 bg-card hover:bg-card/80 border border-primary/40 text-primary font-bold flex items-center gap-1 transition-colors"
              >
                💰 Cotação Kit HB20
              </button>
              <button
                onClick={() => handleSendMessage("Carlos, agenda o Corsa do João para amanhã às 8:00h")}
                className="whitespace-nowrap px-2.5 py-1 bg-card hover:bg-card/80 border border-border rounded-lg text-foreground font-semibold flex items-center gap-1 transition-colors"
              >
                📅 Agendar Corsa
              </button>
              <button
                onClick={() => handleSendMessage("Abre uma O.S pro Onix do Pedro")}
                className="whitespace-nowrap px-2.5 py-1 bg-card hover:bg-card/80 border border-border rounded-lg text-foreground font-semibold flex items-center gap-1 transition-colors"
              >
                🚗 Abrir O.S
              </button>
              <button
                onClick={() => handleSendMessage("Como está o radar gerencial da oficina hoje?")}
                className="whitespace-nowrap px-2.5 py-1 bg-card hover:bg-card/80 border border-border rounded-lg text-foreground font-semibold flex items-center gap-1 transition-colors"
              >
                📊 Radar Geral
              </button>
              <button
                onClick={() => handleSendMessage("Paguei 150 de óleo no AutoPeças hoje")}
                className="whitespace-nowrap px-2.5 py-1 bg-card hover:bg-card/80 border border-border rounded-lg text-foreground font-semibold flex items-center gap-1 transition-colors"
              >
                💸 Lançar Despesa
              </button>
            </div>

          {/* Lista de Mensagens */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs scrollbar-thin">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-1.5 mb-1 text-[10px] text-muted-foreground font-bold uppercase">
                  {msg.sender === 'carlos' ? (
                    <span className="text-primary flex items-center gap-1"><Bot className="w-3 h-3" /> Carlos</span>
                  ) : (
                    <span>Você</span>
                  )}
                  <span>• {msg.timestamp}</span>
                </div>

                <div
                  className={`max-w-[92%] p-3.5 rounded-2xl leading-relaxed whitespace-pre-wrap ${
                    msg.sender === 'user'
                      ? 'bg-primary text-primary-foreground rounded-tr-none font-medium'
                      : 'bg-muted border border-border text-foreground rounded-tl-none shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {/* --- CARDS DE AÇÃO INTERATIVOS --- */}
                {msg.draft && (
                  <div className="mt-3 w-full bg-card border-2 border-primary/40 rounded-2xl p-4 shadow-lg animate-in zoom-in-95 duration-200">
                    
                    {/* 1. CARD DE AGENDAMENTO */}
                    {msg.draft.tipo === 'agendamento' && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400">
                              <Calendar className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Ação Pronta</p>
                              <p className="text-xs font-black text-foreground">
                                {(msg.draft as AgendamentoDraft).tipoCompromisso ? `AGENDAMENTO: ${(msg.draft as AgendamentoDraft).tipoCompromisso?.toUpperCase()}` : 'AGENDAMENTO DE SERVIÇO'}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2 py-1 rounded-lg">
                            {(msg.draft as AgendamentoDraft).dataHoraFormatada || (msg.draft as AgendamentoDraft).dataHora}
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Cliente / Contato:</span>
                            <span className="font-bold text-foreground text-right">
                              {(msg.draft as AgendamentoDraft).clienteNome}
                              {(msg.draft as AgendamentoDraft).clienteTelefone ? ` (${(msg.draft as AgendamentoDraft).clienteTelefone})` : ''}
                            </span>
                          </div>
                          {((msg.draft as AgendamentoDraft).veiculoModelo || (msg.draft as AgendamentoDraft).placa) && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Veículo / Placa:</span>
                              <span className="font-semibold text-foreground">
                                {(msg.draft as AgendamentoDraft).veiculoModelo || 'Veículo'} — <strong className="font-mono bg-secondary px-1.5 py-0.5 rounded">{(msg.draft as AgendamentoDraft).placa || 'Pendente'}</strong>
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Serviço / Assunto:</span>
                            <span className="font-semibold text-foreground">{(msg.draft as AgendamentoDraft).servico || 'Revisão'}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground">Origem do Lead:</span>
                            <span className="font-bold text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {(msg.draft as AgendamentoDraft).origem || 'WhatsApp'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmAgendamento(msg.id, msg.draft as AgendamentoDraft)}
                            className="col-span-2 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:bg-primary/90 transition-all"
                          >
                            <Check className="w-4 h-4" /> Confirmar & Agendar
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                              toast.info('Agendamento cancelado.');
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 2. CARD DE ORDEM DE SERVIÇO */}
                    {msg.draft.tipo === 'ordem_servico' && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
                              <Wrench className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Ação Pronta</p>
                              <p className="text-xs font-black text-foreground">ABERTURA DE ORDEM DE SERVIÇO</p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-1 rounded-lg">
                            CHECK-IN PÁTIO
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Cliente:</span>
                            <span className="font-bold text-foreground">{(msg.draft as OrdemServicoDraft).clienteNome}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Veículo:</span>
                            <span className="font-semibold text-foreground">
                              {(msg.draft as OrdemServicoDraft).veiculoModelo} — <strong className="font-mono bg-secondary px-1.5 py-0.5 rounded">{(msg.draft as OrdemServicoDraft).placa}</strong>
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">KM Atual:</span>
                            <span className="font-semibold text-foreground">
                              {(msg.draft as OrdemServicoDraft).km ? `${(msg.draft as OrdemServicoDraft).km?.toLocaleString('pt-BR')} km` : 'Não informado'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Relato / Defeito:</span>
                            <span className="font-semibold text-foreground text-right">{(msg.draft as OrdemServicoDraft).defeitoRelatado}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmOS(msg.id, msg.draft as OrdemServicoDraft)}
                            className="col-span-2 py-2.5 bg-amber-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:bg-amber-700 transition-all"
                          >
                            <Check className="w-4 h-4" /> Abrir O.S no Pátio
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 2.1 CARD DE COTAÇÃO INTELIGENTE (SERVIÇOS + PEÇAS) */}
                    {msg.draft.tipo === 'cotacao' && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                              <DollarSign className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Orçamento Rápido</p>
                              <p className="text-xs font-black text-foreground">COTAÇÃO INTELIGENTE CARLOS</p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-1 rounded-lg">
                            R$ {(msg.draft as CotacaoDraft).valorTotalGeral.toFixed(2)}
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Cliente / Veículo:</span>
                            <span className="font-bold text-foreground text-right">
                              {(msg.draft as CotacaoDraft).clienteNome} — {(msg.draft as CotacaoDraft).veiculoModelo} ({(msg.draft as CotacaoDraft).placa})
                            </span>
                          </div>

                          {/* Lista de Mão de Obra */}
                          <div className="bg-secondary/40 p-2 rounded-xl space-y-1">
                            <span className="text-[10px] font-bold uppercase text-muted-foreground block">Mão de Obra (Serviços)</span>
                            {(msg.draft as CotacaoDraft).servicos.map((s, idx) => (
                              <div key={idx} className="flex justify-between text-[11px]">
                                <span className="text-foreground">{s.nome}</span>
                                <span className="font-mono font-semibold">R$ {s.preco.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>

                          {/* Lista de Peças */}
                          {(msg.draft as CotacaoDraft).pecas.length > 0 && (
                            <div className="bg-secondary/40 p-2 rounded-xl space-y-1">
                              <span className="text-[10px] font-bold uppercase text-muted-foreground block">Peças do Kit (1ª Linha / OEM)</span>
                              {(msg.draft as CotacaoDraft).pecas.map((p, idx) => (
                                <div key={idx} className="flex justify-between text-[11px]">
                                  <span className="text-foreground flex items-center gap-1">
                                    {p.nome} ({p.quantidade}x)
                                    {p.temEstoque && <span className="text-[9px] px-1 py-0.2 bg-emerald-500/20 text-emerald-600 rounded">Estoque</span>}
                                  </span>
                                  <span className="font-mono font-semibold">R$ {(p.quantidade * p.precoVenda).toFixed(2)}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex justify-between border-t border-border pt-1.5 font-bold text-xs">
                            <span className="text-foreground">Total Geral Estimado:</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                              R$ {(msg.draft as CotacaoDraft).valorTotalGeral.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmCotacao(msg.id, msg.draft as CotacaoDraft)}
                            className="col-span-2 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:bg-emerald-700 transition-all"
                          >
                            <Check className="w-4 h-4" /> Confirmar Cotação
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. CARD DE CADASTRO DE PEÇA NO ESTOQUE */}
                    {msg.draft.tipo === 'cadastro_produto' && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                              <Package className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Ação Pronta</p>
                              <p className="text-xs font-black text-foreground">ENTRADA NO ESTOQUE</p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-1 rounded-lg">
                            {(msg.draft as CadastroProdutoDraft).quantidade} UN
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Peça / Produto:</span>
                            <span className="font-bold text-foreground">{(msg.draft as CadastroProdutoDraft).nome}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Custo Unitário:</span>
                            <span className="font-semibold text-foreground font-mono">
                              R$ {(msg.draft as CadastroProdutoDraft).precoCusto.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Venda Sugerida (50% margem):</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                              R$ {((msg.draft as CadastroProdutoDraft).precoVenda || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmProduto(msg.id, msg.draft as CadastroProdutoDraft)}
                            className="col-span-2 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:bg-emerald-700 transition-all"
                          >
                            <Check className="w-4 h-4" /> Gravar no Estoque
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 4. CARD DE LANÇAMENTO FINANCEIRO */}
                    {(msg.draft.tipo === 'financeiro_despesa' || msg.draft.tipo === 'financeiro_receita') && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className={`p-1.5 rounded-lg ${(msg.draft as FinanceiroDraft).financialType === 'entrada' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'}`}>
                              {(msg.draft as FinanceiroDraft).financialType === 'entrada' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Lançamento Identificado</p>
                              <p className="text-xs font-black text-foreground">{(msg.draft as FinanceiroDraft).financialType === 'entrada' ? 'RECEBIMENTO' : 'PAGAMENTO'}</p>
                            </div>
                          </div>

                          <span className="text-base font-black font-mono text-foreground">
                            R$ {Number((msg.draft as FinanceiroDraft).amount).toFixed(2)}
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Descrição:</span>
                            <span className="font-bold text-foreground text-right">{(msg.draft as FinanceiroDraft).description}</span>
                          </div>
                          {(msg.draft as FinanceiroDraft).contact && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Contato:</span>
                              <span className="font-semibold text-foreground">{(msg.draft as FinanceiroDraft).contact}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Forma de Pagamento:</span>
                            <span className="font-semibold text-foreground">{(msg.draft as FinanceiroDraft).paymentMethod || 'Dinheiro / Pix'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Status:</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${(msg.draft as FinanceiroDraft).status === 'confirmado' ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'}`}>
                              {(msg.draft as FinanceiroDraft).status === 'confirmado' ? 'REALIZADO' : 'PREVISTO'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmFinanceiro(msg.id, msg.draft as FinanceiroDraft)}
                            className="col-span-2 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:bg-primary/90 transition-all"
                          >
                            <Check className="w-4 h-4" /> Confirmar Lançamento
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 5. CARD DE AVANÇO NO RACE CONTROL / PISTA */}
                    {msg.draft.tipo === 'race_control_avanco' && (
                      <div>
                        <div className="flex items-center justify-between border-b border-border pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-500">
                              <CarIcon className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-[10px] font-black uppercase text-muted-foreground">Race Control Pista</p>
                              <p className="text-xs font-black text-foreground">AVANÇO DE VEÍCULO NA PISTA</p>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-black bg-amber-500/10 text-amber-500 px-2 py-1 rounded-lg">
                            OS #{(msg.draft as RaceControlAvancoDraft).osNumero}
                          </span>
                        </div>

                        <div className="space-y-2 mb-3 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Veículo / Placa:</span>
                            <span className="font-bold text-foreground">
                              {(msg.draft as RaceControlAvancoDraft).veiculoModelo} — <strong className="font-mono bg-secondary px-1.5 py-0.5 rounded">{(msg.draft as RaceControlAvancoDraft).placa}</strong>
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Cliente:</span>
                            <span className="font-semibold text-foreground">{(msg.draft as RaceControlAvancoDraft).clienteNome}</span>
                          </div>
                          <div className="p-2.5 bg-secondary/50 rounded-xl border border-border/60 flex items-center justify-between">
                            <div className="text-center">
                              <p className="text-[9px] uppercase font-bold text-muted-foreground">Origem</p>
                              <p className="text-xs font-black text-foreground line-through opacity-70">{(msg.draft as RaceControlAvancoDraft).stageOrigemNome}</p>
                            </div>
                            <div className="text-amber-500 font-black text-sm">➔</div>
                            <div className="text-center">
                              <p className="text-[9px] uppercase font-bold text-amber-500">Novo Status</p>
                              <p className="text-xs font-black text-amber-500 font-bold">{(msg.draft as RaceControlAvancoDraft).stageDestinoNome}</p>
                            </div>
                          </div>
                          <div className="text-[11px] text-muted-foreground bg-primary/5 p-2 rounded-lg border border-primary/10">
                            <strong>Próxima ação:</strong> {(msg.draft as RaceControlAvancoDraft).proximaAcaoSugerida}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => handleConfirmRaceControlAvanco(msg.id, msg.draft as RaceControlAvancoDraft)}
                            className="col-span-2 py-2.5 bg-gradient-to-r from-amber-500 to-primary text-white rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 transition-all"
                          >
                            <Check className="w-4 h-4" /> Confirmar Avanço (OK)
                          </button>
                          <button
                            onClick={() => {
                              setActiveDraft(null);
                              setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, draft: undefined } : m));
                            }}
                            className="py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs flex items-center justify-center gap-1 hover:bg-secondary/80"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>
                    )}

                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground p-2 bg-muted/40 rounded-xl w-fit animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-primary" /> Carlos está analisando e verificando dados...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-card border-t border-border flex items-center gap-2">
            <button
              type="button"
              onClick={startSpeechRecognition}
              className={`p-3 rounded-2xl transition-all duration-300 flex items-center justify-center ${
                isListening 
                  ? 'bg-rose-500 text-white animate-pulse ring-4 ring-rose-500/30' 
                  : 'bg-primary/10 text-primary hover:bg-primary/20'
              }`}
              title={isListening ? 'Parar gravação' : 'Ditar para o Carlos (Voz)'}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              placeholder={isListening ? 'Carlos está ouvindo...' : 'Fale ou digite sua ação (ex: agenda o Corsa do João amanhã)...'}
              value={inputMessage}
              onChange={e => setInputMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
              className="flex-1 px-3.5 py-2.5 bg-secondary text-foreground rounded-2xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground/70"
            />

            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={!inputMessage.trim() || loading}
              className="p-2.5 bg-primary text-primary-foreground rounded-2xl hover:bg-primary/90 disabled:opacity-50 transition-all shadow-md"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
