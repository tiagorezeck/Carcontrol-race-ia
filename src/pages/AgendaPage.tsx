import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  Calendar as CalendarIcon, Plus, 
  User, Car, Search,
  Briefcase, Users,
  Tag, CalendarDays, Stethoscope,
  MapPin, UserCheck,
  TrendingUp, ArrowRight, AlertTriangle, Repeat, MessageCircle, Clock,
  CheckSquare, Filter, Package, AlertCircle, Wrench, CheckCircle2, Phone
} from 'lucide-react';
import { format, isSameDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CadastroModal } from '@/components/cadastros/CadastroModal';
import { Calendar } from '@/components/ui/calendar';
import { getOverdueTasksAndParts, OverdueTaskItem } from '@/lib/overdueTaskManager';
import { generateNextOSNumber, formatOSNumber } from '@/utils/osNumber';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import type { ComponentType } from 'react';
import type { StatusCompromisso, Compromisso, Cliente, Carro, OrdemServico, Oportunidade } from '@/types/mecanicaflow';

const TYPE_INDICATORS: Record<string, string> = {
  serviço: 'bg-blue-500',
  diagnóstico: 'bg-purple-500',
  atendimento: 'bg-emerald-500',
  reunião: 'bg-orange-500',
  evento: 'bg-orange-600',
  visita: 'bg-orange-400',
  outro: 'bg-orange-300',
};

const DEFAULT_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  serviço: Car,
  servico: Car,
  reunião: Users,
  reuniao: Users,
  atendimento: TrendingUp,
  diagnóstico: Stethoscope,
  diagnostico: Stethoscope,
  evento: CalendarDays,
  visita: MapPin,
  outro: Briefcase,
};

const TIPOS_PADRAO = ['Atendimento', 'Diagnóstico', 'Serviço', 'Reunião', 'Evento', 'Visita', 'Outro'];
const ORIGENS_LEAD = ['WhatsApp', 'Instagram', 'Google / Site', 'Indicação', 'Passante / Fachada', 'Telefone Direto', 'Cliente Recorrente', 'Outro'];

