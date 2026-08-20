import { useState, useMemo, useRef, useEffect } from 'react';
import { Bell, Clock, Package, CheckCircle2, X, Timer, MessageCircle, Bot, Sparkles, Send, AlertTriangle, Repeat, Smartphone, ShieldCheck, BellRing, EyeOff, CheckCheck, RotateCcw, Share2, UserCheck, UserPlus, ShieldAlert } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { calculateOSDeadlineStats } from '@/lib/deadlineUtils';
import { getOverdueTasksAndParts } from '@/lib/overdueTaskManager';
import { getAgendaScheduleAlerts } from '@/lib/agendaNotificationUtils';
import { toast } from 'sonner';
import { updateAppBadge, requestNotificationPermission, getNotificationPermission, sendSystemNotification } from '@/lib/systemNotifications';
import { EncaminharWhatsAppModal, NotificationForWA } from './EncaminharWhatsAppModal';


interface Notification {
  id: string;
  type: 'estoque' | 'atraso' | 'aprovacao' | 'entrega' | 'sla' | 'cotacao' | 'pedir_peca' | 'tarefa' | 'usuario_pendente' | 'agenda_alerta';
  title: string;
  description: string;
  carlosInsight: string; // Explicação inteligente do Carlos IA
  whatsappMsg: string; // Mensagem formatada p/ WhatsApp
  clienteNome?: string;
  clienteTelefone?: string;
  mecanicoNome?: string;
  mecanicoTelefone?: string;
  isUserApproval?: boolean;
  usuarioId?: string;
  usuarioNome?: string;
  usuarioPerfil?: string;
  icon: React.ReactNode;
  color: string;
  action?: () => void;
}

