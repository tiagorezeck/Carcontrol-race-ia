import { useState, useRef, useEffect, useMemo } from 'react';
import { 
  X, Mic, MicOff, Sparkles, Save, Loader2, Bot, ArrowDownLeft, ArrowUpRight, ArrowRightLeft,
  Car, CheckCircle2, DollarSign, Tag, Building2, CreditCard, MessageSquare,
  Percent, TrendingUp, Repeat, Zap, Calendar as CalendarIcon, User, Camera, Upload, Trash2
} from 'lucide-react';
import { format } from 'date-fns';
import { useApp } from '@/contexts/AppContext';
import { CameraViewfinder } from '@/components/checkin/CameraViewfinder';
import { 
  parseFinancialTextWithOS, 
  analyzeReceiptImage,
  type AIConfig, 
  type FinancialDraftExt 
} from '@/services/carlosAssistant';
import type { Despesa, Venda, FormaPagamento, Favorecido, FavorecidoPagamentoHistorico } from '@/types/mecanicaflow';
import type { CashFlowRecord } from '@/types/cashflow';
import { toast } from 'sonner';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';
import { QuickFavorecidoModal } from '@/components/cadastros/QuickFavorecidoModal';
import { calculateCreditCardDueDate } from '@/utils/creditCard';
import { uploadMediaToGoogleDrive } from '@/services/googleDriveService';
import { addMonthsToDate, getMonthsUntilYearEnd } from '@/utils/financialDates';

export interface CarlosLaunchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText?: string;
  initialStep?: 'input' | 'review';
  defaultType?: 'saida' | 'entrada' | 'transferencia';
  initialType?: 'saida' | 'entrada' | 'transferencia';
  title?: string;
  editingRecord?: CashFlowRecord | null;
  record?: CashFlowRecord | null;
  onDeleteRecord?: (record: CashFlowRecord) => void;
}