export default function AgendaPage() {
  const { data, setData, setIntervaloNotificacaoAtrasos } = useApp();
  const navigate = useNavigate();
  
  // Tab Principal: 'compromissos' vs 'tarefas'
  const [activeTab, setActiveTab] = useState<'compromissos' | 'tarefas'>('compromissos');

  // Estado da Agenda de Compromissos
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showNewModal, setShowNewModal] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [modalValues, setModalValues] = useState<Record<string, unknown>>({});

  // Estado da Agenda de Tarefas
  const [buscaTarefa, setBuscaTarefa] = useState('');
  const [filtroCategoriaTarefa, setFiltroCategoriaTarefa] = useState<'todas' | 'pedir_peca' | 'atrasadas' | 'tarefas_lembretes' | 'os_subtasks'>('todas');

  const intervalMinutos = data.oficinaConfig?.intervaloNotificacaoAtrasosMinutos ?? 10;
  const overdueTasks = useMemo(() => getOverdueTasksAndParts(data), [data]);

  // Lista de todas as subtarefas de OS (tasks dos itens de OS)
  const osSubtasks = useMemo(() => {
    const list: Array<{
      id: string;
      osId: string;
      osNumero: number;
      itemId: string;
      taskId: string;
      label: string;
      completed: boolean;
      clienteNome?: string;
      veiculoNome?: string;
      dataHora?: string;
    }> = [];

    data.ordensServico.forEach(os => {
      if (os.statusId === 'wf_finalizado' || os.statusId === 'wf_cancelado' || os.statusId === 'st6') return;
      const cliente = data.clientes.find(c => c.id === os.clienteId);
      const carro = data.carros.find(c => c.id === os.carroId);
      const veiculoNome = carro ? `${carro.modelo} (${carro.placa})` : 'Veículo';

      (os.itens || []).forEach(item => {
        (item.tasks || []).forEach((t, tIdx) => {
          list.push({
            id: `subtask-${os.id}-${item.id}-${t.id || tIdx}`,
            osId: os.id,
            osNumero: os.numero,
            itemId: item.id,
            taskId: t.id || `task-${tIdx}`,
            label: t.label,
            completed: Boolean(t.completed),
            clienteNome: cliente?.nome,
            veiculoNome,
            dataHora: os.dataAgendamento || os.dataPrevistaInicio || os.dataCriacao
          });
        });
      });
    });

    return list;
  }, [data.ordensServico, data.clientes, data.carros]);

  // Compromissos com horários e agendamentos fixos
  const todosCompromissos = useMemo(() => {
    const osCompromissos: Compromisso[] = data.ordensServico
      .filter(os => os.dataAgendamento || os.dataPrevistaInicio)
      .map(os => ({
        id: os.id,
        titulo: `OS #${formatOSNumber(os.numero)}`,
        dataHora: os.dataAgendamento || os.dataPrevistaInicio!,
        tipo: os.statusId === 'wf_diagnostico' ? 'Diagnóstico' : 'Serviço',
        status: (os.statusId === 'wf_finalizado' || os.statusId === 'st6') ? 'atendido' : 'agendado',
        clienteId: os.clienteId,
        carroId: os.carroId,
        osId: os.id
      }));

    const crmCompromissos: Compromisso[] = data.oportunidades
      .filter(opt => opt.status === 'crm_agendamento' && opt.dataCriacao)
      .map(opt => ({
        id: opt.id,
        titulo: `Negócio: ${opt.cliente}`,
        dataHora: opt.dataCriacao,
        tipo: 'Atendimento',
        status: 'agendado',
        clienteId: opt.clienteId,
        carroId: opt.carroId,
        osId: opt.id
      }));

    return [...osCompromissos, ...crmCompromissos, ...(data.compromissos || [])];
  }, [data.ordensServico, data.oportunidades, data.compromissos]);

  const compromissosDia = useMemo(() => {
    return todosCompromissos
      .filter(c => isSameDay(parseISO(c.dataHora), selectedDate))
      .filter(c => filtroTipo === 'todos' || c.tipo.toLowerCase() === filtroTipo.toLowerCase())
      .sort((a, b) => a.dataHora.localeCompare(b.dataHora));
  }, [todosCompromissos, selectedDate, filtroTipo]);

  const getDayIndicator = (date: Date) => {
    const comps = todosCompromissos.filter(c => isSameDay(parseISO(c.dataHora), date));
    if (comps.length === 0) return null;
    const temEvento = comps.some(c => ['reunião', 'evento', 'visita', 'outro'].includes(c.tipo.toLowerCase()));
    return { count: comps.length, isEvent: temEvento };
  };

  const handleSaveCompromisso = (values: Record<string, unknown>) => {
    const dataHora = `${values.data}T${values.hora}:00`;
    const tipo = String(values.tipo || '');
    const responsavelId = String(values.responsavelId || '');
    const responsavelNome = responsavelId === 'team' ? 'Equipe' : data.usuarios.find(u => u.id === responsavelId)?.nome || 'Admin';
    const origem = String(values.origem || 'WhatsApp');

    setData(prev => {
      const rawClienteVal = values.clienteId ? String(values.clienteId).trim() : '';
      const rawCarroVal = values.carroId ? String(values.carroId).trim() : '';
      
      const novosClientes = [...prev.clientes];
      const novosCarros = [...prev.carros];
      const precisaCliente = ['atendimento', 'diagnóstico', 'serviço'].includes(tipo.toLowerCase()) || Boolean(values.vincularCliente);

      let clienteId: string | undefined = undefined;
      let carroId: string | undefined = undefined;

      if (precisaCliente && rawClienteVal) {
        // Verifica se é um ID existente
        const existingClient = novosClientes.find(c => c.id === rawClienteVal || c.nome.toLowerCase() === rawClienteVal.toLowerCase());
        if (existingClient) {
          clienteId = existingClient.id;
        } else {
          // É um novo cliente / lead sem cadastro digitado diretamente
          clienteId = crypto.randomUUID();
          novosClientes.push({
            id: clienteId,
            nome: rawClienteVal,
            telefone: String(values.novoClienteTelefone || ''),
            observacoes: `Lead criado via Novo Agendamento (${origem})`,
            dataCriacao: new Date().toISOString()
          });
        }

        // Verifica veículo
        if (rawCarroVal) {
          const existingCar = novosCarros.find(c => c.id === rawCarroVal || `${c.placa} - ${c.modelo}`.toLowerCase() === rawCarroVal.toLowerCase());
          if (existingCar) {
            carroId = existingCar.id;
          } else {
            carroId = crypto.randomUUID();
            novosCarros.push({
              id: carroId,
              clienteId: clienteId || '',
              placa: String(values.placaNova || 'SEM-PLACA'),
              marca: '',
              modelo: rawCarroVal,
              ano: new Date().getFullYear(),
              cor: '',
              km: 0
            });
          }
        }
      }

      if (tipo === 'Atendimento') {
        const novaOpt: Oportunidade = {
          id: `OPT-${Date.now()}`,
          cliente: novosClientes.find(c => c.id === clienteId)?.nome || 'Prospect',
          clienteId,
          carroId,
          titulo: String(values.titulo || 'Novo Atendimento'),
          valor: 0,
          vendedor: responsavelNome,
          status: 'crm_agendamento',
          origem,
          dataCriacao: dataHora,
          timeline: [{ id: crypto.randomUUID(), tipo: 'agendamento', titulo: 'Visita Agendada', descricao: `Agendado via Agenda para ${format(parseISO(dataHora), 'dd/MM HH:mm')} (Origem: ${origem})`, data: new Date().toISOString(), usuario: responsavelNome }]
        };
        const novoComp: Compromisso = {
          id: crypto.randomUUID(),
          titulo: String(values.titulo || 'Novo Atendimento'),
          descricao: String(values.descricao || `Origem: ${origem}`),
          dataHora,
          tipo,
          status: 'agendado',
          origem,
          ehTarefa: false,
          clienteId,
          carroId,
          responsavel: responsavelNome
        };
        toast.success(`Atendimento enviado para o CRM Comercial (Origem: ${origem})!`);
        return { ...prev, clientes: novosClientes, carros: novosCarros, oportunidades: [...prev.oportunidades, novaOpt], compromissos: [...(prev.compromissos || []), novoComp] };
      }

      if (tipo === 'Diagnóstico' || tipo === 'Serviço') {
        const novoNumero = generateNextOSNumber(prev.ordensServico);
        const targetStage = tipo === 'Diagnóstico' ? 'wf_diagnostico' : 'wf_agendamento';
        const novaOS: OrdemServico = {
          id: crypto.randomUUID(),
          numero: novoNumero,
          checkInId: '',
          carroId: carroId || '',
          clienteId: clienteId || '',
          statusId: targetStage,
          itens: [],
          aprovadoPeloCliente: false,
          dataCriacao: new Date().toISOString(),
          dataAgendamento: dataHora,
          dataPrevistaInicio: dataHora,
          tempoDecorrido: 0,
          timerAtivo: false,
          origemLead: origem,
          mecanicoId: responsavelId !== 'team' ? responsavelId : undefined,
          observacoes: String(values.descricao || `Origem do Lead: ${origem}`),
          historicoStatus: [{ statusId: targetStage, data: new Date().toISOString(), tipoTempo: 'parado' }]
        };

        // Cria também no CRM para rastreabilidade de origem
        const novaOpt: Oportunidade = {
          id: `OPT-${Date.now()}`,
          cliente: novosClientes.find(c => c.id === clienteId)?.nome || 'Cliente',
          clienteId,
          carroId,
          titulo: String(values.titulo || `${tipo} Agendado`),
          valor: 0,
          vendedor: responsavelNome,
          status: 'crm_agendamento',
          origem,
          dataCriacao: dataHora,
          timeline: [{ id: crypto.randomUUID(), tipo: 'agendamento', titulo: `${tipo} Agendado`, descricao: `Agendado para ${format(parseISO(dataHora), 'dd/MM HH:mm')} - Origem: ${origem}`, data: new Date().toISOString(), usuario: responsavelNome }]
        };

        const novoComp: Compromisso = {
          id: crypto.randomUUID(),
          titulo: String(values.titulo || `${tipo} #${formatOSNumber(novoNumero)}`),
          descricao: String(values.descricao || ''),
          dataHora,
          tipo,
          status: 'agendado',
          origem,
          ehTarefa: false,
          clienteId,
          carroId,
          osId: novaOS.id,
          responsavel: responsavelNome
        };

        toast.success(`${tipo} enviado para o CRM (${origem}), Painel do Pátio e Estacionamento do Race Circuit!`);
        return { 
          ...prev, 
          clientes: novosClientes, 
          carros: novosCarros, 
          contadorOS: novoNumero, 
          ordensServico: [...prev.ordensServico, novaOS],
          oportunidades: [...prev.oportunidades, novaOpt],
          compromissos: [...(prev.compromissos || []), novoComp]
        };
      }

      // Reunião, Evento, Visita, Outro -> Entra na Agenda e na Central de Tarefas / Lembretes
      const novoComp: Compromisso = {
        id: crypto.randomUUID(),
        titulo: String(values.titulo || ''),
        descricao: String(values.descricao || ''),
        dataHora,
        tipo,
        status: 'agendado',
        origem,
        ehTarefa: true,
        clienteId: precisaCliente ? clienteId : undefined,
        carroId: precisaCliente ? carroId : undefined,
        responsavel: responsavelNome
      };
      toast.success(`${tipo} agendado e adicionado à Central de Tarefas e Lembretes!`);
      return { ...prev, clientes: novosClientes, carros: novosCarros, compromissos: [...(prev.compromissos || []), novoComp] };
    });
    setShowNewModal(false);
  };

  const toggleSubtask = (osId: string, itemId: string, taskId: string) => {
    setData(prev => ({
      ...prev,
      ordensServico: prev.ordensServico.map(os => {
        if (os.id !== osId) return os;
        return {
          ...os,
          itens: os.itens.map(item => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              tasks: (item.tasks || []).map(t => {
                if (t.id !== taskId && t.label !== taskId) return t;
                const isNowCompleted = !t.completed;
                return {
                  ...t,
                  completed: isNowCompleted,
                  completedAt: isNowCompleted ? new Date().toISOString() : undefined
                };
              })
            };
          })
        };
      })
    }));
    toast.success("Status da tarefa atualizado!");
  };

  type FormValues = Record<string, unknown>;

  const formFields = useMemo(() => [
    { key: 'tipo', label: 'Tipo de Compromisso', type: 'select' as const, required: true, options: TIPOS_PADRAO.map(t => ({ value: t, label: t })), defaultValue: 'Serviço' },
    { key: 'origem', label: 'Origem do Lead / Canal de Entrada', type: 'select' as const, required: true, options: ORIGENS_LEAD.map(o => ({ value: o, label: o })), defaultValue: 'WhatsApp' },
    { key: 'responsavelId', label: 'Responsável', type: 'select' as const, required: true, options: [{ value: 'team', label: 'Time Completo / Oficina' }, ...data.usuarios.filter(u => u.ativo).map(u => ({ value: u.id, label: u.nome }))], defaultValue: 'team' },
    { key: 'titulo', label: 'Assunto / Título', required: true, placeholder: 'Ex: Revisão 40k km, Reunião de Alinhamento, Visita Técnica...' },
    { key: 'data', label: 'Data', type: 'date' as const, required: true, defaultValue: format(selectedDate, 'yyyy-MM-dd') },
    { key: 'hora', label: 'Hora', type: 'time' as const, required: true, defaultValue: '08:00' },
    { key: 'vincularCliente', label: 'Este compromisso envolve um cliente / veículo?', type: 'checkbox' as const, showIf: (v: FormValues) => ['reunião', 'evento', 'visita', 'outro'].includes(String(v.tipo || '').toLowerCase()) },
    { 
      key: 'clienteId', 
      label: 'Cliente (Digite o nome para buscar ou criar)', 
      type: 'select' as const, 
      placeholder: 'Digite para buscar ou criar novo cliente/lead...',
      allowCustom: true,
      customBadgeText: '⚡ Novo Lead (Sem Cadastro)',
      options: data.clientes.map(c => {
        const carrosDoCliente = data.carros.filter(car => car.clienteId === c.id);
        const placasStr = carrosDoCliente.map(car => car.placa).join(', ');
        return {
          value: c.id,
          label: c.nome,
          sublabel: [c.telefone, placasStr].filter(Boolean).join(' • '),
          badge: 'Cliente Cadastrado'
        };
      }), 
      showIf: (v: FormValues) => ['atendimento', 'diagnóstico', 'serviço'].includes(String(v.tipo || '').toLowerCase()) || Boolean(v.vincularCliente) 
    },
    { 
      key: 'carroId', 
      label: 'Veículo (Digite a placa ou modelo)', 
      type: 'select' as const, 
      placeholder: 'Digite a placa ou modelo do veículo...',
      allowCustom: true,
      customBadgeText: '⚡ Novo Veículo',
      options: data.carros.map(c => {
        const dono = data.clientes.find(cli => cli.id === c.clienteId);
        return {
          value: c.id,
          label: `${c.placa} - ${c.modelo}`,
          sublabel: dono ? `Proprietário: ${dono.nome}` : undefined,
          badge: 'Veículo da Frota'
        };
      }), 
      showIf: (v: FormValues) => (['atendimento', 'diagnóstico', 'serviço'].includes(String(v.tipo || '').toLowerCase()) || Boolean(v.vincularCliente)) 
    },
    { key: 'descricao', label: 'Notas / Observações Adicionais', type: 'textarea' as const },
  ], [data.clientes, data.carros, data.usuarios, selectedDate]);

  const handleConcluirCompromisso = (compId: string) => {
    setData(prev => ({
      ...prev,
      compromissos: (prev.compromissos || []).map(c => 
        c.id === compId ? { ...c, status: 'atendido' as const } : c
      )
    }));
    toast.success("Compromisso / Lembrete marcado como concluído!");
  };

  const handleItemClick = (comp: Compromisso) => {
    if (comp.osId) {
      const isOS = data.ordensServico.some(o => o.id === comp.osId);
      if (isOS) navigate(`/checkin?os=${comp.osId}`);
      else navigate(`/crm`);
    }
  };

  // Filtragem de tarefas para a Agenda de Tarefas
  const tarefasFiltradas = useMemo(() => {
    let result = [...overdueTasks];

    if (filtroCategoriaTarefa === 'pedir_peca') {
      result = result.filter(t => t.categoria === 'pedir_peca');
    } else if (filtroCategoriaTarefa === 'atrasadas') {
      result = result.filter(t => t.categoria === 'compromisso_atrasado' || t.categoria === 'sla_vencido');
    } else if (filtroCategoriaTarefa === 'tarefas_lembretes') {
      result = result.filter(t => t.categoria === 'tarefa_lembrete');
    }

    if (buscaTarefa.trim()) {
      const query = buscaTarefa.toLowerCase();
      result = result.filter(t => 
        t.titulo.toLowerCase().includes(query) ||
        t.descricao.toLowerCase().includes(query) ||
        t.clienteNome?.toLowerCase().includes(query) ||
        t.veiculoNome?.toLowerCase().includes(query) ||
        t.detalheItem?.toLowerCase().includes(query)
      );
    }

    return result;
  }, [overdueTasks, filtroCategoriaTarefa, buscaTarefa]);

  const totalPecas = useMemo(() => overdueTasks.filter(t => t.categoria === 'pedir_peca').length, [overdueTasks]);
  const totalAtrasados = useMemo(() => overdueTasks.filter(t => t.categoria === 'compromisso_atrasado' || t.categoria === 'sla_vencido').length, [overdueTasks]);
  const totalLembretes = useMemo(() => overdueTasks.filter(t => t.categoria === 'tarefa_lembrete').length, [overdueTasks]);
  const totalSubtasksPendentes = useMemo(() => osSubtasks.filter(s => !s.completed).length, [osSubtasks]);

  return (
    <div className="max-w-7xl mx-auto min-h-[calc(100vh-120px)] flex flex-col overflow-y-auto pb-8 space-y-6 pr-1">
      
      {/* HEADER DA AGENDA COM TABS DE SELEÇÃO */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <CalendarIcon className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Agenda & Central de Tarefas</h1>
            <p className="text-xs text-muted-foreground">
              Alterne entre seus compromissos com hora marcada e a lista de tarefas e ações pendentes
            </p>
          </div>
        </div>

        {/* NAVEGAÇÃO ENTRE COMPROMISSOS E TAREFAS */}
        <div className="flex items-center gap-2 bg-secondary/80 p-1.5 rounded-xl border border-border self-stretch md:self-auto justify-stretch">
          <button
            onClick={() => setActiveTab('compromissos')}
            className={`flex-1 md:flex-initial px-5 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${
              activeTab === 'compromissos'
                ? 'bg-primary text-white shadow-md'
                : 'text-muted-foreground hover:bg-card hover:text-foreground'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Agenda de Compromissos</span>
            {todosCompromissos.length > 0 && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] ${activeTab === 'compromissos' ? 'bg-white/20 text-white' : 'bg-primary/20 text-primary'}`}>
                {todosCompromissos.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('tarefas')}
            className={`flex-1 md:flex-initial px-5 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${
              activeTab === 'tarefas'
                ? 'bg-amber-500 text-white shadow-md'
                : 'text-muted-foreground hover:bg-card hover:text-foreground'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Agenda de Tarefas & Pendências</span>
            {(overdueTasks.length > 0 || totalSubtasksPendentes > 0) && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                overdueTasks.length > 0 ? 'bg-red-600 text-white animate-pulse' : 'bg-amber-500/20 text-amber-500'
              }`}>
                {overdueTasks.length + totalSubtasksPendentes}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* CONTEÚDO DA TAB 1: AGENDA DE COMPROMISSOS */}
      {activeTab === 'compromissos' && (
        <div className="space-y-6">
          {/* BARRA SUPERIOR DE FILTROS E NOVO COMPROMISSO */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 shrink-0">
            <div className="flex bg-muted/50 p-1 rounded-xl border border-border overflow-x-auto shrink-0">
              <button 
                onClick={() => setFiltroTipo('todos')} 
                className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroTipo === 'todos' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Todos
              </button>
              {TIPOS_PADRAO.map(t => (
                <button 
                  key={t} 
                  onClick={() => setFiltroTipo(t)} 
                  className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                    filtroTipo === t ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button 
              onClick={() => setShowNewModal(true)} 
              className="touch-button flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 shrink-0"
            >
              <Plus className="w-5 h-5" /> Novo Agendamento
            </button>
          </div>

          {/* CALENDÁRIO E COMPROMISSOS DO DIA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[460px]">
            {/* CALENDÁRIO (ESQUERDA) */}
            <div className="lg:col-span-4 bg-card border border-border rounded-[2.5rem] p-6 shadow-sm flex flex-col">
              <div className="flex-1">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(d) => d && setSelectedDate(d)}
                  locale={ptBR}
                  className="w-full"
                  classNames={{
                     months: "w-full",
                     month: "w-full",
                     table: "w-full border-collapse space-y-1",
                     head_row: "flex w-full",
                     head_cell: "text-muted-foreground rounded-md w-full font-black uppercase text-[10px] tracking-widest py-3",
                     row: "flex w-full mt-2",
                     cell: "text-center text-sm p-0 relative focus-within:relative focus-within:z-20 w-full",
                     day: "h-12 w-12 p-0 font-bold aria-selected:opacity-100 mx-auto rounded-2xl transition-all hover:bg-secondary flex flex-col items-center justify-center gap-1",
                     day_selected: "bg-primary text-white hover:bg-primary hover:text-white focus:bg-primary focus:text-white shadow-lg shadow-primary/30 scale-110",
                     day_today: "border-2 border-primary/20 text-primary",
                  }}
                  components={{
                    DayContent: ({ date }) => {
                      const indicator = getDayIndicator(date);
                      return (
                        <div className="flex flex-col items-center">
                          <span>{date.getDate()}</span>
                          {indicator && (
                            <div className="flex gap-0.5">
                               <div className={`w-1 h-1 rounded-full ${indicator.isEvent ? 'bg-orange-500' : 'bg-current opacity-40'}`} />
                               {indicator.count > 1 && <span className="text-[7px] font-black opacity-60">+{indicator.count - 1}</span>}
                            </div>
                          )}
                        </div>
                      );
                    }
                  }}
                />
              </div>
            </div>

            {/* COMPROMISSOS DO DIA / AGENDAS MARCADAS (DIREITA) */}
            <div className="lg:col-span-8 flex flex-col space-y-4 max-h-[520px]">
              <div className="flex items-center justify-between bg-secondary/30 p-5 rounded-2xl border border-border shrink-0">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center">
                      <CalendarDays className="w-5 h-5 text-primary" />
                   </div>
                   <div>
                      <h2 className="text-base font-black text-foreground capitalize">
                        {format(selectedDate, "EEEE, dd 'de' MMMM", { locale: ptBR })}
                      </h2>
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{compromissosDia.length} Compromissos Marcados</p>
                   </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 scrollbar-thin pr-2 pb-4 min-h-[300px]">
                {compromissosDia.length === 0 ? (
                  <div className="h-full min-h-[250px] flex flex-col items-center justify-center text-center opacity-30">
                    <CalendarIcon className="w-16 h-16 mb-4 text-muted-foreground" />
                    <p className="text-sm font-black uppercase tracking-widest">Nenhum compromisso agendado para este dia</p>
                  </div>
                ) : (
                  compromissosDia.map(comp => {
                    const Icon = DEFAULT_ICONS[comp.tipo.toLowerCase()] || Tag;
                    const cliente = data.clientes.find(c => c.id === comp.clienteId);
                    const color = TYPE_INDICATORS[comp.tipo.toLowerCase()] || 'bg-blue-500';
                    return (
                      <div 
                        key={comp.id} 
                        onClick={() => handleItemClick(comp)} 
                        className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4 hover:border-primary/40 hover:bg-secondary/10 transition-all cursor-pointer group shadow-sm"
                      >
                        <div className="w-16 text-center border-r border-border pr-4 shrink-0">
                          <p className="text-[10px] font-black text-muted-foreground uppercase mb-0.5">Hora</p>
                          <p className="text-lg font-black text-foreground font-mono">{format(parseISO(comp.dataHora), 'HH:mm')}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="font-black text-sm text-foreground truncate">{comp.titulo}</h3>
                            <span className={`status-badge text-[7px] font-black uppercase ${color} text-white px-1.5 py-0.5`}>{comp.tipo}</span>
                            {comp.origem && (
                              <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                📍 {comp.origem}
                              </span>
                            )}
                            {comp.ehTarefa ? (
                              <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                📋 Central de Lembretes
                              </span>
                            ) : (comp.tipo === 'Serviço' || comp.tipo === 'Diagnóstico') ? (
                              <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 border border-blue-500/20">
                                🏎️ Pátio & Race Circuit
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
                            <span className="flex items-center gap-1.5"><Icon className="w-3 h-3 text-primary" /> {comp.tipo}</span>
                            {cliente && <span className="flex items-center gap-1.5"><User className="w-3 h-3" /> {cliente.nome}</span>}
                            {comp.responsavel && <span className="flex items-center gap-1.5"><UserCheck className="w-3 h-3" /> {comp.responsavel}</span>}
                          </div>
                        </div>
                        <div className="p-2 bg-secondary rounded-xl group-hover:bg-primary group-hover:text-white transition-all ml-auto shrink-0">
                           <ArrowRight className="w-4 h-4" />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTEÚDO DA TAB 2: AGENDA DE TAREFAS & PENDÊNCIAS */}
      {activeTab === 'tarefas' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          
          {/* RESUMO E CONFIGURAÇÃO DE RECORRÊNCIA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-card border border-amber-500/30 rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest truncate">Ações Pendentes</p>
                <p className="text-2xl font-black text-foreground">{overdueTasks.length}</p>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className="p-3 bg-amber-500/10 text-amber-600 rounded-xl shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest truncate">Pedidos de Peça</p>
                <p className="text-2xl font-black text-amber-600">{totalPecas}</p>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className="p-3 bg-orange-500/10 text-orange-500 rounded-xl shrink-0">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest truncate">Reuniões & Lembretes</p>
                <p className="text-2xl font-black text-orange-500">{totalLembretes}</p>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className="p-3 bg-red-500/10 text-red-500 rounded-xl shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest truncate">Atrasados / SLA</p>
                <p className="text-2xl font-black text-red-500">{totalAtrasados}</p>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className="p-3 bg-blue-500/10 text-blue-500 rounded-xl shrink-0">
                <Wrench className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest truncate">Passos OS</p>
                <p className="text-2xl font-black text-blue-500">{totalSubtasksPendentes}</p>
              </div>
            </div>
          </div>

          {/* BARRA DE CONFIGURAÇÃO DE ALERTA SONORO RECORRENTE E FILTROS */}
          <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            
            {/* BUSCA DE TAREFA */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaTarefa}
                onChange={e => setBuscaTarefa(e.target.value)}
                placeholder="Buscar por tarefa, peça, cliente, veículo ou OS..."
                className="w-full pl-9 pr-4 py-2 bg-secondary/50 border border-border rounded-xl text-xs font-bold outline-none focus:border-primary/50 transition-all"
              />
            </div>

            {/* CATEGORIAS */}
            <div className="flex bg-muted/50 p-1 rounded-xl border border-border overflow-x-auto shrink-0">
              <button
                onClick={() => setFiltroCategoriaTarefa('todas')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroCategoriaTarefa === 'todas' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Todas ({overdueTasks.length})
              </button>
              <button
                onClick={() => setFiltroCategoriaTarefa('pedir_peca')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroCategoriaTarefa === 'pedir_peca' ? 'bg-card text-amber-500 shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Pedidos de Peça ({totalPecas})
              </button>
              <button
                onClick={() => setFiltroCategoriaTarefa('tarefas_lembretes')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroCategoriaTarefa === 'tarefas_lembretes' ? 'bg-card text-orange-500 shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Reuniões & Lembretes ({totalLembretes})
              </button>
              <button
                onClick={() => setFiltroCategoriaTarefa('atrasadas')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroCategoriaTarefa === 'atrasadas' ? 'bg-card text-red-500 shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Atrasadas ({totalAtrasados})
              </button>
              <button
                onClick={() => setFiltroCategoriaTarefa('os_subtasks')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  filtroCategoriaTarefa === 'os_subtasks' ? 'bg-card text-blue-500 shadow-sm' : 'text-muted-foreground'
                }`}
              >
                Tarefas OS ({totalSubtasksPendentes})
              </button>
            </div>

            {/* CONFIGURAÇÃO DE ALERTAS RECORRENTES */}
            <div className="flex items-center gap-2 bg-secondary/80 p-1.5 rounded-xl border border-border shrink-0">
              <div className="flex items-center gap-1 px-2 text-[10px] font-bold text-muted-foreground">
                <Repeat className="w-3 h-3 text-primary" />
                <span>Alerta:</span>
              </div>
              {[
                { label: '10 min', value: 10 },
                { label: '15 min', value: 15 },
                { label: '30 min', value: 30 },
                { label: 'Off', value: 0 }
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setIntervaloNotificacaoAtrasos(opt.value)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                    intervalMinutos === opt.value
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-muted-foreground hover:bg-card'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* LISTA DE TAREFAS / AÇÕES IMEDIATAS PENDENTES */}
          {filtroCategoriaTarefa !== 'os_subtasks' && (
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Ações Imediatas, Lembretes e Pedidos Pendentes</span>
                </h3>
                <span className="text-xs font-bold text-muted-foreground">
                  {tarefasFiltradas.length} item(ns)
                </span>
              </div>

              {tarefasFiltradas.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-60" />
                  <p className="text-sm font-black text-foreground">Nenhuma tarefa ou pedido de peça pendente!</p>
                  <p className="text-xs text-muted-foreground mt-1">Sua oficina está em dia com todas as solicitações e ações.</p>
                </div>
              ) : (
                <div className="divide-y divide-border space-y-3">
                  {tarefasFiltradas.map(task => {
                    const isPeca = task.categoria === 'pedir_peca';
                    const isLembrete = task.categoria === 'tarefa_lembrete';
                    const compId = task.id.replace('tarefa-lembrete-', '').replace('comp-', '');
                    return (
                      <div 
                        key={task.id} 
                        className="pt-3 first:pt-0 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-3 rounded-xl hover:bg-secondary/20 transition-all border border-transparent hover:border-border"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                            isPeca 
                              ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' 
                              : isLembrete
                              ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20'
                              : 'bg-red-500/10 text-red-500 border border-red-500/20'
                          }`}>
                            {isPeca ? <Package className="w-5 h-5" /> : isLembrete ? <CalendarDays className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-black text-foreground">{task.titulo}</h4>
                              <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase ${
                                isPeca ? 'bg-amber-500 text-white' : isLembrete ? 'bg-orange-500 text-white' : 'bg-red-500 text-white'
                              }`}>
                                {isPeca ? 'Pedir Peça' : isLembrete ? 'Lembrete Agenda' : 'Atrasado / SLA'}
                              </span>
                              {task.origem && (
                                <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                  📍 {task.origem}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground font-medium mt-0.5">{task.descricao}</p>
                            
                            {(task.clienteNome || task.clienteTelefone) && (
                              <div className="flex items-center gap-3 mt-1 text-[10px] font-bold text-muted-foreground">
                                {task.clienteNome && <span className="flex items-center gap-1"><User className="w-3 h-3" /> {task.clienteNome}</span>}
                                {task.clienteTelefone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {task.clienteTelefone}</span>}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* BOTÕES DE AÇÃO RÁPIDA */}
                        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                          {isLembrete && (
                            <button
                              onClick={() => handleConcluirCompromisso(compId)}
                              className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border border-emerald-500/20 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Concluir
                            </button>
                          )}

                          {task.osId && (
                            <button
                              onClick={() => navigate(`/checkin?os=${task.osId}`)}
                              className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all"
                            >
                              <Wrench className="w-3.5 h-3.5" /> OS #{task.osNumero}
                            </button>
                          )}

                          {isPeca && (
                            <button
                              onClick={() => {
                                const phoneToUse = data.oficinaConfig?.whatsapp || '24999890127';
                                const msg = encodeURIComponent(`Olá! Gostaria de cotar a peça "${task.detalheItem || task.titulo}" referente à OS #${task.osNumero}.`);
                                window.open(`https://wa.me/55${phoneToUse}?text=${msg}`, '_blank');
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Cotar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* LISTA DE SUBTAREFAS DE OS (OPERAÇÃO DE SERVIÇOS) */}
          {(filtroCategoriaTarefa === 'todas' || filtroCategoriaTarefa === 'os_subtasks') && (
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-blue-500" />
                  <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
                    Passos e Subtarefas de OS em Andamento
                  </h3>
                  <span className="text-xs font-bold text-muted-foreground ml-2">
                    ({osSubtasks.filter(s => !s.completed).length} pendentes)
                  </span>
                </div>

                <button
                  onClick={() => navigate('/performance')}
                  className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all self-start sm:self-auto cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Central de Tarefas Diárias & Roteiro →</span>
                </button>
              </div>

              {osSubtasks.length === 0 ? (
                <p className="text-xs text-muted-foreground italic text-center py-6">Sem subtarefas operacionais cadastradas nas Ordens de Serviço ativas.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {osSubtasks.map(sub => (
                    <div 
                      key={sub.id} 
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        sub.completed ? 'bg-secondary/20 border-border/50 opacity-60' : 'bg-card border-border hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={sub.completed}
                          onChange={() => toggleSubtask(sub.osId, sub.itemId, sub.taskId)}
                          className="w-4 h-4 rounded border-border accent-primary cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className={`text-xs font-bold truncate ${sub.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                            {sub.label}
                          </p>
                          <p className="text-[10px] text-muted-foreground font-semibold">
                            OS #{formatOSNumber(sub.osNumero)} • {sub.veiculoNome}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => navigate(`/checkin?os=${sub.osId}`)}
                        className="text-[10px] font-black text-primary hover:underline shrink-0"
                      >
                        Ver OS
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* MODAL DE NOVO AGENDAMENTO */}
      {showNewModal && (
        <CadastroModal
          title="Novo Agendamento na Agenda"
          onChange={setModalValues}
          fields={formFields}
          onSave={handleSaveCompromisso}
          onClose={() => setShowNewModal(false)}
        />
      )}
    </div>
  );
}