export function NotificationBell() {
  const { data, setIntervaloNotificacaoAtrasos } = useApp();
  const { aprovarUsuario, isAdmin, isGerente } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(getNotificationPermission());
  const ref = useRef<HTMLDivElement>(null);

  // Estado para o Modal de Encaminhamento via WhatsApp
  const [waModalNotif, setWaModalNotif] = useState<NotificationForWA | null>(null);

  // Estado para armazenar IDs de notificações desativadas / vistas pelo usuário
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mecanicaflow_dismissed_notifications') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mecanicaflow_dismissed_notifications', JSON.stringify(dismissedIds));
    } catch (e) {
      console.error('Erro ao salvar notificações salvas:', e);
    }
  }, [dismissedIds]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const gestorTelefone = data.oficinaConfig?.whatsapp || '24999890127';
  const intervalMinutos = data.oficinaConfig?.intervaloNotificacaoAtrasosMinutos ?? 10;

  const sendToWhatsApp = (phone: string | undefined, message: string, recipientName: string = 'Gestor') => {
    const targetPhone = (phone || gestorTelefone).replace(/\D/g, '');
    const encodedMsg = encodeURIComponent(message);
    const url = `https://wa.me/55${targetPhone}?text=${encodedMsg}`;
    window.open(url, '_blank');
    toast.success(`Notificação da Carlos IA disparada via WhatsApp para o ${recipientName}!`);
  };

  const handleDismiss = (id: string, title?: string) => {
    setDismissedIds(prev => (prev.includes(id) ? prev : [...prev, id]));
    toast.success(`Notificação desativada: "${title || 'Marcada como vista'}"`);
  };

  const handleResetDismissed = () => {
    setDismissedIds([]);
    toast.info('Todas as notificações desativadas foram restauradas!');
  };

  const overdueItems = useMemo(() => getOverdueTasksAndParts(data), [data]);

  const notifications = useMemo<Notification[]>(() => {
    const notifs: Notification[] = [];

    // --- NOVO: USUÁRIOS AGUARDANDO LIBERAÇÃO DE ENTRADA NO SISTEMA (PRIORIDADE ALTA) ---
    const usuariosPendentes = data.usuarios.filter(u => (!u.ativo || u.aguardandoAprovacao) && u.id !== 'u1');
    usuariosPendentes.forEach(u => {
      const cargoLabel = u.perfil === 'admin' ? 'Administrador' : u.perfil === 'gerente' ? 'Gerente' : u.perfil === 'mecanico' ? 'Mecânico' : 'Caixa / Recepção';
      const title = `👤 LIBERAR ENTRADA: ${u.nome.toUpperCase()}`;
      const description = `Novo cadastro (${cargoLabel}). Clique em Liberar Entrada para autorizar o acesso.`;
      const carlosInsight = `🤖 Carlos IA: "O colaborador '${u.nome}' realizou o cadastro como ${cargoLabel}. O acesso está bloqueado até que você autorize a entrada dele no sistema. Clique em 'Liberar Entrada' para ativar!"`;
      const whatsappMsg = `🤖 *CARLOS IA - SOLICITAÇÃO DE ACESSO AO SISTEMA*\n\n` +
        `👤 *Novo Colaborador:* ${u.nome}\n` +
        `💼 *Cargo Solicitado:* ${cargoLabel}\n` +
        `📱 *WhatsApp/Tel:* ${u.telefone || 'Não informado'}\n` +
        `📅 *Data do Cadastro:* ${new Date(u.criadoEm || Date.now()).toLocaleDateString('pt-BR')}\n\n` +
        `⚠️ *Status:* Aguardando autorização do Gestor para entrar.\n\n` +
        `_Enviado via Painel CARCONTROL_`;

      notifs.push({
        id: `user-pending-${u.id}`,
        type: 'usuario_pendente',
        title,
        description,
        carlosInsight,
        whatsappMsg,
        clienteNome: u.nome,
        clienteTelefone: u.telefone,
        isUserApproval: true,
        usuarioId: u.id,
        usuarioNome: u.nome,
        usuarioPerfil: cargoLabel,
        icon: <UserPlus className="w-4 h-4 text-amber-500" />,
        color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
        action: () => {
          navigate('/configuracoes');
          setOpen(false);
        }
      });
    });

    // --- 0. TAREFAS ATRASADAS E PEDIDOS DE PEÇAS ("PEDIR PEÇA") ---
    overdueItems.forEach(item => {
      if (item.categoria === 'pedir_peca') {
        const title = `🚨 PEDIR PEÇA: ${item.detalheItem || item.titulo}`;
        const description = item.descricao;
        const carlosInsight = `🤖 Carlos IA: "A peça '${item.detalheItem || 'componente'}' referente à OS #${item.osNumero} ainda não foi solicitada! Dispare a cotação no WhatsApp das autopeças parceiras para não travar a rampa."`;
        const whatsappMsg = `🤖 *ALERTA CARLOS IA - PEDIDO DE PEÇA PENDENTE*\n\n` +
          `📦 *Peça a Pedir:* ${item.detalheItem}\n` +
          `*OS:* #${String(item.osNumero || 0).padStart(4, '0')}\n` +
          `*Veículo:* ${item.veiculoNome || 'N/I'}\n` +
          `*Cliente:* ${item.clienteNome || 'N/I'}\n\n` +
          `💡 *Ação Recomendada:*\nSolicitar cotação urgente de peças junto aos fornecedores.\n\n` +
          `_Enviado via Painel Mazinho Car Service_`;

        notifs.push({
          id: item.id,
          type: 'pedir_peca',
          title,
          description,
          carlosInsight,
          whatsappMsg,
          clienteTelefone: item.clienteTelefone,
          icon: <AlertTriangle className="w-4 h-4 text-amber-500" />,
          color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
          action: () => {
            if (item.osId) navigate(`/checkin?os=${item.osId}`);
            else navigate('/agenda');
            setOpen(false);
          }
        });
      } else if (item.categoria === 'compromisso_atrasado') {
        const title = `⏰ AGENDA ATRASADA: ${item.titulo}`;
        const description = item.descricao;
        const carlosInsight = `🤖 Carlos IA: "Este compromisso ultrapassou o horário previsto. Recomendo contatar o cliente ou atualizar o status para manter a agenda organizada."`;
        const whatsappMsg = `🤖 *ALERTA CARLOS IA - AGENDAMENTO ATRASADO*\n\n` +
          `📌 *Compromisso:* ${item.titulo}\n` +
          `*Detalhes:* ${item.descricao}\n` +
          `*Cliente:* ${item.clienteNome || 'N/I'}\n\n` +
          `_Enviado via Agenda Inteligente_`;

        notifs.push({
          id: item.id,
          type: 'tarefa',
          title,
          description,
          carlosInsight,
          whatsappMsg,
          clienteTelefone: item.clienteTelefone,
          icon: <Clock className="w-4 h-4 text-red-500" />,
          color: 'text-red-500 bg-red-500/10 border-red-500/20',
          action: () => { navigate('/agenda'); setOpen(false); }
        });
      }
    });

    // --- NOVO: ALERTAS PROGRAMADOS DA AGENDA (1 HORA ANTES, REFORÇO 30 MIN E ÚLTIMO AVISO 5 MIN) ---
    const agendaAlerts = getAgendaScheduleAlerts(data);
    agendaAlerts.forEach(alert => {
      const is5min = alert.stage === '5m' || alert.stage === 'agora';
      const is30min = alert.stage === '30m';
      const icon = is5min 
        ? <BellRing className="w-4 h-4 text-rose-500 animate-bounce" /> 
        : is30min 
        ? <AlertTriangle className="w-4 h-4 text-amber-500" /> 
        : <Clock className="w-4 h-4 text-sky-500" />;

      const color = is5min
        ? 'text-rose-500 bg-rose-500/10 border-rose-500/30'
        : is30min
        ? 'text-amber-500 bg-amber-500/10 border-amber-500/30'
        : 'text-sky-500 bg-sky-500/10 border-sky-500/30';

      notifs.push({
        id: alert.id,
        type: 'agenda_alerta',
        title: alert.titulo,
        description: alert.descricao,
        carlosInsight: alert.carlosInsight,
        whatsappMsg: alert.whatsappMsg,
        clienteNome: alert.clienteNome,
        clienteTelefone: alert.clienteTelefone,
        icon,
        color,
        action: () => {
          if (alert.compromisso.osId) navigate(`/checkin?os=${alert.compromisso.osId}`);
          else navigate('/agenda');
          setOpen(false);
        }
      });
    });

    // --- 1. ALERTAS DE SLA (PRAZOS) COM CARLOS IA ---
    data.ordensServico.forEach(os => {
      if (os.statusId === 'wf_finalizado' || os.statusId === 'wf_cancelado') return;
      
      const stats = calculateOSDeadlineStats(os);
      const cliente = data.clientes.find(c => c.id === os.clienteId);
      const carro = data.carros.find(c => c.id === os.carroId);
      const veiculoNome = carro ? `${carro.modelo} (${carro.placa})` : 'Veículo';

      if (stats && (stats.status === 'atencao' || stats.status === 'vencido')) {
        const isVencido = stats.status === 'vencido';
        const title = isVencido ? `OS #${os.numero} ATRASADA (${veiculoNome})` : `OS #${os.numero} com SLA Crítico`;
        const description = isVencido 
          ? 'Prazo estipulado ultrapassado!' 
          : `Restam apenas ${stats.minutosRestantes} min para entrega.`;

        const carlosInsight = isVencido
          ? `🤖 Carlos IA: "A OS #${os.numero} ultrapassou a meta de entrega. Recomendo avisar o cliente ${cliente?.nome || ''} imediatamente para remarcar a retirada ou priorizar na rampa."`
          : `🤖 Carlos IA: "Atenção gestor! Faltam ${stats.minutosRestantes} minutos para o prazo final da OS #${os.numero}. A equipe técnica deve focar na finalização."`;

        const whatsappMsg = `🤖 *ALERTAS CARLOS IA - MAZINHO CAR SERVICE*\n\n` +
          `⚠️ *Notificação de SLA de Produção*\n` +
          `*OS:* #${String(os.numero).padStart(4, '0')}\n` +
          `*Veículo:* ${veiculoNome}\n` +
          `*Cliente:* ${cliente?.nome || 'N/I'}\n` +
          `*Status:* ${isVencido ? '🚨 ATRASADA' : '⏰ PRAZO CRÍTICO'}\n\n` +
          `💡 *Parecer do Carlos IA:*\n"${carlosInsight.replace('🤖 Carlos IA: ', '')}"\n\n` +
          `_Enviado via Painel Mazinho Car Service_`;

        const mec = data.usuarios.find(u => u.id === os.mecanicoId);

        notifs.push({
          id: `sla-${os.id}`,
          type: 'sla',
          title,
          description,
          carlosInsight,
          whatsappMsg,
          clienteNome: cliente?.nome,
          clienteTelefone: cliente?.telefone,
          mecanicoNome: mec?.nome,
          mecanicoTelefone: mec?.telefone,
          icon: <Timer className="w-4 h-4" />,
          color: isVencido ? 'text-status-danger' : 'text-status-warning',
          action: () => { navigate(`/checkin?os=${os.id}`); setOpen(false); },
        });
      }
    });

    // --- 2. ESTOQUE BAIXO COM RECOMENDAÇÃO DO CARLOS IA ---
    const estoqueBaixo = data.produtos.filter(p => p.ativo && p.estoque <= p.estoqueMinimo);
    if (estoqueBaixo.length > 0) {
      const listaProdutos = estoqueBaixo.map(p => `• ${p.nome} (Estoque: ${p.estoque} | Mín: ${p.estoqueMinimo})`).join('\n');
      const carlosInsight = `🤖 Carlos IA: "Encontrei ${estoqueBaixo.length} produto(s) abaixo do limite mínimo. Sugiro disparar uma cotação com os fornecedores parceiros para evitar paralisação das OS."`;

      const whatsappMsg = `🤖 *CARLOS IA - ALERTA DE REPOSIÇÃO DE ESTOQUE*\n\n` +
        `📦 *Produtos Necessitando Cotação Urgentemente:*\n${listaProdutos}\n\n` +
        `💡 *Análise do Carlos IA:*\n"Reposção necessária para manter o fluxo continuo na oficina sinergicamente com a demanda da semana."\n\n` +
        `_Enviado via Sistema Mazinho Car Service_`;

      notifs.push({
        id: 'estoque',
        type: 'estoque',
        title: `${estoqueBaixo.length} produto(s) com estoque crítico`,
        description: estoqueBaixo.map(p => p.nome).slice(0, 2).join(', ') + (estoqueBaixo.length > 2 ? '...' : ''),
        carlosInsight,
        whatsappMsg,
        icon: <Package className="w-4 h-4" />,
        color: 'text-status-danger',
        action: () => { navigate('/estoque'); setOpen(false); },
      });
    }

    // --- 3. OS AGUARDANDO APROVAÇÃO COM PARECER DO CARLOS IA ---
    const aguardando = data.ordensServico.filter(os => os.statusId === 'wf_orcamento' && !os.aprovadoPeloCliente);
    if (aguardando.length > 0) {
      const osExemplo = aguardando[0];
      const cliente = data.clientes.find(c => c.id === osExemplo.clienteId);
      const carro = data.carros.find(c => c.id === osExemplo.carroId);

      const carlosInsight = `🤖 Carlos IA: "Temos ${aguardando.length} orçamento(s) pendente(s). Enviar uma mensagem amigável pelo WhatsApp aumenta em 65% a taxa de aprovação no mesmo dia!"`;

      const whatsappMsg = `🤖 *CARLOS IA - LEMBRETE DE APROVAÇÃO DE ORÇAMENTO*\n\n` +
        `📋 *Orçamentos Pendentes:* ${aguardando.length} OS(s)\n` +
        (osExemplo ? `*Destaque OS #${osExemplo.numero}:* ${cliente?.nome || 'Cliente'} - ${carro?.modelo || 'Veículo'}\n` : '') +
        `\n💡 *Dica do Carlos IA:*\n"Entre em contato com os clientes para apresentar as facilidades de pagamento em até 10x no cartão ou desconto no PIX."`;

      notifs.push({
        id: 'aprovacao',
        type: 'aprovacao',
        title: `${aguardando.length} OS aguardando aprovação`,
        description: aguardando.map(os => `OS #${String(os.numero).padStart(4, '0')}`).join(', '),
        carlosInsight,
        whatsappMsg,
        icon: <Clock className="w-4 h-4" />,
        color: 'text-status-warning',
        action: () => { navigate('/checkin'); setOpen(false); },
      });
    }

    // --- 4. VEÍCULOS PRONTOS PARA ENTREGA ---
    const entrega = data.ordensServico.filter(os => os.statusId === 'wf_finalizado');
    if (entrega.length > 0) {
      const carlosInsight = `🤖 Carlos IA: "${entrega.length} veículo(s) pronto(s) para entrega. Ações de avisar o cliente rapidamente liberam espaço no pátio e aceleram o faturamento da oficina."`;

      const whatsappMsg = `🤖 *CARLOS IA - VEÍCULOS PRONTOS PARA RETIRADA*\n\n` +
        `✅ *Veículos Concluídos no Pátio:* ${entrega.length}\n` +
        `*OS:* ${entrega.map(os => `#${os.numero}`).join(', ')}\n\n` +
        `💡 *Orientação Carlos IA:*\n"Disparar aviso de pronto p/ os clientes via WhatsApp com chave PIX de quitação."`;

      notifs.push({
        id: 'entrega',
        type: 'entrega',
        title: `${entrega.length} veículo(s) pronto(s) p/ entrega`,
        description: entrega.map(os => `OS #${String(os.numero).padStart(4, '0')}`).join(', '),
        carlosInsight,
        whatsappMsg,
        icon: <CheckCircle2 className="w-4 h-4" />,
        color: 'text-status-success',
        action: () => { navigate('/'); setOpen(false); },
      });
    }

    // --- 5. COTAÇÃO VERIFICADA E APROVADA PELO GESTOR ---
    const cotacoesAprovadas = data.ordensServico.filter(os => os.cotacaoAprovadaGestor);
    cotacoesAprovadas.forEach(os => {
      const cliente = data.clientes.find(c => c.id === os.clienteId);
      const carro = data.carros.find(c => c.id === os.carroId);
      const veiculoInfo = carro ? `${carro.modelo} (${carro.placa})` : 'Veículo';

      const title = `✅ COTAÇÃO VERIFICADA: OS #${String(os.numero).padStart(4, '0')}`;
      const description = `A cotação foi aprovada pelo gestor. Pronta para mandar para o cliente!`;
      const carlosInsight = `🤖 Carlos IA: "A cotação da OS #${String(os.numero).padStart(4, '0')} foi verificada e aprovada pelo gestor (${os.cotacaoEstrategia || 'Rateio'}). A proposta comercial já pode ser enviada ao cliente!"`;

      const whatsappMsg = `🤖 *CARLOS IA - COTAÇÃO APROVADA PELO GESTOR*\n\n` +
        `✅ *OS:* #${String(os.numero).padStart(4, '0')}\n` +
        `🚗 *Veículo:* ${veiculoInfo}\n` +
        `👤 *Cliente:* ${cliente?.nome || 'Cliente'}\n` +
        `📋 *Estratégia:* ${os.cotacaoEstrategia === 'rateio' ? 'Rateio Inteligente' : os.cotacaoEstrategia === 'melhor_total' ? 'Melhor Pacote Único' : 'Seleção Manual'}\n\n` +
        `💡 *Status:* Cotação verificada e liberada. Pronta para enviar a proposta ao cliente!`;

      notifs.push({
        id: `cotacao-aprovada-${os.id}`,
        type: 'cotacao',
        title,
        description,
        carlosInsight,
        whatsappMsg,
        clienteNome: cliente?.nome,
        clienteTelefone: cliente?.telefone,
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
        color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
        action: () => { navigate(`/checkin?os=${os.id}`); setOpen(false); },
      });
    });

    return notifs.filter(n => !dismissedIds.includes(n.id));
  }, [data, overdueItems, navigate, dismissedIds]);

  const count = notifications.length;

  const handleDismissAll = () => {
    const allIds = notifications.map(n => n.id);
    setDismissedIds(prev => Array.from(new Set([...prev, ...allIds])));
    toast.success('Todas as notificações foram marcadas como vistas!');
  };

  // Sincronizar Badge do App no ícone do Celular/Dispositivo (Solução 3)
  useEffect(() => {
    updateAppBadge(count);
  }, [count]);

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifPermission(res);
    if (res === 'granted') {
      toast.success('Notificações no Celular ativadas com sucesso!');
    } else if (res === 'denied') {
      toast.error('Permissão bloqueada no seu navegador. Ative em Configurações do Navegador.');
    }
  };

  const handleTestNotification = async () => {
    const sent = await sendSystemNotification({
      title: '🚨 CARCONTROL | Lembrete de Teste',
      body: 'Este é um exemplo de card de notificação em tempo real no seu celular ou computador!',
      tag: 'teste-notif',
      dataUrl: '/agenda'
    });
    if (sent) {
      toast.success('Notificação enviada para a tela do seu celular/computador!');
    } else {
      toast.error('Não foi possível enviar a notificação. Verifique as permissões.');
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-xl hover:bg-secondary text-foreground transition-all duration-200"
        title="Central de Notificações Carlos IA"
      >
        <Bell className="w-5 h-5" />
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-primary text-primary-foreground text-[10px] font-black rounded-full flex items-center justify-center animate-pulse shadow-md">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-card border border-border rounded-2xl shadow-2xl z-50 overflow-hidden">
          {/* Header do Menu */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-gradient-to-r from-primary/10 via-secondary to-secondary/50">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center border border-primary/30">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-foreground block">Notificações Inteligentes</span>
                <span className="text-[10px] text-primary font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Curadoria Carlos IA • {count} alerta(s)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {count > 0 && (
                <button
                  onClick={handleDismissAll}
                  className="px-2 py-1 bg-secondary hover:bg-primary/20 text-muted-foreground hover:text-primary text-[10px] font-bold rounded-lg border border-border flex items-center gap-1 transition-colors"
                  title="Marcar todas as notificações como vistas"
                >
                  <CheckCheck className="w-3 h-3 text-primary" /> Limpar Todas
                </button>
              )}
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Banner de Status de Notificação no Celular / System Push (Solução 2) */}
          <div className="p-3 bg-primary/10 border-b border-primary/20 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px]">
              <Smartphone className="w-4 h-4 text-primary shrink-0" />
              <div>
                <p className="font-bold text-foreground">Alertas no Celular / Tela de Bloqueio</p>
                <p className="text-[10px] text-muted-foreground">
                  {notifPermission === 'granted' 
                    ? 'Permissão ativa no navegador' 
                    : notifPermission === 'denied' 
                    ? 'Bloqueado no navegador' 
                    : 'Ainda não configurado'}
                </p>
              </div>
            </div>
            
            {notifPermission === 'granted' ? (
              <button
                onClick={handleTestNotification}
                className="px-2.5 py-1 bg-primary/20 hover:bg-primary/30 text-primary rounded-lg text-[10px] font-bold border border-primary/30 transition-transform active:scale-95 flex items-center gap-1 shrink-0"
                title="Disparar um card de teste para verificar como aparece no celular"
              >
                <BellRing className="w-3 h-3" /> Testar Card
              </button>
            ) : (
              <button
                onClick={handleEnableNotifications}
                className="px-2.5 py-1 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-[10px] font-black transition-transform active:scale-95 shadow-sm shrink-0 flex items-center gap-1"
                title="Ativar permissão de notificações do sistema no navegador"
              >
                <ShieldCheck className="w-3 h-3" /> Ativar
              </button>
            )}
          </div>

          {/* Controle de Recorrência de Notificações */}
          <div className="p-2.5 bg-secondary/50 border-b border-border flex items-center justify-between text-[10px] font-bold">
            <div className="flex items-center gap-1.5 text-foreground">
              <Repeat className="w-3.5 h-3.5 text-primary animate-spin" style={{ animationDuration: '6s' }} />
              <span>Avisos de Atrasos / Pedir Peça:</span>
            </div>
            <div className="flex items-center gap-1">
              {[
                { label: '10 min', value: 10 },
                { label: '30 min', value: 30 },
                { label: 'Off', value: 0 }
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setIntervaloNotificacaoAtrasos(opt.value)}
                  className={`px-2 py-1 rounded-md transition-all font-black ${
                    intervalMinutos === opt.value
                      ? 'bg-primary text-white shadow-sm'
                      : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                  title={`Notificar pendências a cada ${opt.label}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lista de Notificações */}
          {notifications.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-2xl mx-auto flex items-center justify-center border border-emerald-500/20">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-foreground">Tudo sob controle!</p>
              <p className="text-xs text-muted-foreground">O Carlos IA não identificou novos gargalos no pátio, peças pendentes ou cadastros aguardando aprovação.</p>
              {dismissedIds.length > 0 && (
                <button
                  onClick={handleResetDismissed}
                  className="mt-2 px-3 py-1.5 bg-secondary hover:bg-muted text-foreground text-xs font-bold rounded-xl border border-border flex items-center gap-1.5 mx-auto transition-transform active:scale-95"
                  title="Restaurar lista de notificações que você marcou como vistas"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-primary" /> Restaurar notificações desativadas ({dismissedIds.length})
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto divide-y divide-border">
              {notifications.map(n => (
                <div key={n.id} className={`p-3.5 hover:bg-secondary/40 transition-colors space-y-2.5 ${n.isUserApproval ? 'bg-amber-500/5' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={n.action} className="flex items-start gap-2.5 text-left group flex-1">
                      <div className={`mt-0.5 p-1.5 rounded-lg bg-secondary border border-border ${n.color}`}>
                        {n.icon}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">{n.title}</p>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">{n.description}</p>
                      </div>
                    </button>

                    {/* Botão de Desativar Notificação */}
                    <button
                      onClick={() => handleDismiss(n.id, n.title)}
                      className="px-2 py-1 bg-secondary hover:bg-red-500/10 hover:text-red-500 text-muted-foreground rounded-lg text-[10px] font-bold border border-border flex items-center gap-1 transition-all shrink-0"
                      title="Desativar notificação (marcar como vista / resolvida)"
                    >
                      <EyeOff className="w-3 h-3" /> Desativar
                    </button>
                  </div>

                  {/* Card Explicativo Carlos IA */}
                  <div className={`p-2.5 rounded-xl border space-y-2 ${n.isUserApproval ? 'bg-amber-500/10 border-amber-500/20' : 'bg-primary/5 border-primary/15'}`}>
                    <p className="text-[11px] font-medium text-foreground/90 leading-relaxed italic">
                      "{n.carlosInsight.replace('🤖 Carlos IA: ', '')}"
                    </p>

                    {/* SEÇÃO ESPECÍFICA PARA LIBERAÇÃO DE USUÁRIOS */}
                    {n.isUserApproval && n.usuarioId ? (
                      <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            aprovarUsuario(n.usuarioId!);
                            handleDismiss(n.id, n.title);
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-black flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
                          title="Autorizar e ativar a conta deste usuário agora"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> LIBERAR ENTRADA (ATIVAR)
                        </button>

                        <button
                          onClick={n.action}
                          className="text-[10px] font-bold text-muted-foreground hover:text-foreground underline"
                        >
                          Gerenciar Módulos →
                        </button>
                      </div>
                    ) : (
                      /* Ações Padrão - Direct WhatsApp & Marcar como Visto */
                      <div className="flex items-center justify-between pt-1 border-t border-primary/10 gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={n.action}
                            className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                          >
                            Ver Detalhes →
                          </button>
                          
                          <button
                            onClick={() => handleDismiss(n.id, n.title)}
                            className="text-[10px] font-bold text-muted-foreground hover:text-emerald-500 flex items-center gap-1 transition-colors"
                            title="Marcar como visto / realizado"
                          >
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Visto
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setWaModalNotif(n)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-transform active:scale-95 shadow-sm"
                            title="Escolher destinatário (Mecânico, Gestor, Cliente, Comercial) e enviar via WhatsApp"
                          >
                            <Share2 className="w-3 h-3" /> Encaminhar WhatsApp
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal para Escolher Destinatário e Encaminhar via WhatsApp */}
      <EncaminharWhatsAppModal
        notification={waModalNotif}
        onClose={() => setWaModalNotif(null)}
      />
    </div>
  );
}