export function CarlosLaunchModal({
  isOpen,
  onClose,
  initialText = '',
  initialStep = 'input',
  defaultType = 'saida',
  initialType,
  title = 'FIN - Lançamento Rápido IA',
  editingRecord,
  record,
  onDeleteRecord
}: CarlosLaunchModalProps) {
  const { data, setData } = useApp();
  const activeRecord = editingRecord || record || null;
  const isEditMode = Boolean(activeRecord);
  const effectiveDefaultType = initialType || defaultType;
  
  const [step, setStep] = useState<'input' | 'review' | 'success'>(isEditMode ? 'review' : initialStep);
  const [inputText, setInputText] = useState(initialText);
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [baixaOSCheck, setBaixaOSCheck] = useState(true);

  // Modal de cadastro rápido de WhatsApp/Telefone para destinatários
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickModalNome, setQuickModalNome] = useState('');
  const [unregisteredContact, setUnregisteredContact] = useState('');

  // Segurança Financeira Inteligente (Pilar 1 e 2)
  const [bypassDuplicateWarning, setBypassDuplicateWarning] = useState(false);
  const [bypassOverdraftWarning, setBypassOverdraftWarning] = useState(false);

  // Leitor de Comprovantes por Imagem (Pilar 4)
  const [isDragging, setIsDragging] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [showCameraViewfinder, setShowCameraViewfinder] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const prevIsOpenRef = useRef(false);

  const getInitialCategory = (_type: 'saida' | 'entrada' | 'transferencia') => {
    return '';
  };

  // Draft State preenchido pela IA / Motor Local
  const [draft, setDraft] = useState<FinancialDraftExt>({
    type: defaultType,
    amount: 0,
    description: '',
    contact: '',
    person: 'Administrador (Gerente)',
    categoryId: '',
    toAccountId: data.contasBancarias?.[0]?.id || 'acc_1',
    paymentMethod: 'Boleto',
    date: new Date().toISOString().split('T')[0],
    installments: 1,
    status: 'confirmado'
  });

  // Cálculos de Segurança e Integridade Financeira Inteligente
  const isDuplicate = useMemo(() => {
    if (!draft.amount || !draft.date) return false;
    
    const toleranceDays = 1; // Mesma data ou d-1, d+1
    const draftDate = new Date(draft.date + 'T12:00:00');
    
    const getDayDiff = (d1Str: string, d2: Date) => {
      const d1 = new Date(d1Str + 'T12:00:00');
      return Math.abs(d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
    };

    if (draft.type === 'saida') {
      return (data.despesas || []).some(d => {
        const sameAmount = Math.abs((d.valor || 0) - Number(draft.amount)) < 0.01;
        const sameDate = getDayDiff(d.dataVencimento, draftDate) <= toleranceDays;
        return sameAmount && sameDate;
      });
    } else if (draft.type === 'entrada') {
      return (data.movimentacoesCaixa || []).some(m => {
        if (m.tipo !== 'entrada') return false;
        const sameAmount = Math.abs((m.valor || 0) - Number(draft.amount)) < 0.01;
        const sameDate = getDayDiff(m.data, draftDate) <= toleranceDays;
        return sameAmount && sameDate;
      });
    } else {
      return (data.movimentacoesCaixa || []).some(m => {
        if (m.tipo !== 'transferencia') return false;
        const sameAmount = Math.abs((m.valor || 0) - Number(draft.amount)) < 0.01;
        const sameDate = getDayDiff(m.data, draftDate) <= toleranceDays;
        return sameAmount && sameDate;
      });
    }
  }, [draft.amount, draft.date, draft.type, data.despesas, data.movimentacoesCaixa]);

  const selectedAccount = useMemo(() => {
    return (data.contasBancarias || []).find(c => c.id === draft.toAccountId);
  }, [data.contasBancarias, draft.toAccountId]);

  const isOverdraft = useMemo(() => {
    if (draft.type === 'entrada') return false;
    if (draft.type === 'saida' && draft.status !== 'confirmado') return false;
    
    const balance = selectedAccount?.saldo || 0;
    return Number(draft.amount) > balance;
  }, [draft.type, draft.amount, draft.status, selectedAccount]);

  // Opções formatadas para o Combobox com busca em tempo real
  const categoriasOptions = useMemo<ComboboxOption[]>(() => {
    return (data.planoContas || []).map(cat => ({
      value: cat.codigo,
      label: `${cat.codigo} - ${cat.nome}`,
      sublabel: cat.tipo === 'receita' ? 'Receita' : cat.tipo === 'despesa' ? 'Despesa' : 'Outros',
      badge: cat.tipo === 'receita' ? 'Receita' : 'Despesa'
    }));
  }, [data.planoContas]);

  const contasBancariasOptions = useMemo<ComboboxOption[]>(() => {
    return (data.contasBancarias || []).map(acc => {
      const isPureCard = acc.type === 'credit_card';
      const hasCredit = acc.hasCreditCard || isPureCard || Boolean(acc.limit && acc.limit > 0);
      const isMixed = (acc.type === 'integrated' || acc.hasPix || acc.hasDebitCard) && hasCredit && !isPureCard;
      
      const accLabel = acc.label || acc.name || acc.nome || 'Conta';
      const bancoName = acc.institution || acc.banco;
      const bancoLabel = bancoName && bancoName !== 'Dinheiro' && bancoName !== accLabel ? ` (${bancoName})` : '';
      
      const badgeLabel = isPureCard ? 'Cartão de Crédito'
        : isMixed ? 'Conta Mista (Pix, Débito e Crédito)'
        : acc.type === 'cash' || acc.tipo === 'caixa' ? 'Caixa / Dinheiro'
        : acc.type === 'reserve' ? 'Cofre Reserva'
        : acc.type === 'savings' || acc.tipo === 'poupanca' ? 'Poupança'
        : 'Conta Bancária';

      const sublabel = isPureCard 
        ? `Limite: R$ ${(acc.limit || 0).toFixed(2)} (Fecha dia ${acc.closingDay || 1})`
        : isMixed 
        ? `Saldo: R$ ${(acc.saldo || 0).toFixed(2)} | Limite Cartão: R$ ${(acc.limit || 0).toFixed(2)}`
        : `Saldo: R$ ${(acc.saldo || 0).toFixed(2)}`;

      return {
        value: acc.id,
        label: `${accLabel}${bancoLabel}`,
        sublabel,
        badge: badgeLabel
      };
    });
  }, [data.contasBancarias]);

  const clientesFornecedoresOptions = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = [];
    const addedNames = new Set<string>();

    // 1. Usuários / Colaboradores Cadastrados no Sistema (Para Salários, Valência, Pró-Labore, Equipe)
    (data.usuarios || []).forEach(u => {
      if (u.nome && !addedNames.has(u.nome.toLowerCase())) {
        addedNames.add(u.nome.toLowerCase());
        const perfilLabel = u.perfil ? u.perfil.toUpperCase() : 'EQUIPE';
        list.push({
          value: u.nome,
          label: u.nome,
          sublabel: `Usuário Cadastrado • ${perfilLabel}${u.especialidade ? ` (${u.especialidade})` : ''}`,
          badge: 'Usuário',
          badgeColor: 'bg-purple-500/15 text-purple-500 border border-purple-500/30'
        });
      }
    });

    // Sócios / Donos conhecidos (Juliano)
    if (!addedNames.has('juliano')) {
      addedNames.add('juliano');
      list.push({
        value: 'Juliano',
        label: 'Juliano (Dono / Sócio)',
        sublabel: 'Pró-Labore & Retirada de Sócios',
        badge: 'Sócio / Dono',
        badgeColor: 'bg-violet-500/15 text-violet-500 border border-violet-500/30'
      });
    }

    // 2. Favorecidos (Empresas como SAAE, Light, Zamix, Bom Sabor...)
    const favList = data.favorecidos && data.favorecidos.length > 0 ? data.favorecidos : (data.destinatarios || []);
    favList.forEach(d => {
      if (d.nome && !addedNames.has(d.nome.toLowerCase())) {
        addedNames.add(d.nome.toLowerCase());
        const prodsStr = d.produtosServicos?.length ? ` (${d.produtosServicos.join(', ')})` : '';
        list.push({
          value: d.nome,
          label: d.nome,
          sublabel: `${d.categoria || 'Favorecido'}${prodsStr}`,
          badge: 'Favorecido',
          badgeColor: 'bg-indigo-500/15 text-indigo-500 border border-indigo-500/30'
        });
      }
    });

    // 3. Fornecedores
    (data.fornecedores || []).forEach(f => {
      if (f.nome && !addedNames.has(f.nome.toLowerCase())) {
        addedNames.add(f.nome.toLowerCase());
        list.push({
          value: f.nome,
          label: f.nome,
          sublabel: f.telefone ? `${f.telefone}${f.segmento ? ` • ${f.segmento}` : ''}` : (f.segmento || 'Fornecedor'),
          badge: 'Fornecedor',
          badgeColor: 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
        });
      }
    });

    // 4. Clientes
    (data.clientes || []).forEach(c => {
      if (c.nome && !addedNames.has(c.nome.toLowerCase())) {
        addedNames.add(c.nome.toLowerCase());
        list.push({
          value: c.nome,
          label: c.nome,
          sublabel: c.telefone || 'Cliente Cadastrado',
          badge: 'Cliente',
          badgeColor: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
        });
      }
    });

    return list;
  }, [data.usuarios, data.favorecidos, data.destinatarios, data.fornecedores, data.clientes]);

  // Configuração da IA
  const [aiConfig] = useState<AIConfig>(() => {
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

  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (initialText) {
      setInputText(initialText);
    }
  }, [initialText]);

  // Normaliza a forma de pagamento para string legível
  const mapPaymentMethodToDisplay = (methodStr?: string): string => {
    const lower = (methodStr || '').toLowerCase();
    if (lower.includes('crediario') || lower.includes('crediário') || lower.includes('fiado')) return 'Crediário (Fornecedor)';
    if (lower.includes('pix')) return 'Pix';
    if (lower.includes('debito') || lower.includes('débito')) return 'Cartão de Débito';
    if (lower.includes('credito') || lower.includes('crédito')) return 'Cartão de Crédito';
    if (lower.includes('boleto')) return 'Boleto';
    if (lower.includes('transfer')) return 'Transferência Bancária';
    if (lower.includes('dinheiro') || lower.includes('vista')) return 'À vista (Dinheiro)';
    return methodStr || 'Boleto';
  };

  // Reseta o estado apenas quando o modal for aberto (transição de fechado para aberto)
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setStep(isEditMode ? 'review' : initialStep);
      setInputText(initialText || '');
      setUnregisteredContact('');
      setBypassDuplicateWarning(false);
      setBypassOverdraftWarning(false);

      if (activeRecord) {
        const isDespesa = activeRecord.sourceType === 'despesa' || (typeof activeRecord.Valor === 'number' && activeRecord.Valor < 0);
        const isTransferencia = activeRecord.sourceType === 'transferencia' || 
          (activeRecord.Categoria || '').toLowerCase().includes('transferência') || 
          (activeRecord.Descrição || '').toLowerCase().includes('transferência');
        
        const recType: 'saida' | 'entrada' | 'transferencia' = isTransferencia ? 'transferencia' : isDespesa ? 'saida' : 'entrada';
        
        const matchedPlano = (data.planoContas || []).find(
          p => p.codigo === activeRecord.Categoria || p.nome?.toLowerCase() === activeRecord.Categoria?.toLowerCase()
        );
        
        const matchedConta = (data.contasBancarias || []).find(
          c => c.id === activeRecord.Conta || c.nome?.toLowerCase() === activeRecord.Conta?.toLowerCase() || c.label?.toLowerCase() === activeRecord.Conta?.toLowerCase()
        );

        let dateStr = new Date().toISOString().split('T')[0];
        if (activeRecord.DataParsed) {
          try {
            dateStr = format(new Date(activeRecord.DataParsed), 'yyyy-MM-dd');
          } catch {
            // keep fallback
          }
        }

        const isConfirmed = (activeRecord.Status || '').toLowerCase().includes('realizado') ||
          (activeRecord.Situação || '').toLowerCase().includes('quitad') ||
          (activeRecord.Status || '').toLowerCase().includes('pago') ||
          (activeRecord.Status || '').toLowerCase().includes('concluid');

        setDraft({
          type: recType,
          amount: Math.abs(activeRecord.Valor || 0),
          description: activeRecord.Descrição || '',
          contact: activeRecord.Cliente || '',
          person: 'Administrador (Gerente)',
          categoryId: matchedPlano?.codigo || activeRecord.Categoria || '',
          categoryLabel: matchedPlano?.nome || activeRecord.Categoria || '',
          toAccountId: matchedConta?.id || data.contasBancarias?.[0]?.id || 'acc_1',
          accountLabel: matchedConta?.nome || matchedConta?.label || activeRecord.Conta || '',
          paymentMethod: mapPaymentMethodToDisplay(activeRecord.FormaPagamento),
          date: dateStr,
          installments: 1,
          status: isConfirmed ? 'confirmado' : 'planejado'
        });
      } else {
        setDraft({
          type: effectiveDefaultType,
          amount: 0,
          description: '',
          contact: '',
          person: 'Administrador (Gerente)',
          categoryId: '',
          toAccountId: data.contasBancarias?.[0]?.id || 'acc_1',
          paymentMethod: 'Boleto',
          date: new Date().toISOString().split('T')[0],
          installments: 1,
          status: 'confirmado'
        });
      }
    } else if (!isOpen && prevIsOpenRef.current) {
      setStep(isEditMode ? 'review' : initialStep);
      setInputText('');
      setUnregisteredContact('');
      setBypassDuplicateWarning(false);
      setBypassOverdraftWarning(false);
      setLoading(false);
      if (isListening && recognitionRef.current) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, initialStep, effectiveDefaultType, initialText, data.contasBancarias, isListening, activeRecord, isEditMode, data.planoContas]);

  // Reseta os bypasses quando qualquer alteração relevante é feita nos campos de valor/conta/data/tipo
  useEffect(() => {
    setBypassDuplicateWarning(false);
    setBypassOverdraftWarning(false);
  }, [draft.amount, draft.date, draft.type, draft.toAccountId]);

  if (!isOpen) return null;

  // Reconhecimento de Voz do Google no Navegador (Web Speech API)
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
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        start: () => void;
        stop: () => void;
        onresult: (event: { results: Array<Array<{ transcript: string }>> }) => void;
        onerror: (event: { error: string }) => void;
        onend: () => void;
      })();

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'pt-BR';

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(result => result[0]?.transcript || '')
          .join('');
        setInputText(transcript);
      };

      recognition.onerror = (event) => {
        console.error('Erro de voz:', event.error);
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

  // Normaliza a forma de pagamento para os tipos do CarControl
  const mapPaymentMethod = (methodStr?: string): FormaPagamento => {
    const lower = (methodStr || '').toLowerCase();
    if (lower.includes('crediario') || lower.includes('crediário') || lower.includes('fiado')) return 'crediario';
    if (lower.includes('pix')) return 'pix';
    if (lower.includes('debito') || lower.includes('débito')) return 'debito';
    if (lower.includes('credito') || lower.includes('crédito')) return 'credito';
    if (lower.includes('boleto')) return 'boleto';
    return 'dinheiro';
  };

  // Vínculo inteligente de Favorecido: puxa produtos e padrões contábeis automaticamente
  const handleSelectContact = (val: string) => {
    const contactLower = val.toLowerCase();
    const favList = data.favorecidos && data.favorecidos.length > 0 ? data.favorecidos : (data.destinatarios || []);
    const userMatch = (data.usuarios || []).find(u => u.nome?.toLowerCase() === contactLower);
    
    // Procura por favorecido exato ou vinculado
    let fav = favList.find(f => f.nome?.toLowerCase() === contactLower);
    
    // Mapeamento especial: se for "saae", é água
    if (!fav && (contactLower === 'saae' || contactLower.includes('saae'))) {
      fav = favList.find(f => f.nome.toLowerCase().includes('saae'));
    }

    let newDesc = draft.description;
    let newCat = draft.categoryId;
    let newCatLabel = draft.categoryLabel;
    let newPayment = draft.paymentMethod;
    let newAccount = draft.toAccountId;
    let newAmount = draft.amount;

    // Se for um Usuário / Colaborador cadastrado no sistema ou Sócio (Juliano)
    const isProLaboreContact = 
      contactLower.includes('juliano') ||
      contactLower.includes('dono') ||
      contactLower.includes('socio') ||
      contactLower.includes('sócio') ||
      contactLower.includes('proprietario') ||
      contactLower.includes('proprietário');

    if (isProLaboreContact) {
      if (!newDesc || newDesc === 'Lançamento via FIN' || newDesc === 'Despesa Operacional' || newDesc === 'Pagamento') {
        newDesc = `Pró-Labore / Retirada - ${val}`;
      }
      const catProLabore = (data.planoContas || []).find(p => {
        const n = p.nome.toLowerCase();
        return p.codigo === '7.1.2' || n.includes('pró-labore') || n.includes('pro-labore') || n.includes('prolabore') || n.includes('sócio') || n.includes('socio') || n.includes('retirada') || n.includes('diretoria');
      });
      if (catProLabore) {
        newCat = catProLabore.codigo;
        newCatLabel = catProLabore.nome;
      }
    } else if (userMatch) {
      if (!newDesc || newDesc === 'Lançamento via FIN' || newDesc === 'Despesa Operacional' || newDesc === 'Pagamento') {
        newDesc = `Salário - ${userMatch.nome}`;
      }
      const salaryCat = (data.planoContas || []).find(p => {
        const n = p.nome.toLowerCase();
        return p.codigo === '7.1.1' || n.includes('salár') || n.includes('pessoal') || n.includes('mão de obra');
      });
      if (salaryCat) {
        newCat = salaryCat.codigo;
        newCatLabel = salaryCat.nome;
      }
    }

    if (fav) {
      // Se não há descrição ou é padrão, puxa o primeiro produto do favorecido
      if (!newDesc || newDesc === 'Lançamento via FIN' || newDesc === 'Despesa Operacional' || newDesc === 'Pagamento') {
        if (fav.produtosServicos && fav.produtosServicos.length > 0) {
          newDesc = fav.produtosServicos[0];
        } else if (fav.nome.toLowerCase().includes('saae')) {
          newDesc = 'Água e Esgoto';
        } else if (fav.nome.toLowerCase().includes('light')) {
          newDesc = 'Energia Elétrica';
        } else if (fav.nome.toLowerCase().includes('zamix')) {
          newDesc = 'Internet Fibra';
        }
      }

      if (fav.categoriaPadraoId) {
        newCat = fav.categoriaPadraoId;
        const p = (data.planoContas || []).find(item => item.codigo === fav.categoriaPadraoId);
        if (p) newCatLabel = p.nome;
      } else if (fav.nome.toLowerCase().includes('saae')) {
        const p = (data.planoContas || []).find(item => item.nome.toLowerCase().includes('água') || item.nome.toLowerCase().includes('agua'));
        if (p) {
          newCat = p.codigo;
          newCatLabel = p.nome;
        }
      }

      if (fav.formaPagamentoPadrao) {
        newPayment = fav.formaPagamentoPadrao;
      }

      if (fav.contaBancariaPadraoId) {
        newAccount = fav.contaBancariaPadraoId;
      }

      if ((!newAmount || newAmount === 0) && fav.ultimoValor) {
        newAmount = fav.ultimoValor;
      }
    }

    setDraft(prev => ({
      ...prev,
      contact: val,
      description: newDesc,
      categoryId: newCat,
      categoryLabel: newCatLabel,
      paymentMethod: newPayment,
      toAccountId: newAccount,
      amount: newAmount
    }));
  };

  // Ao digitar a descrição: se falar "água", "salário", etc, vincula automaticamente!
  const handleDescriptionChange = (desc: string) => {
    const descLower = desc.toLowerCase();
    const favList = data.favorecidos && data.favorecidos.length > 0 ? data.favorecidos : (data.destinatarios || []);
    
    let autoContact = draft.contact;
    let autoCat = draft.categoryId;
    let autoCatLabel = draft.categoryLabel;

    // Checa se mencionou Usuário/Colaborador cadastrado pelo nome ou primeiro nome
    const matchedUser = (data.usuarios || []).find(u => {
      if (!u.nome) return false;
      const uLower = u.nome.toLowerCase().trim();
      const firstName = uLower.split(/\s+/)[0];
      return uLower.length >= 3 && (descLower.includes(uLower) || (firstName.length >= 3 && descLower.includes(firstName)));
    });

    // Checa se mencionou Pró-Labore, Retirada ou Sócios (Juliano)
    const isProLaboreDesc = 
      descLower.includes('retirei') ||
      descLower.includes('retirada') ||
      descLower.includes('retirou') ||
      descLower.includes('sangria') ||
      descLower.includes('pro-labore') ||
      descLower.includes('pró-labore') ||
      descLower.includes('prolabore') ||
      descLower.includes('dono') ||
      descLower.includes('sócio') ||
      descLower.includes('socio') ||
      descLower.includes('proprietario') ||
      descLower.includes('proprietário') ||
      descLower.includes('juliano');

    if (isProLaboreDesc) {
      if (descLower.includes('juliano') && (!autoContact || autoContact === 'SAAE' || autoContact === 'Light')) {
        autoContact = 'Juliano';
      }
      const catProLabore = (data.planoContas || []).find(p => {
        const n = p.nome.toLowerCase();
        return p.codigo === '7.1.2' || n.includes('pró-labore') || n.includes('pro-labore') || n.includes('prolabore') || n.includes('sócio') || n.includes('socio') || n.includes('retirada') || n.includes('diretoria');
      });
      if (catProLabore) {
        autoCat = catProLabore.codigo;
        autoCatLabel = catProLabore.nome;
      }
    } else if (matchedUser && (!autoContact || autoContact === matchedUser.nome)) {
      autoContact = matchedUser.nome;
      const salaryCat = (data.planoContas || []).find(p => {
        const n = p.nome.toLowerCase();
        return p.codigo === '7.1.1' || n.includes('salár') || n.includes('pessoal') || n.includes('mão de obra');
      });
      if (salaryCat) {
        autoCat = salaryCat.codigo;
        autoCatLabel = salaryCat.nome;
      }
    } else if (descLower.includes('salario') || descLower.includes('salário') || descLower.includes('folha') || descLower.includes('adiantamento') || descLower.includes('vale') || descLower.includes('comissao') || descLower.includes('comissão')) {
      const salaryCat = (data.planoContas || []).find(p => {
        const n = p.nome.toLowerCase();
        return p.codigo === '7.1.1' || n.includes('salár') || n.includes('pessoal') || n.includes('mão de obra');
      });
      if (salaryCat) {
        autoCat = salaryCat.codigo;
        autoCatLabel = salaryCat.nome;
      }
    } else if (descLower.includes('água') || descLower.includes('agua') || descLower.includes('esgoto')) {
      const saaeFav = favList.find(f => f.nome.toLowerCase().includes('saae'));
      autoContact = saaeFav ? saaeFav.nome : 'SAAE';
      const catAgua = (data.planoContas || []).find(p => p.nome.toLowerCase().includes('água') || p.nome.toLowerCase().includes('agua'));
      if (catAgua) {
        autoCat = catAgua.codigo;
        autoCatLabel = catAgua.nome;
      }
    } else if (descLower.includes('luz') || descLower.includes('energia')) {
      const lightFav = favList.find(f => f.nome.toLowerCase().includes('light') || f.nome.toLowerCase().includes('enel'));
      autoContact = lightFav ? lightFav.nome : 'Light';
    } else if (descLower.includes('internet')) {
      const zamixFav = favList.find(f => f.nome.toLowerCase().includes('zamix'));
      autoContact = zamixFav ? zamixFav.nome : 'Zamix';
    } else if (!draft.contact) {
      // Procura se bate com qualquer produto/serviço cadastrado nos favorecidos
      for (const f of favList) {
        if (f.produtosServicos?.some(p => descLower.includes(p.toLowerCase()))) {
          autoContact = f.nome;
          if (f.categoriaPadraoId) {
            autoCat = f.categoriaPadraoId;
            const cat = (data.planoContas || []).find(p => p.codigo === f.categoriaPadraoId);
            if (cat) autoCatLabel = cat.nome;
          }
          break;
        }
      }
    }

    setDraft(prev => ({
      ...prev,
      description: desc,
      contact: autoContact,
      categoryId: autoCat,
      categoryLabel: autoCatLabel
    }));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFileChange(files[0]);
    }
  };

  const processBase64Image = async (resultBase64: string, mimeType: string = 'image/jpeg', filename: string = 'Comprovante') => {
    setUploadLoading(true);
    try {
      // 1. Upload da imagem para a subpasta CarControl_Data/Midia/Comprovantes no Google Drive (se configurado)
      const driveUpload = await uploadMediaToGoogleDrive('Comprovantes', resultBase64, filename, mimeType);

      const commaIdx = resultBase64.indexOf(',');
      const base64Data = commaIdx !== -1 ? resultBase64.substring(commaIdx + 1) : resultBase64;

      const googleKey = data.oficinaConfig?.geminiApiKey?.trim() || data.configuracoes?.carlosAI?.apiKey || (typeof process !== 'undefined' ? (process.env as Record<string, string | undefined>)?.VITE_GEMINI_API_KEY : undefined);
      const extracted = await analyzeReceiptImage(base64Data, mimeType, googleKey);

      if (extracted) {
        setDraft(prev => ({
          ...prev,
          ...extracted,
          amount: Number(extracted.amount || prev.amount || 0),
          date: extracted.date || prev.date || new Date().toISOString().split('T')[0],
          description: extracted.description || `Comprovante ${filename.replace(/\.[^/.]+$/, '')}`,
          contact: extracted.contact || prev.contact || '',
          type: extracted.type || prev.type || 'saida',
          paymentMethod: (extracted.paymentMethod as FormaPagamento) || prev.paymentMethod || 'PIX',
          comprovanteUrl: driveUpload.url || prev.comprovanteUrl
        }));
        if (driveUpload.isDriveHosted) {
          toast.success('Comprovante enviado para Midia/Comprovantes no Google Drive e lido por IA!');
        } else {
          toast.success('Comprovante lido e interpretado com sucesso!');
        }
        setStep('review');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Falha ao ler comprovante: ${msg}`);
    } finally {
      setUploadLoading(false);
    }
  };

  const handleFileChange = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione uma imagem válida (JPEG, PNG, WebP).');
      return;
    }

    setUploadLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const resultBase64 = reader.result as string;
        await processBase64Image(resultBase64, file.type || 'image/jpeg', file.name);
      };
      reader.onerror = () => {
        toast.error('Erro ao carregar arquivo de imagem.');
        setUploadLoading(false);
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error('Erro ao processar imagem.');
      setUploadLoading(false);
    }
  };

  // Analisa o texto (com IA ou motor de fallback local inteligente)
  const handleAnalyzeText = async () => {
    if (!inputText.trim()) {
      toast.error('Por favor, digite ou dite o seu lançamento antes de analisar.');
      return;
    }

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

      const favList = data.favorecidos && data.favorecidos.length > 0 ? data.favorecidos : (data.destinatarios || []);

      const result = await parseFinancialTextWithOS(
        inputText,
        effectiveConfig,
        data.planoContas || [],
        data.contasBancarias || [],
        data.ordensServico || [],
        data.clientes || [],
        data.carros || [],
        favList,
        data.usuarios || []
      );

      const defaultCategory = data.planoContas?.[0]?.codigo || '3.1.01';
      const defaultAccount = data.contasBancarias?.[0]?.id || 'acc_1';

      const contactName = (result.contact || '').trim();
      const isRegistered = contactName.length > 0 && clientesFornecedoresOptions.some(o => o.value.toLowerCase() === contactName.toLowerCase());

      const finalContact = contactName;
      const unreg = !isRegistered && contactName.length > 0 ? contactName : '';

      setUnregisteredContact(unreg);

      setDraft({
        type: result.type || 'saida',
        financialType: result.type || 'saida',
        amount: Number(result.amount) || 0,
        discount: result.discount,
        interest: result.interest,
        recurrent: result.recurrent,
        recurrenceFrequency: result.recurrenceFrequency,
        extractedChips: result.extractedChips,
        description: result.description || 'Lançamento via FIN',
        contact: finalContact,
        person: result.person || 'Administrador (Gerente)',
        categoryId: result.categoryId || '',
        toAccountId: result.toAccountId || defaultAccount,
        paymentMethod: result.paymentMethod || 'Boleto',
        date: result.date || new Date().toISOString().split('T')[0],
        installments: result.installments || 1,
        status: result.status || 'confirmado',
        osMatch: result.osMatch,
        tipo: (result.type === 'entrada' ? 'financeiro_receita' : 'financeiro_despesa'),
        missingFields: result.missingFields || [],
        isComplete: result.isComplete ?? true
      });

      if (result.osMatch) {
        setBaixaOSCheck(true);
      }

      setStep('review');
    } catch (err: unknown) {
      console.warn("Análise parcial no FIN:", err);
      const defaultAccount = data.contasBancarias?.[0]?.id || 'acc_1';
      setDraft(prev => ({
        ...prev,
        description: prev.description || inputText.slice(0, 70) || 'Lançamento via FIN',
        categoryId: prev.categoryId || '',
        toAccountId: prev.toAccountId || defaultAccount
      }));
      setStep('review');
    } finally {
      setLoading(false);
    }
  };

  // Exclusão de lançamento em modo de edição
  const handleDeleteRecord = () => {
    if (!confirm('Deseja realmente excluir este lançamento do fluxo de caixa?')) return;

    if (onDeleteRecord && activeRecord) {
      onDeleteRecord(activeRecord);
      onClose();
      return;
    }

    if (activeRecord) {
      setData(prev => {
        let updatedVendas = prev.vendas || [];
        let updatedDespesas = prev.despesas || [];
        let updatedMovs = prev.movimentacoesCaixa || [];

        if (activeRecord.sourceType === 'venda' && activeRecord.id) {
          updatedVendas = updatedVendas.filter(v => v.id !== activeRecord.id);
          updatedMovs = updatedMovs.filter(m => m.referencia !== activeRecord.id && m.id !== activeRecord.id);
        } else if (activeRecord.sourceType === 'despesa' && activeRecord.id) {
          updatedDespesas = updatedDespesas.filter(d => d.id !== activeRecord.id);
          updatedMovs = updatedMovs.filter(m => m.referencia !== activeRecord.id && m.id !== activeRecord.id);
        } else if (activeRecord.id) {
          updatedMovs = updatedMovs.filter(m => m.id !== activeRecord.id);
        }

        return {
          ...prev,
          vendas: updatedVendas,
          despesas: updatedDespesas,
          movimentacoesCaixa: updatedMovs,
        };
      });

      toast.success('Lançamento excluído com sucesso.');
      onClose();
    }
  };

  // Salva definitivamente o lançamento e dá baixa na OS se selecionado
  const handleSaveLaunch = () => {
    if (!draft.description || !draft.amount) {
      toast.error('Preencha a descrição e o valor do lançamento.');
      return;
    }

    if (isDuplicate && !bypassDuplicateWarning) {
      toast.error('Lançamento Duplicado Detectado! Por favor, marque a opção "Ignorar e Lançar Duplicado" para confirmar.');
      return;
    }

    if (isOverdraft && !bypassOverdraftWarning) {
      toast.error('Saldo Insuficiente (Overdraft)! Por favor, marque a opção "Autorizar Saldo Negativo" para confirmar.');
      return;
    }

    // Se for modo de edição de um registro existente
    if (activeRecord) {
      const isRealized = draft.status === 'confirmado';
      const formaPagto = mapPaymentMethod(draft.paymentMethod);
      const plano = (data.planoContas || []).find(p => p.codigo === draft.categoryId);
      const conta = (data.contasBancarias || []).find(c => c.id === draft.toAccountId);
      const effectiveAmount = Math.max(
        0.01,
        Number((Number(draft.amount) - (Number(draft.discount) || 0) + (Number(draft.interest) || 0)).toFixed(2))
      );

      setData(prev => {
        let updatedVendas = [...(prev.vendas || [])];
        let updatedDespesas = [...(prev.despesas || [])];
        let updatedMovs = [...(prev.movimentacoesCaixa || [])];
        const updatedContas = [...(prev.contasBancarias || [])];
        const updatedFavorecidos = [...(prev.favorecidos && prev.favorecidos.length > 0 ? prev.favorecidos : (prev.destinatarios || []))];

        // Atualização de favorecido
        const contactTrim = (draft.contact || '').trim();
        if (contactTrim) {
          const existingIdx = updatedFavorecidos.findIndex(
            f => f.nome?.toLowerCase() === contactTrim.toLowerCase()
          );
          if (existingIdx >= 0) {
            updatedFavorecidos[existingIdx] = {
              ...updatedFavorecidos[existingIdx],
              categoriaPadraoId: draft.categoryId || updatedFavorecidos[existingIdx].categoriaPadraoId,
              categoriaPadraoNome: plano?.nome || updatedFavorecidos[existingIdx].categoriaPadraoNome,
              formaPagamentoPadrao: draft.paymentMethod || updatedFavorecidos[existingIdx].formaPagamentoPadrao,
              contaBancariaPadraoId: draft.toAccountId || updatedFavorecidos[existingIdx].contaBancariaPadraoId,
              ultimoValor: effectiveAmount
            };
          }
        }

        if (activeRecord.sourceType === 'venda' && activeRecord.id) {
          updatedVendas = updatedVendas.map(v => {
            if (v.id === activeRecord.id) {
              return {
                ...v,
                valorTotal: effectiveAmount,
                dataVenda: draft.date,
                formaPagamento: formaPagto,
                status: isRealized ? 'paga' : 'pendente',
                clienteNome: draft.contact || v.clienteNome,
                observacoes: draft.description || v.observacoes,
                valorRecebido: isRealized ? effectiveAmount : 0
              };
            }
            return v;
          });

          updatedMovs = updatedMovs.map(m => {
            if (m.referencia === activeRecord.id || m.id === activeRecord.id) {
              return {
                ...m,
                valor: effectiveAmount,
                descricao: `Recebimento: ${draft.description}`,
                data: draft.date,
                tipo: 'entrada',
                status: isRealized ? 'realizado' : 'previsto',
                formaPagamento: formaPagto,
                banco: conta?.nome || 'Caixa',
                responsavel: draft.person,
                categoria: plano?.nome || 'Receitas de Serviços',
                contaId: draft.toAccountId
              };
            }
            return m;
          });
        } else if (activeRecord.sourceType === 'despesa' && activeRecord.id) {
          updatedDespesas = updatedDespesas.map(d => {
            if (d.id === activeRecord.id) {
              return {
                ...d,
                valor: effectiveAmount,
                descricao: draft.description,
                dataVencimento: draft.date,
                dataPagamento: isRealized ? draft.date : undefined,
                pago: isRealized,
                formaPagamento: formaPagto,
                categoria: draft.categoryId || plano?.codigo || '3.1.01',
                fornecedorId: draft.contact,
                contaId: draft.toAccountId
              };
            }
            return d;
          });

          updatedMovs = updatedMovs.map(m => {
            if (m.referencia === activeRecord.id || m.id === activeRecord.id) {
              return {
                ...m,
                valor: effectiveAmount,
                descricao: `Pagamento: ${draft.description}`,
                data: draft.date,
                tipo: 'saida',
                status: isRealized ? 'realizado' : 'previsto',
                formaPagamento: formaPagto,
                banco: conta?.nome || 'Caixa',
                responsavel: draft.person,
                categoria: plano?.nome || 'Despesas Gerais',
                contaId: draft.toAccountId
              };
            }
            return m;
          });
        } else if (activeRecord.id) {
          const tipoFinal = draft.type === 'entrada' ? 'entrada' : draft.type === 'saida' ? 'saida' : 'transferencia';
          const existsInMov = updatedMovs.some(m => m.id === activeRecord.id);
          if (existsInMov) {
            updatedMovs = updatedMovs.map(m => {
              if (m.id === activeRecord.id) {
                return {
                  ...m,
                  valor: effectiveAmount,
                  descricao: draft.description,
                  data: draft.date,
                  tipo: tipoFinal,
                  status: isRealized ? 'realizado' : 'previsto',
                  formaPagamento: formaPagto,
                  banco: conta?.nome || 'Caixa',
                  responsavel: draft.person,
                  categoria: plano?.nome || draft.categoryId || 'Geral',
                  contaId: draft.toAccountId
                };
              }
              return m;
            });
          } else {
            const newMov = {
              id: activeRecord.id || crypto.randomUUID(),
              tipo: tipoFinal as 'entrada' | 'saida' | 'transferencia',
              status: (isRealized ? 'realizado' : 'previsto') as 'realizado' | 'previsto',
              descricao: draft.description,
              valor: effectiveAmount,
              data: draft.date,
              formaPagamento: formaPagto,
              banco: conta?.nome || 'Caixa',
              categoria: plano?.nome || draft.categoryId || 'Geral',
              responsavel: draft.contact || draft.person,
              contaId: draft.toAccountId
            };
            updatedMovs = [newMov, ...updatedMovs];
          }
        }

        return {
          ...prev,
          vendas: updatedVendas,
          despesas: updatedDespesas,
          movimentacoesCaixa: updatedMovs,
          contasBancarias: updatedContas,
          favorecidos: updatedFavorecidos,
          destinatarios: updatedFavorecidos
        };
      });

      toast.success('Lançamento atualizado com sucesso!');
      onClose();
      return;
    }

    const launchId = crypto.randomUUID();
    const isPago = draft.status === 'confirmado';
    const formaPagto = mapPaymentMethod(draft.paymentMethod);
    const plano = (data.planoContas || []).find(p => p.codigo === draft.categoryId);
    const conta = (data.contasBancarias || []).find(c => c.id === draft.toAccountId);
    const effectiveAmount = Math.max(
      0.01,
      Number((Number(draft.amount) - (Number(draft.discount) || 0) + (Number(draft.interest) || 0)).toFixed(2))
    );

    setData(prev => {
      let updatedDespesas = prev.despesas || [];
      let updatedVendas = prev.vendas || [];
      let updatedMovimentacoes = prev.movimentacoesCaixa || [];
      let updatedContas = prev.contasBancarias || [];
      let updatedOS = prev.ordensServico || [];
      let updatedFavorecidos = [...(prev.favorecidos && prev.favorecidos.length > 0 ? prev.favorecidos : (prev.destinatarios || []))];

      // Cadastro e Aprendizado automático de Favorecido: Salva produto/serviço e histórico
      const contactTrim = (draft.contact || '').trim();
      if (contactTrim) {
        const existingIdx = updatedFavorecidos.findIndex(
          f => f.nome?.toLowerCase() === contactTrim.toLowerCase()
        );

        const novoHistoricoItem: FavorecidoPagamentoHistorico = {
          id: crypto.randomUUID(),
          data: draft.date,
          descricao: draft.description,
          valor: effectiveAmount,
          categoriaId: draft.categoryId,
          categoriaNome: plano?.nome,
          formaPagamento: draft.paymentMethod,
          contaId: draft.toAccountId
        };

        if (existingIdx >= 0) {
          const existing = updatedFavorecidos[existingIdx];
          const existingProds = existing.produtosServicos || [];
          const shouldAddProd = draft.description && !existingProds.some(p => p.toLowerCase() === draft.description.toLowerCase());
          const newProds = shouldAddProd ? [...existingProds, draft.description] : existingProds;

          updatedFavorecidos[existingIdx] = {
            ...existing,
            produtosServicos: newProds,
            categoriaPadraoId: draft.categoryId || existing.categoriaPadraoId,
            categoriaPadraoNome: plano?.nome || existing.categoriaPadraoNome,
            formaPagamentoPadrao: draft.paymentMethod || existing.formaPagamentoPadrao,
            contaBancariaPadraoId: draft.toAccountId || existing.contaBancariaPadraoId,
            ultimoValor: effectiveAmount,
            historicoPagamentos: [novoHistoricoItem, ...(existing.historicoPagamentos || [])]
          };
        } else {
          const novoFavorecido: Favorecido = {
            id: crypto.randomUUID(),
            nome: contactTrim,
            categoria: plano?.nome || (draft.type === 'saida' ? 'Despesas Operacionais' : 'Outros'),
            produtosServicos: [draft.description],
            categoriaPadraoId: draft.categoryId,
            categoriaPadraoNome: plano?.nome,
            formaPagamentoPadrao: draft.paymentMethod,
            contaBancariaPadraoId: draft.toAccountId,
            ultimoValor: effectiveAmount,
            historicoPagamentos: [novoHistoricoItem],
            criadoEm: new Date().toISOString()
          };
          updatedFavorecidos = [novoFavorecido, ...updatedFavorecidos];
        }
      }

      if (draft.type === 'saida') {
        const totalInst = Number(draft.installments) || 1;
        const isRecurrent = Boolean(draft.recurrent);

        if (isRecurrent) {
          // Recorrência: gera até o fim do ano atual
          const totalMonths = getMonthsUntilYearEnd(draft.date);
          for (let i = 0; i < totalMonths; i++) {
            const instId = i === 0 ? launchId : crypto.randomUUID();
            const instDateStr = addMonthsToDate(draft.date, i);
            const isInstPago = i === 0 ? isPago : false;

            const novaDespesa: Despesa = {
              id: instId,
              descricao: `${draft.description}`,
              valor: effectiveAmount,
              categoria: draft.categoryId || plano?.codigo || '3.1.01',
              dataVencimento: instDateStr,
              dataPagamento: isInstPago ? instDateStr : undefined,
              pago: isInstPago,
              formaPagamento: formaPagto,
              contaId: draft.toAccountId,
              fornecedorId: draft.contact,
              isRecurring: true,
              recurrentPeriod: draft.recurrenceFrequency || 'mensal',
              recurrentGroupId: launchId
            };
            updatedDespesas = [novaDespesa, ...updatedDespesas];

            if (isInstPago) {
              updatedMovimentacoes = [
                {
                  id: crypto.randomUUID(),
                  tipo: 'saida',
                  status: 'realizado',
                  descricao: `Pagamento: ${draft.description}`,
                  valor: effectiveAmount,
                  data: instDateStr,
                  formaPagamento: formaPagto,
                  banco: conta?.nome || 'Caixa',
                  responsavel: draft.person,
                  categoria: plano?.nome || 'Despesas Gerais',
                  referencia: instId,
                  contaId: draft.toAccountId,
                  isRecurring: true,
                  recurrentGroupId: launchId
                },
                ...updatedMovimentacoes
              ];

              updatedContas = updatedContas.map(acc => {
                if (acc.id === draft.toAccountId) {
                  return { ...acc, saldo: (acc.saldo || 0) - effectiveAmount };
                }
                return acc;
              });
            }
          }
        } else if (totalInst > 1) {
          // Parcelamento (ex: 6 parcelas)
          const baseAmount = effectiveAmount;
          const instAmount = Math.floor((baseAmount / totalInst) * 100) / 100;
          const remainder = Number((baseAmount - (instAmount * totalInst)).toFixed(2));

          for (let i = 0; i < totalInst; i++) {
            const instId = i === 0 ? launchId : crypto.randomUUID();
            const value = i === totalInst - 1 ? Number((instAmount + remainder).toFixed(2)) : instAmount;
            const instDateStr = addMonthsToDate(draft.date, i);
            const isInstPago = i === 0 ? isPago : false;

            const novaDespesa: Despesa = {
              id: instId,
              descricao: `${draft.description} (${i + 1}/${totalInst})`,
              valor: value,
              categoria: draft.categoryId || plano?.codigo || '3.1.01',
              dataVencimento: instDateStr,
              dataPagamento: isInstPago ? instDateStr : undefined,
              pago: isInstPago,
              formaPagamento: formaPagto,
              contaId: draft.toAccountId,
              fornecedorId: draft.contact,
              parcelaAtual: i + 1,
              totalParcelas: totalInst
            };
            updatedDespesas = [novaDespesa, ...updatedDespesas];

            if (isInstPago) {
              updatedMovimentacoes = [
                {
                  id: crypto.randomUUID(),
                  tipo: 'saida',
                  status: 'realizado',
                  descricao: `Pagamento: ${draft.description} (${i + 1}/${totalInst})`,
                  valor: value,
                  data: instDateStr,
                  formaPagamento: formaPagto,
                  banco: conta?.nome || 'Caixa',
                  responsavel: draft.person,
                  categoria: plano?.nome || 'Despesas Gerais',
                  referencia: instId,
                  contaId: draft.toAccountId,
                  parcelaAtual: i + 1,
                  totalParcelas: totalInst
                },
                ...updatedMovimentacoes
              ];

              updatedContas = updatedContas.map(acc => {
                if (acc.id === draft.toAccountId) {
                  return { ...acc, saldo: (acc.saldo || 0) - value };
                }
                return acc;
              });
            }
          }
        } else {
          // Lançamento único (À Vista)
          const novaDespesa: Despesa = {
            id: launchId,
            descricao: draft.description,
            valor: effectiveAmount,
            categoria: draft.categoryId || plano?.codigo || '3.1.01',
            dataVencimento: draft.date,
            dataPagamento: isPago ? draft.date : undefined,
            pago: isPago,
            formaPagamento: formaPagto,
            contaId: draft.toAccountId,
            fornecedorId: draft.contact
          };
          updatedDespesas = [novaDespesa, ...updatedDespesas];

          if (isPago) {
            updatedMovimentacoes = [
              {
                id: crypto.randomUUID(),
                tipo: 'saida',
                status: 'realizado',
                descricao: `Pagamento: ${draft.description}`,
                valor: effectiveAmount,
                data: draft.date,
                formaPagamento: formaPagto,
                banco: conta?.nome || 'Caixa',
                responsavel: draft.person,
                categoria: plano?.nome || 'Despesas Gerais',
                referencia: launchId,
                contaId: draft.toAccountId
              },
              ...updatedMovimentacoes
            ];

            updatedContas = updatedContas.map(acc => {
              if (acc.id === draft.toAccountId) {
                return { ...acc, saldo: (acc.saldo || 0) - effectiveAmount };
              }
              return acc;
            });
          }
        }
      } else if (draft.type === 'entrada') {
        const totalInst = Number(draft.installments) || 1;
        const isRecurrent = Boolean(draft.recurrent);

        if (isRecurrent) {
          const totalMonths = getMonthsUntilYearEnd(draft.date);
          for (let i = 0; i < totalMonths; i++) {
            const instId = i === 0 ? launchId : crypto.randomUUID();
            const instDateStr = addMonthsToDate(draft.date, i);
            const isInstPago = i === 0 ? isPago : false;

            const novaVenda: Venda = {
              id: instId,
              tipo: draft.osMatch ? 'ordem_servico' : 'balcao',
              status: isInstPago ? 'paga' : 'pendente',
              ordemServicoId: draft.osMatch?.osId,
              itens: [
                {
                  id: crypto.randomUUID(),
                  descricao: `${draft.description}`,
                  quantidade: 1,
                  valorUnitario: effectiveAmount,
                  tipo: 'servico'
                }
              ],
              valorTotal: effectiveAmount,
              desconto: 0,
              formaPagamento: formaPagto,
              dataVenda: instDateStr,
              valorRecebido: isInstPago ? effectiveAmount : 0
            };
            updatedVendas = [novaVenda, ...updatedVendas];

            if (isInstPago) {
              updatedMovimentacoes = [
                {
                  id: crypto.randomUUID(),
                  tipo: 'entrada',
                  status: 'realizado',
                  descricao: `Recebimento: ${draft.description}`,
                  valor: effectiveAmount,
                  data: instDateStr,
                  formaPagamento: formaPagto,
                  banco: conta?.nome || 'Caixa',
                  responsavel: draft.person,
                  categoria: plano?.nome || 'Receitas de Serviços',
                  referencia: instId,
                  contaId: draft.toAccountId,
                  isRecurring: true,
                  recurrentGroupId: launchId
                },
                ...updatedMovimentacoes
              ];

              updatedContas = updatedContas.map(acc => {
                if (acc.id === draft.toAccountId) {
                  return { ...acc, saldo: (acc.saldo || 0) + effectiveAmount };
                }
                return acc;
              });
            }
          }
        } else if (totalInst > 1) {
          const baseAmount = effectiveAmount;
          const instAmount = Math.floor((baseAmount / totalInst) * 100) / 100;
          const remainder = Number((baseAmount - (instAmount * totalInst)).toFixed(2));

          for (let i = 0; i < totalInst; i++) {
            const instId = i === 0 ? launchId : crypto.randomUUID();
            const value = i === totalInst - 1 ? Number((instAmount + remainder).toFixed(2)) : instAmount;
            const instDateStr = addMonthsToDate(draft.date, i);
            const isInstPago = i === 0 ? isPago : false;

            const novaVenda: Venda = {
              id: instId,
              tipo: draft.osMatch ? 'ordem_servico' : 'balcao',
              status: isInstPago ? 'paga' : 'pendente',
              ordemServicoId: draft.osMatch?.osId,
              itens: [
                {
                  id: crypto.randomUUID(),
                  descricao: `${draft.description} (${i + 1}/${totalInst})`,
                  quantidade: 1,
                  valorUnitario: value,
                  tipo: 'servico'
                }
              ],
              valorTotal: value,
              desconto: 0,
              formaPagamento: formaPagto,
              dataVenda: instDateStr,
              valorRecebido: isInstPago ? value : 0,
              parcelas: totalInst
            };
            updatedVendas = [novaVenda, ...updatedVendas];

            if (isInstPago) {
              updatedMovimentacoes = [
                {
                  id: crypto.randomUUID(),
                  tipo: 'entrada',
                  status: 'realizado',
                  descricao: `Recebimento: ${draft.description} (${i + 1}/${totalInst})`,
                  valor: value,
                  data: instDateStr,
                  formaPagamento: formaPagto,
                  banco: conta?.nome || 'Caixa',
                  responsavel: draft.person,
                  categoria: plano?.nome || 'Receitas de Serviços',
                  referencia: instId,
                  contaId: draft.toAccountId,
                  parcelaAtual: i + 1,
                  totalParcelas: totalInst
                },
                ...updatedMovimentacoes
              ];

              updatedContas = updatedContas.map(acc => {
                if (acc.id === draft.toAccountId) {
                  return { ...acc, saldo: (acc.saldo || 0) + value };
                }
                return acc;
              });
            }
          }
        } else {
          const novaVenda: Venda = {
            id: launchId,
            tipo: draft.osMatch ? 'ordem_servico' : 'balcao',
            status: isPago ? 'paga' : 'pendente',
            ordemServicoId: draft.osMatch?.osId,
            itens: [
              {
                id: crypto.randomUUID(),
                descricao: draft.description,
                quantidade: 1,
                valorUnitario: effectiveAmount,
                tipo: 'servico'
              }
            ],
            valorTotal: effectiveAmount,
            desconto: Number(draft.discount) || 0,
            formaPagamento: formaPagto,
            dataVenda: draft.date,
            valorRecebido: isPago ? effectiveAmount : 0
          };
          updatedVendas = [novaVenda, ...updatedVendas];

          if (isPago) {
            updatedMovimentacoes = [
              {
                id: crypto.randomUUID(),
                tipo: 'entrada',
                status: 'realizado',
                descricao: `Recebimento: ${draft.description}`,
                valor: effectiveAmount,
                data: draft.date,
                formaPagamento: formaPagto,
                banco: conta?.nome || 'Caixa',
                responsavel: draft.person,
                categoria: plano?.nome || 'Receitas de Serviços',
                referencia: launchId,
                contaId: draft.toAccountId
              },
              ...updatedMovimentacoes
            ];

            updatedContas = updatedContas.map(acc => {
              if (acc.id === draft.toAccountId) {
                return { ...acc, saldo: (acc.saldo || 0) + effectiveAmount };
              }
              return acc;
            });
          }
        }
      } else {
        // Transferência
        updatedMovimentacoes = [
          {
            id: crypto.randomUUID(),
            tipo: 'transferencia',
            status: 'realizado',
            descricao: `Transferência: ${draft.description}`,
            valor: Number(draft.amount),
            data: draft.date,
            formaPagamento: formaPagto,
            banco: conta?.nome || 'Caixa',
            responsavel: draft.person,
            referencia: launchId,
            contaId: draft.toAccountId
          },
          ...updatedMovimentacoes
        ];
      }

      // Se houver vínculo com OS e baixa ativada
      if (draft.osMatch && baixaOSCheck && draft.osMatch.osId) {
        updatedOS = updatedOS.map(os => {
          if (os.id === draft.osMatch?.osId) {
            return {
              ...os,
              statusId: 'concluido',
              dataConclusao: draft.date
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
        ordensServico: updatedOS,
        favorecidos: updatedFavorecidos,
        destinatarios: updatedFavorecidos
      };
    });

    toast.success(`Lançamento de R$ ${Number(draft.amount).toFixed(2)} registrado com sucesso!`);
    setStep('success');
  };

  const handleNewLaunch = () => {
    setInputText('');
    setDraft({
      type: defaultType,
      amount: 0,
      description: '',
      contact: '',
      person: 'Administrador (Gerente)',
      categoryId: '',
      toAccountId: data.contasBancarias?.[0]?.id || 'acc_1',
      paymentMethod: 'Boleto',
      date: new Date().toISOString().split('T')[0],
      installments: 1,
      status: 'confirmado'
    });
    setStep('input');
  };

  const contactTrim = (draft.contact || '').trim();
  const isNewContact = contactTrim.length > 0 && !clientesFornecedoresOptions.some(o => o.value.toLowerCase() === contactTrim.toLowerCase());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      
      {/* Modal Rápido de Cadastro de Favorecido */}
      <QuickFavorecidoModal
        isOpen={quickModalOpen}
        onClose={() => setQuickModalOpen(false)}
        initialNome={quickModalNome || unregisteredContact || contactTrim}
        onConfirm={(novoFav) => {
          setData(prev => {
            const list = prev.favorecidos && prev.favorecidos.length > 0 ? prev.favorecidos : (prev.destinatarios || []);
            const updated = [novoFav, ...list];
            return {
              ...prev,
              favorecidos: updated,
              destinatarios: updated
            };
          });
          setDraft(d => ({ ...d, contact: novoFav.nome }));
          setUnregisteredContact('');
        }}
      />
      
      {/* MODAL 1: FIN - ENTRADA DE TEXTO / ÁUDIO IA */}
      {step === 'input' && (
        <div className="w-full max-w-lg max-h-[90vh] bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
          
          {/* Header Superior */}
          <div className="px-6 py-4 bg-muted/40 border-b border-border flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-primary/10 text-primary rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">{title}</h2>
                <p className="text-[11px] text-muted-foreground">Fale ou digite para classificar contas, água (SAAE), luz e OSs</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {/* Caixa de Texto do Prompt */}
            <div className="relative bg-secondary/50 border border-border rounded-2xl p-4 focus-within:ring-2 focus-within:ring-primary/40 transition-all">
              <textarea
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                placeholder="Ex: Paguei 120 da conta de água no boleto hoje..."
                className="w-full h-28 bg-transparent text-foreground placeholder:text-muted-foreground/60 text-sm font-medium focus:outline-none resize-none"
              />

              {/* Botão Flutuante do Microfone */}
              <button
                type="button"
                onClick={startSpeechRecognition}
                className={`absolute bottom-3 right-3 p-3 rounded-full transition-all duration-300 shadow-md ${
                  isListening
                    ? 'bg-status-danger text-white animate-pulse ring-4 ring-status-danger/30'
                    : 'bg-card border border-border text-primary hover:bg-primary/10'
                }`}
                title={isListening ? 'Parar gravação' : 'Ditar áudio'}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
              <span className="flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-primary" /> Reconhece água (SAAE), luz, OSs, contas e categorias
              </span>
              <span className="font-semibold text-primary/80">Voz & Texto</span>
            </div>

            {/* Exemplos Rápidos Clicáveis / Testes Ágeis */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase text-muted-foreground tracking-wider">
                <Zap className="w-3 h-3 text-amber-500" />
                <span>Testes Rápidos / Modelos Prontos</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInputText("retirei 500 reais para o dono no pix do banco Cora")}
                  className="text-left p-2.5 bg-secondary/30 hover:bg-secondary/70 border border-border/60 rounded-xl text-[11px] text-muted-foreground hover:text-foreground transition-colors group"
                >
                  <div className="font-semibold text-foreground flex items-center gap-1 group-hover:text-purple-500">
                    👑 Retirada (Pró-labore)
                  </div>
                  <div className="text-[10px] opacity-75 truncate">retirei 500 para o dono no Cora</div>
                </button>

                <button
                  type="button"
                  onClick={() => setInputText("Comprei peças para o carro placa ...... para a VR no valor de R 1000 do banco Nu para o banco Cora por Pix")}
                  className="text-left p-2.5 bg-secondary/30 hover:bg-secondary/70 border border-border/60 rounded-xl text-[11px] text-muted-foreground hover:text-foreground transition-colors group"
                >
                  <div className="font-semibold text-foreground flex items-center gap-1 group-hover:text-primary">
                    📦 Compra de Peças
                  </div>
                  <div className="text-[10px] opacity-75 truncate">Comprei peças VR 1000 Nu para Cora</div>
                </button>

                <button
                  type="button"
                  onClick={() => setInputText("Paguei a conta de Água SAAE no valor de R 600 do cliente Tiago pelo pix do banco Nu")}
                  className="text-left p-2.5 bg-secondary/30 hover:bg-secondary/70 border border-border/60 rounded-xl text-[11px] text-muted-foreground hover:text-foreground transition-colors group"
                >
                  <div className="font-semibold text-foreground flex items-center gap-1 group-hover:text-primary">
                    💧 Pagamentos
                  </div>
                  <div className="text-[10px] opacity-75 truncate">Paguei Água SAAE 600 Tiago Nu</div>
                </button>

                <button
                  type="button"
                  onClick={() => setInputText("dia 01/08 paguei 450 de peças no AutoPeças no cartão")}
                  className="text-left p-2.5 bg-secondary/30 hover:bg-secondary/70 border border-border/60 rounded-xl text-[11px] text-muted-foreground hover:text-foreground transition-colors group"
                >
                  <div className="font-semibold text-foreground flex items-center gap-1 group-hover:text-amber-500">
                    📅 Data Específica
                  </div>
                  <div className="text-[10px] opacity-75 truncate">dia 01/08 paguei 450 peças...</div>
                </button>
              </div>
            </div>

            {/* Pilar 4: Leitor de Comprovantes com Tirar Foto na Hora + Drag & Drop (OCR por IA) */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-3.5 flex flex-col items-center justify-center gap-2.5 transition-all ${
                isDragging
                  ? 'border-primary bg-primary/10 scale-[1.01]'
                  : 'border-border bg-secondary/20 hover:bg-secondary/30'
              }`}
            >
              {/* Input para seleção de arquivos em disco */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={e => e.target.files && handleFileChange(e.target.files[0])}
                accept="image/*"
                className="hidden"
              />
              {/* Input nativo de captura direta da câmera móvel */}
              <input
                type="file"
                ref={cameraInputRef}
                onChange={e => e.target.files && handleFileChange(e.target.files[0])}
                accept="image/*"
                capture="environment"
                className="hidden"
              />

              {uploadLoading ? (
                <div className="flex flex-col items-center gap-1.5 py-2 text-center">
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                  <p className="text-xs font-bold text-foreground animate-pulse">Lendo e interpretando comprovante...</p>
                  <p className="text-[10px] text-muted-foreground">O Carlos IA está extraindo valores, datas e destinatários</p>
                </div>
              ) : (
                <>
                  <div className="text-center space-y-0.5">
                    <p className="text-xs font-bold text-foreground flex items-center justify-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      Leitor Inteligente de Comprovantes por IA
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {isDragging ? 'Solte para importar comprovante' : 'Tire foto do PIX/Recibo ou anexe um arquivo para leitura OCR instantânea'}
                    </p>
                  </div>

                  {/* Botões de Ação Rápida */}
                  <div className="flex items-center gap-2 w-full max-w-sm pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowCameraViewfinder(true);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
                      title="Abrir câmera ao vivo para tirar foto do comprovante"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Tirar Foto Agora</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-card border border-border hover:bg-secondary text-foreground font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer"
                      title="Escolher arquivo do dispositivo ou arrastar"
                    >
                      <Upload className="w-4 h-4 text-primary" />
                      <span>Anexar Arquivo</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Modal de Visor da Câmera (Live Viewfinder fallback) */}
            {showCameraViewfinder && (
              <CameraViewfinder
                onCapture={(base64) => {
                  setShowCameraViewfinder(false);
                  processBase64Image(base64, 'image/jpeg', 'Foto_Comprovante.jpg');
                }}
                onClose={() => setShowCameraViewfinder(false)}
              />
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep('review')}
                className="py-3 px-4 bg-secondary text-foreground font-bold rounded-2xl text-xs hover:bg-secondary/80 transition-colors"
              >
                Preencher Manual
              </button>
              <button
                onClick={handleAnalyzeText}
                disabled={loading || !inputText.trim()}
                className="flex-1 py-3.5 bg-primary text-primary-foreground font-bold rounded-2xl text-sm flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-50 hover:bg-primary/90"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Analisando Lançamento...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> ANALISAR LANÇAMENTO
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: REVISAR / LANÇAR CONTA (CARD FIN) */}
      {step === 'review' && (
        <div className="w-full max-w-xl bg-card border border-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
          
          {/* Header */}
          <div className="px-6 py-4 bg-muted/40 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-primary/10 text-primary rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {isEditMode ? 'Editar Lançamento (FIN)' : 'Lançar Conta (FIN)'}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {isEditMode 
                    ? 'Alterar classificação contábil, valores, forma de pagamento e favorecido' 
                    : 'Classificação financeira, favorecido e centro de custo'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!isEditMode && (
                <button
                  type="button"
                  onClick={() => setStep('input')}
                  className="p-1.5 rounded-lg bg-secondary hover:bg-primary/10 hover:text-primary text-muted-foreground transition-colors text-xs font-bold flex items-center gap-1"
                  title="Ditar por voz ou usar IA"
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span className="hidden sm:inline">Usar IA / Voz</span>
                </button>
              )}
              <button 
                onClick={onClose}
                className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto scrollbar-thin">
            
            {/* Toggle Tipo: Saída / Entrada / Transferir */}
            <div className="flex bg-secondary p-1 rounded-2xl gap-1">
              {[
                { key: 'saida', label: 'SAÍDA (DESPESA)', icon: ArrowDownLeft },
                { key: 'entrada', label: 'ENTRADA (RECEITA)', icon: ArrowUpRight },
                { key: 'transferencia', label: 'TRANSFERIR', icon: ArrowRightLeft }
              ].map(t => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    const newType = t.key as 'saida' | 'entrada' | 'transferencia';
                    setDraft({
                      ...draft,
                      type: newType,
                      categoryId: '',
                      categoryLabel: ''
                    });
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                    draft.type === t.key 
                      ? 'bg-card text-foreground shadow-sm' 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <t.icon className={`w-3.5 h-3.5 ${
                    t.key === 'saida' ? 'text-rose-500' :
                    t.key === 'entrada' ? 'text-emerald-500' : 'text-primary'
                  }`} />
                  {t.label}
                </button>
              ))}
            </div>

            {/* Chips Visuais de Extração da IA */}
            {((draft.extractedChips && draft.extractedChips.length > 0) || draft.date || draft.amount > 0) && (
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase text-primary tracking-wider">
                    <Sparkles className="w-3 h-3 text-primary animate-pulse" />
                    <span>Dados Extraídos pela IA</span>
                  </div>
                  <span className="text-[10px] font-semibold text-muted-foreground">Pronto para salvar</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draft.date && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background/80 border border-border text-[11px] font-semibold text-foreground">
                      <CalendarIcon className="w-3 h-3 text-primary" />
                      {draft.date.split('-').reverse().join('/')}
                    </span>
                  )}
                  {draft.amount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background/80 border border-border text-[11px] font-bold text-foreground">
                      <DollarSign className="w-3 h-3 text-emerald-500" />
                      R$ {draft.amount.toFixed(2)}
                    </span>
                  )}
                  {draft.contact && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background/80 border border-border text-[11px] font-semibold text-foreground">
                      <User className="w-3 h-3 text-blue-500" />
                      {draft.contact}
                    </span>
                  )}
                  {draft.paymentMethod && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background/80 border border-border text-[11px] font-semibold text-foreground">
                      <CreditCard className="w-3 h-3 text-violet-500" />
                      {draft.paymentMethod} {draft.installments && draft.installments > 1 ? `(${draft.installments}x)` : ''}
                    </span>
                  )}
                  {(draft.discount || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      <Percent className="w-3 h-3" />
                      Desc: R$ {draft.discount?.toFixed(2)}
                    </span>
                  )}
                  {(draft.interest || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                      <TrendingUp className="w-3 h-3" />
                      Juros: R$ {draft.interest?.toFixed(2)}
                    </span>
                  )}
                  {draft.recurrent && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      <Repeat className="w-3 h-3" />
                      Fixo ({draft.recurrenceFrequency || 'mensal'})
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Display do Valor em R$ e Cálculo Líquido */}
            <div className="space-y-1.5">
              <div className="bg-secondary/30 border border-border rounded-2xl p-4 flex items-center justify-between">
                <span className="text-2xl font-black text-foreground">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={draft.amount || ''}
                  onChange={e => setDraft({ ...draft, amount: Number(e.target.value) })}
                  className="text-3xl font-black font-mono text-right bg-transparent text-foreground focus:outline-none w-full ml-2"
                  placeholder="0.00"
                />
              </div>

              {/* Demonstrativo Líquido se houver desconto ou juros */}
              {((draft.discount || 0) > 0 || (draft.interest || 0) > 0) && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-secondary/50 border border-border/60 rounded-xl text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>Base: <strong>R$ {(draft.amount || 0).toFixed(2)}</strong></span>
                    {(draft.discount || 0) > 0 && <span className="text-emerald-500">- R$ {(draft.discount || 0).toFixed(2)} (Desc)</span>}
                    {(draft.interest || 0) > 0 && <span className="text-rose-500">+ R$ {(draft.interest || 0).toFixed(2)} (Juros)</span>}
                  </div>
                  <div className="font-bold text-foreground font-mono">
                    Líquido: <span className="text-primary font-black">R$ {Math.max(0, (draft.amount || 0) - (draft.discount || 0) + (draft.interest || 0)).toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Banner de Vínculo com OS (Baixa Automática) */}
            {draft.osMatch && (
              <div className="p-4 bg-primary/10 border border-primary/30 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Car className="w-5 h-5 text-primary" />
                    <span className="text-xs font-black text-foreground uppercase">
                      Vínculo com OS #{draft.osMatch.numero} ({draft.osMatch.placa})
                    </span>
                  </div>
                  <span className="text-xs font-bold font-mono text-primary">
                    OS: R$ {draft.osMatch.valorOS.toFixed(2)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Cliente: <strong className="text-foreground">{draft.osMatch.clienteNome}</strong>
                </p>
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={baixaOSCheck}
                    onChange={e => setBaixaOSCheck(e.target.checked)}
                    className="w-4 h-4 rounded text-primary focus:ring-primary"
                  />
                  <span className="text-xs font-bold text-foreground">
                    Dar baixa automática nesta OS e marcar como Finalizada
                  </span>
                </label>
              </div>
            )}

            {/* Pilar 1: Alerta de Duplicidade Inteligente */}
            {isDuplicate && (
              <div className={`p-4 rounded-2xl space-y-2 border transition-all ${
                bypassDuplicateWarning 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
              }`}>
                <div className="flex items-start gap-2.5">
                  <div className={`p-1 rounded-lg mt-0.5 ${
                    bypassDuplicateWarning ? 'bg-emerald-500/20 text-emerald-500' : 'bg-amber-500/20 text-amber-500'
                  }`}>
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-xs font-black uppercase tracking-wider">
                      {bypassDuplicateWarning ? 'Duplicidade Ignorada' : 'Lançamento Duplicado Detectado'}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {bypassDuplicateWarning 
                        ? `Você optou por ignorar o alerta de duplicidade para o valor de R$ ${Number(draft.amount || 0).toFixed(2)}.`
                        : `Já existe outro lançamento no sistema com o mesmo valor de R$ ${Number(draft.amount || 0).toFixed(2)} nesta mesma data.`
                      }
                    </p>
                  </div>
                </div>
                {!bypassDuplicateWarning && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setBypassDuplicateWarning(true)}
                      className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 hover:text-amber-500 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 rounded-lg border border-amber-500/20 transition-all"
                    >
                      Ignorar e Lançar Duplicado
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Pilar 2: Alerta de Fluxo e Proteção de Caixa (Overdraft) */}
            {isOverdraft && (
              <div className={`p-4 rounded-2xl space-y-2 border transition-all ${
                bypassOverdraftWarning 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}>
                <div className="flex items-start gap-2.5">
                  <div className={`p-1 rounded-lg mt-0.5 ${
                    bypassOverdraftWarning ? 'bg-emerald-500/20 text-emerald-500' : 'bg-rose-500/20 text-rose-500'
                  }`}>
                    <X className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-xs font-black uppercase tracking-wider">
                      {bypassOverdraftWarning ? 'Estouro de Caixa Autorizado' : 'Saldo Insuficiente (Overdraft)'}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {bypassOverdraftWarning 
                        ? `Você autorizou que a conta ${selectedAccount?.nome} opere com saldo negativo.`
                        : `O valor de R$ ${Number(draft.amount || 0).toFixed(2)} excede o saldo atual da conta ${selectedAccount?.nome} (R$ ${(selectedAccount?.saldo || 0).toFixed(2)}).`
                      }
                    </p>
                  </div>
                </div>
                {!bypassOverdraftWarning && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setBypassOverdraftWarning(true)}
                      className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 hover:text-rose-500 bg-rose-500/15 hover:bg-rose-500/25 px-2.5 py-1 rounded-lg border border-rose-500/20 transition-all"
                    >
                      Autorizar Saldo Negativo
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Formulário de Campos */}
            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                  DESCRIÇÃO (O QUE FOI?)
                </label>
                <input
                  type="text"
                  value={draft.description}
                  onChange={e => handleDescriptionChange(e.target.value)}
                  placeholder="Ex: Conta de Água, Internet, Almoço da Equipe, Peças..."
                  className="w-full p-3 bg-secondary border border-border rounded-xl text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-black uppercase text-muted-foreground">
                      FAVORECIDO / FORNECEDOR / CLIENTE
                    </label>
                    {(unregisteredContact || isNewContact) && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickModalNome(unregisteredContact || contactTrim);
                          setQuickModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30 transition-colors"
                        title={`Cadastrar dados de ${unregisteredContact || contactTrim}`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>+ Cadastrar {unregisteredContact || contactTrim}</span>
                      </button>
                    )}
                  </div>
                  <SearchableCombobox
                    options={clientesFornecedoresOptions}
                    value={draft.contact || ''}
                    onChange={handleSelectContact}
                    onQuickAdd={nome => {
                      setQuickModalNome(nome);
                      setQuickModalOpen(true);
                    }}
                    placeholder="Buscar Favorecido (SAAE, Light, etc)..."
                    allowCustom={true}
                    customBadgeText="Novo Favorecido"
                    customSubtext="Será cadastrado e vinculado automaticamente"
                    quickAddLabel="+ Cadastrar Favorecido"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    RESPONSÁVEL
                  </label>
                  <select
                    value={draft.person || 'Administrador (Gerente)'}
                    onChange={e => setDraft({ ...draft, person: e.target.value })}
                    className="w-full p-3 bg-secondary border border-border rounded-xl text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                  >
                    <option value="Administrador (Gerente)">Administrador (Gerente)</option>
                    <option value="Atendente Balcão">Atendente Balcão</option>
                    <option value="Mecânico Chefe">Mecânico Chefe</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                  CATEGORIA (PLANO DE CONTAS) — DIGITE PARA BUSCAR
                </label>
                <SearchableCombobox
                  options={categoriasOptions}
                  value={draft.categoryId}
                  onChange={val => {
                    const cat = data.planoContas.find(c => c.codigo === val);
                    setDraft({ ...draft, categoryId: val, categoryLabel: cat?.nome || val });
                  }}
                  placeholder="Digitar código ou nome da categoria..."
                  allowCustom={true}
                  customBadgeText="Personalizado"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    CONTA BANCÁRIA
                  </label>
                  <SearchableCombobox
                    options={contasBancariasOptions}
                    value={draft.toAccountId}
                    onChange={val => {
                      const acc = data.contasBancarias.find(c => c.id === val);
                      const isCredit = acc?.type === 'credit_card';
                      let autoPayment = draft.paymentMethod;
                      let autoDate = draft.date;
                      if (isCredit) {
                        autoPayment = 'Cartão de Crédito';
                        if (acc.closingDay && acc.dueDay) {
                          autoDate = calculateCreditCardDueDate(draft.date || new Date().toISOString().split('T')[0], acc.closingDay, acc.dueDay);
                        }
                      }
                      setDraft({ 
                        ...draft, 
                        toAccountId: val, 
                        accountLabel: acc?.label || acc?.name || acc?.nome || val,
                        paymentMethod: autoPayment,
                        date: isCredit ? autoDate : draft.date
                      });
                    }}
                    placeholder="Buscar conta..."
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    FORMA DE PAGAMENTO
                  </label>
                  <select
                    value={draft.paymentMethod}
                    onChange={e => setDraft({ ...draft, paymentMethod: e.target.value })}
                    className="w-full p-3 bg-secondary border border-border rounded-xl text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                  >
                    <option value="Boleto">Boleto</option>
                    <option value="Crediário (Fornecedor)">Crediário (Fornecedor)</option>
                    <option value="Pix">Pix</option>
                    <option value="À vista (Dinheiro)">À vista (Dinheiro)</option>
                    <option value="Cartão de Débito">Cartão de Débito</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Transferência Bancária">Transferência Bancária</option>
                  </select>
                </div>
              </div>

              {/* Ajustes de Desconto, Juros/Acréscimo e Recorrência */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-secondary/20 border border-border/60 rounded-2xl">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1 mb-1">
                    <Percent className="w-3 h-3 text-emerald-500" /> DESCONTO (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.discount ?? ''}
                    onChange={e => setDraft({ ...draft, discount: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="0.00"
                    className="w-full p-2.5 bg-secondary border border-border rounded-xl text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1 mb-1">
                    <TrendingUp className="w-3 h-3 text-rose-500" /> JUROS / MULTA (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.interest ?? ''}
                    onChange={e => setDraft({ ...draft, interest: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="0.00"
                    className="w-full p-2.5 bg-secondary border border-border rounded-xl text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary/50 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground flex items-center gap-1 mb-1">
                    <Repeat className="w-3 h-3 text-amber-500" /> RECORRÊNCIA / FIXO
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, recurrent: !draft.recurrent })}
                      className={`px-3 py-2 text-xs font-bold rounded-xl border transition-all flex items-center gap-1 ${
                        draft.recurrent 
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/40 font-black' 
                          : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {draft.recurrent ? 'Sim' : 'Não'}
                    </button>
                    {draft.recurrent && (
                      <select
                        value={draft.recurrenceFrequency || 'mensal'}
                        onChange={e => setDraft({ ...draft, recurrenceFrequency: e.target.value as 'mensal' | 'semanal' | 'anual' })}
                        className="flex-1 p-2 bg-secondary border border-border rounded-xl text-foreground font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
                      >
                        <option value="mensal">Mensal</option>
                        <option value="semanal">Semanal</option>
                        <option value="anual">Anual</option>
                      </select>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    DATA
                  </label>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={e => setDraft({ ...draft, date: e.target.value })}
                    className="w-full p-2.5 bg-secondary border border-border rounded-xl text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    PRESTAÇÕES
                  </label>
                  <select
                    value={draft.installments || 1}
                    onChange={e => setDraft({ ...draft, installments: Number(e.target.value) })}
                    className="w-full p-2.5 bg-secondary border border-border rounded-xl text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value={1}>1x (À vista)</option>
                    <option value={2}>2x</option>
                    <option value={3}>3x</option>
                    <option value={6}>6x</option>
                    <option value={12}>12x</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1">
                    STATUS
                  </label>
                  <div className="flex bg-secondary p-1 rounded-xl border border-border">
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, status: 'confirmado' })}
                      className={`flex-1 py-1 text-[9px] font-black rounded-lg transition-all ${
                        draft.status === 'confirmado' 
                          ? 'bg-emerald-600 text-white shadow-sm' 
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      REALIZADO
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, status: 'planejado' })}
                      className={`flex-1 py-1 text-[9px] font-black rounded-lg transition-all ${
                        draft.status === 'planejado' 
                          ? 'bg-amber-600 text-white shadow-sm' 
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      PREVISTO
                    </button>
                  </div>
                </div>
              </div>

            </div>

            {/* Actions */}
            {isEditMode ? (
              <div className="flex items-center justify-between gap-3 pt-3">
                <button
                  type="button"
                  onClick={handleDeleteRecord}
                  className="py-3 px-4 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 rounded-2xl font-bold text-xs flex items-center gap-1.5 transition-all"
                  title="Excluir Lançamento"
                >
                  <Trash2 className="w-4 h-4" /> Excluir
                </button>
                <div className="flex gap-2 flex-1 justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-3 px-5 bg-secondary text-foreground rounded-2xl font-bold text-xs hover:bg-secondary/80 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveLaunch}
                    className="py-3 px-6 bg-primary text-primary-foreground rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-primary/90 transition-all shadow-md"
                  >
                    <Save className="w-4 h-4" /> SALVAR ALTERAÇÕES
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 bg-secondary text-foreground rounded-2xl font-bold text-xs hover:bg-secondary/80 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveLaunch}
                  className="py-3 bg-primary text-primary-foreground rounded-2xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-primary/90 transition-all shadow-md"
                >
                  <Save className="w-4 h-4" /> SALVAR LANÇAMENTO
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* MODAL 3: SUCESSO E PERGUNTA DE CONTINUAÇÃO */}
      {step === 'success' && (
        <div className="w-full max-w-md bg-card border border-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto border border-emerald-500/20 shadow-sm">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h2 className="text-lg font-black text-foreground">Lançamento Salvo com Sucesso!</h2>
              <p className="text-xs text-muted-foreground mt-1">
                <span className="font-bold text-foreground">R$ {Number(draft.amount).toFixed(2)}</span> • {draft.description || 'Lançamento registrado'}
              </p>
            </div>

            <div className="p-3 bg-secondary/50 rounded-2xl border border-border text-xs text-muted-foreground font-medium">
              Deseja fazer outro lançamento ou encerrar?
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleNewLaunch}
                className="flex-1 py-3 px-4 bg-primary text-primary-foreground font-bold rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-primary/90 transition-all shadow-md"
              >
                <Sparkles className="w-4 h-4" /> Fazer Outro Lançamento
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-5 bg-secondary text-foreground font-bold rounded-2xl text-xs hover:bg-secondary/80 transition-colors"
              >
                Encerrar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
