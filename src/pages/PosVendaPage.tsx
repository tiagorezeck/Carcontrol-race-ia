import { useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
  CalendarClock, Phone, MessageSquare, Car, AlertCircle, 
  CheckCircle2, Clock, History, UserCheck, Plus, X, Cake,
  TrendingUp, HeartHandshake, Star, ArrowRight, Trophy, MessageCircle, AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';
import type { Lead, Cliente, Carro, OrdemServico } from '@/types/mecanicaflow';

interface PosVendaItem {
  id: string;
  tipo: string;
  label: string;
  carro?: Carro;
  cliente?: Cliente;
  diasRestantes?: number;
  dataAlerta?: Date;
  os?: OrdemServico;
  status?: string;
  icon?: JSX.Element;
  color?: string;
}

const PosVendaPage = () => {
  const { data, setData } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const clienteIdParam = searchParams.get('clienteId');

  const agenda = useMemo(() => {
    const hoje = new Date();
    const lista: PosVendaItem[] = [];

    // 1. Alertas de Revisão (6 meses após última OS)
    data.carros.forEach(carro => {
      const cliente = data.clientes.find(c => c.id === carro.clienteId);
      const ultimaOS = data.ordensServico
        .filter(os => os.carroId === carro.id && os.statusId === 'st6')
        .sort((a, b) => new Date(b.dataFinalizacao || b.dataCriacao).getTime() - new Date(a.dataFinalizacao || a.dataCriacao).getTime())[0];

      if (ultimaOS) {
        const dataBase = new Date(ultimaOS.dataFinalizacao || ultimaOS.dataCriacao);
        const dataRevisao = new Date(dataBase);
        dataRevisao.setMonth(dataRevisao.getMonth() + 6);
        
        const diasParaRevisao = Math.ceil((dataRevisao.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diasParaRevisao <= 15 || (clienteIdParam && cliente?.id === clienteIdParam)) {
          lista.push({
            id: `rev-${carro.id}`,
            tipo: 'revisao',
            label: 'Revisão Preventiva',
            carro,
            cliente,
            dataAlerta: dataRevisao,
            diasRestantes: diasParaRevisao,
            status: diasParaRevisao <= 0 ? 'vencido' : 'alerta',
            icon: <CalendarClock className="w-6 h-6" />,
            color: 'bg-primary/10 text-primary'
          });
        }
      }
    });

    // 2. Pesquisa de Satisfação (Até 3 dias após finalização)
    data.ordensServico.filter(os => os.statusId === 'st6' && os.dataFinalizacao).forEach(os => {
      const dataFin = new Date(os.dataFinalizacao!);
      const diffDias = Math.ceil((hoje.getTime() - dataFin.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDias >= 1 && diffDias <= 3) {
        const cliente = data.clientes.find(c => c.id === os.clienteId);
        const carro = data.carros.find(c => c.id === os.carroId);
        lista.push({
          id: `sat-${os.id}`,
          tipo: 'satisfacao',
          label: 'Pesquisa de Satisfação',
          os,
          cliente,
          carro,
          status: 'alerta',
          icon: <Star className="w-6 h-6" />,
          color: 'bg-emerald-500/10 text-emerald-500'
        });
      }
    });

    // 3. Retorno Comercial (30 dias após finalização)
    data.ordensServico.filter(os => os.statusId === 'st6' && os.dataFinalizacao).forEach(os => {
      const dataFin = new Date(os.dataFinalizacao!);
      const diffDias = Math.ceil((hoje.getTime() - dataFin.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDias >= 28 && diffDias <= 32) {
        const cliente = data.clientes.find(c => c.id === os.clienteId);
        const carro = data.carros.find(c => c.id === os.carroId);
        lista.push({
          id: `ret-${os.id}`,
          tipo: 'retorno',
          label: 'Retorno Comercial (30 dias)',
          os,
          cliente,
          carro,
          status: 'alerta',
          icon: <HeartHandshake className="w-6 h-6" />,
          color: 'bg-blue-500/10 text-blue-500'
        });
      }
    });

    // 4. Alertas de Aniversário
    data.clientes.forEach(cliente => {
      if (cliente.dataNascimento) {
        const niver = new Date(cliente.dataNascimento);
        if (niver.getMonth() === hoje.getMonth() && niver.getDate() === hoje.getDate()) {
          lista.push({
            id: `bday-${cliente.id}`,
            tipo: 'aniversario',
            label: 'Aniversariante do Dia',
            cliente,
            status: 'alerta',
            icon: <Cake className="w-6 h-6" />,
            color: 'bg-rose-500/10 text-rose-500'
          });
        }
      }
    });

    // Se um cliente específico veio da URL (Cadastros) e ainda não está na lista, adiciona item dedicado
    if (clienteIdParam && !lista.some(item => item.cliente?.id === clienteIdParam)) {
      const clienteAlvo = data.clientes.find(c => c.id === clienteIdParam);
      if (clienteAlvo) {
        const carroAlvo = data.carros.find(c => c.clienteId === clienteAlvo.id);
        lista.unshift({
          id: `manual-${clienteAlvo.id}`,
          tipo: 'manual',
          label: 'Acompanhamento de Pós-Venda / Inatividade',
          cliente: clienteAlvo,
          carro: carroAlvo,
          dataAlerta: hoje,
          diasRestantes: 0,
          status: 'urgente',
          icon: <AlertCircle className="w-6 h-6" />,
          color: 'bg-amber-500/10 text-amber-500'
        });
      }
    }

    // Se o clienteIdParam foi passado, coloca esse cliente no topo da lista
    if (clienteIdParam) {
      lista.sort((a, b) => {
        if (a.cliente?.id === clienteIdParam) return -1;
        if (b.cliente?.id === clienteIdParam) return 1;
        return (a.diasRestantes || 0) - (b.diasRestantes || 0);
      });
    } else {
      lista.sort((a, b) => (a.diasRestantes || 0) - (b.diasRestantes || 0));
    }

    return lista;
  }, [data, clienteIdParam]);

  const enviarParaCRM = (item: PosVendaItem) => {
    if (!item.cliente) return;

    const novoLead: Lead = {
      id: crypto.randomUUID(),
      nome: item.cliente.nome,
      telefone: item.cliente.telefone,
      origem: 'Pós-Venda',
      veiculoInteresse: item.carro ? `${item.carro.marca} ${item.carro.modelo} (${item.label})` : item.label,
      statusId: data.crmStages[0].id,
      noFunil: false, // Vai para o Inbox do CRM
      categoria: 'pos_venda',
      clienteId: item.cliente.id,
      dataCriacao: new Date().toISOString(),
      ultimaInteracao: new Date().toISOString(),
      observacoes: `Gerado via Pós-Venda: ${item.label}. Cliente possui ${item.cliente.pontosFidelidade || 0} pontos.`
    };

    setData(prev => ({
      ...prev,
      leads: [...prev.leads, novoLead]
    }));

    toast.success(`${item.label} enviado para o Inbox do CRM!`);
    navigate('/crm');
  };

  const handleWhatsApp = (item: PosVendaItem) => {
    if (!item.cliente) return;
    const num = item.cliente.telefone.replace(/\D/g, '');
    const veiculo = item.carro ? `${item.carro.marca} ${item.carro.modelo}` : 'seu veículo';
    const msg = `Olá ${item.cliente.nome}! Tudo bem? Entramos em contato a respeito da revisão/pós-venda do ${veiculo}. Como podemos te atender hoje?`;
    window.open(`https://wa.me/55${num}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
          <CalendarClock className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-black text-foreground">Pós-Venda & Fidelização</h1>
          <p className="text-sm text-muted-foreground">Relacionamento inteligente com seus clientes</p>
        </div>
      </div>

      <div className="space-y-3">
        {agenda.map((item) => {
          const isSelected = clienteIdParam && item.cliente?.id === clienteIdParam;

          return (
            <div 
              key={item.id} 
              className={`bg-card border rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 group transition-all ${
                isSelected 
                  ? 'border-primary ring-2 ring-primary/40 shadow-lg shadow-primary/10 bg-primary/5' 
                  : 'border-border hover:border-primary/30'
              }`}
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
                {item.icon}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="font-bold text-foreground truncate">{item.cliente?.nome}</h3>
                  <span className={`status-badge text-[10px] ${item.color}`}>
                    {item.label}
                  </span>
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 text-amber-600 rounded-full border border-amber-500/20">
                    <Trophy className="w-3 h-3" />
                    <span className="text-[10px] font-black">{item.cliente?.pontosFidelidade || 0} pts</span>
                  </div>
                </div>
                {item.carro && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Car className="w-3 h-3" /> {item.carro.marca} {item.carro.modelo} — <span className="font-mono">{item.carro.placa}</span>
                  </p>
                )}

                {item.os?.avaliacaoSatisfacao && (
                  <div className="mt-2.5 bg-secondary/60 p-2.5 rounded-xl border border-border/60 text-[11px] space-y-1">
                    <div className="flex items-center justify-between font-bold text-amber-500">
                      <span>Média da Avaliação: {item.os.avaliacaoSatisfacao.mediaGeral || 5} ⭐</span>
                      {item.os.avaliacaoSatisfacao.origemLink && (
                        <span className="text-[9px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                          Resposta do Cliente
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px] text-muted-foreground font-medium pt-1">
                      <div>Atendimento: <strong className="text-foreground">{item.os.avaliacaoSatisfacao.atendimento}⭐</strong></div>
                      <div>Profissionais: <strong className="text-foreground">{item.os.avaliacaoSatisfacao.profissionais}⭐</strong></div>
                      <div>Qualidade: <strong className="text-foreground">{item.os.avaliacaoSatisfacao.qualidade}⭐</strong></div>
                      <div>Preço: <strong className="text-foreground">{item.os.avaliacaoSatisfacao.preco}⭐</strong></div>
                      <div>Prazo: <strong className="text-foreground">{item.os.avaliacaoSatisfacao.prazo}⭐</strong></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="text-left sm:text-right flex-shrink-0">
                {item.tipo === 'revisao' && item.dataAlerta && !isNaN(item.dataAlerta.getTime()) && (
                  <>
                    <p className="text-xs text-muted-foreground">Previsão</p>
                    <p className="text-sm font-bold text-foreground">{item.dataAlerta.toLocaleDateString('pt-BR')}</p>
                  </>
                )}
                {item.os && (
                  <>
                    <p className="text-xs text-muted-foreground">OS #{String(item.os.numero || '').padStart(4, '0')}</p>
                    {item.os.dataFinalizacao && !isNaN(new Date(item.os.dataFinalizacao).getTime()) && (
                      <p className="text-[10px] text-muted-foreground">
                        Finalizada em {new Date(item.os.dataFinalizacao).toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleWhatsApp(item)}
                  className="touch-button flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
                  title="Chamar no WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">WhatsApp</span>
                </button>

                <button 
                  onClick={() => enviarParaCRM(item)} 
                  className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-xs font-bold hover:opacity-90 transition-all"
                >
                  Criar Lead CRM <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        {agenda.length === 0 && (
          <div className="text-center py-16 bg-card border border-border border-dashed rounded-xl">
            <p className="text-muted-foreground">Nenhum alerta de relacionamento para hoje.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PosVendaPage;