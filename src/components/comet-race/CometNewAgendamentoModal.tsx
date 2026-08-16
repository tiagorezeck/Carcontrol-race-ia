import React, { useState, useMemo } from 'react';
import { X, Calendar, Car, User, Phone, Clock, Save, Plus, Wrench, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { OrdemServico, Cliente, Carro } from '@/types/mecanicaflow';
import { toast } from 'sonner';
import { cometAudio } from '@/utils/cometAudio';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/SearchableCombobox';

interface CometNewAgendamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const CAR_COLORS_OPTIONS = [
  { hex: '#38bdf8', label: 'Azul Cyan' },
  { hex: '#ef4444', label: 'Vermelho Racing' },
  { hex: '#eab308', label: 'Amarelo Ouro' },
  { hex: '#10b981', label: 'Verde Esmeralda' },
  { hex: '#f97316', label: 'Laranja McLaren' },
  { hex: '#8b5cf6', label: 'Roxo Hyper' },
  { hex: '#ec4899', label: 'Rosa Magenta' },
  { hex: '#64748b', label: 'Cinza Nardo' },
];

export const CometNewAgendamentoModal: React.FC<CometNewAgendamentoModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { data, setData } = useApp();

  const [placa, setPlaca] = useState('');
  const [modelo, setModelo] = useState('');
  const [marca, setMarca] = useState('');
  const [corCarro, setCorCarro] = useState('#38bdf8');
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const [dataAgendamento, setDataAgendamento] = useState(todayStr);
  const [horaAgendamento, setHoraAgendamento] = useState('09:00');
  const [observacoes, setObservacoes] = useState('');
  const [mecanicoId, setMecanicoId] = useState('team');

  const clienteOptions = useMemo<ComboboxOption[]>(() => {
    return (data.clientes || []).map(c => ({
      value: c.nome,
      label: c.nome,
      sublabel: c.telefone || undefined,
      badge: 'Cliente Cadastrado'
    }));
  }, [data.clientes]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!placa.trim()) {
      toast.error('Informe a placa do veículo.');
      return;
    }

    if (!modelo.trim()) {
      toast.error('Informe o modelo do veículo.');
      return;
    }

    if (!clienteNome.trim()) {
      toast.error('Informe o nome do cliente.');
      return;
    }

    const placaClean = placa.trim().toUpperCase();
    const dataHoraFormatted = `${dataAgendamento}T${horaAgendamento}:00`;

    // Localizar ou criar cliente
    const cliente = (data.clientes || []).find(c => c.nome.toLowerCase() === clienteNome.trim().toLowerCase());
    let clienteId = cliente?.id;
    const novosClientes = [...(data.clientes || [])];

    if (!clienteId) {
      clienteId = crypto.randomUUID();
      const novoCliente: Cliente = {
        id: clienteId,
        nome: clienteNome.trim(),
        telefone: clienteTelefone.trim() || '(11) 99999-0000',
        criadoEm: new Date().toISOString()
      };
      novosClientes.push(novoCliente);
    }

    // Localizar ou criar carro
    const carro = (data.carros || []).find(c => c.placa.toUpperCase() === placaClean);
    let carroId = carro?.id;
    const novosCarros = [...(data.carros || [])];

    if (!carroId) {
      carroId = crypto.randomUUID();
      const novoCarro: Carro = {
        id: carroId,
        clienteId: clienteId,
        placa: placaClean,
        marca: marca.trim() || 'Multimarcas',
        modelo: modelo.trim(),
        ano: new Date().getFullYear(),
        cor: corCarro,
        km: 0
      };
      novosCarros.push(novoCarro);
    }

    // Criar Ordem de Serviço com Status Agendamento (Estacionamento)
    const novoContador = (data.contadorOS || 100) + 1;
    const novaOS: OrdemServico = {
      id: crypto.randomUUID(),
      numero: novoContador,
      checkInId: '',
      carroId: carroId,
      clienteId: clienteId,
      statusId: 'wf_agendamento',
      itens: [],
      aprovadoPeloCliente: false,
      dataCriacao: new Date().toISOString(),
      dataAgendamento: dataHoraFormatted,
      dataPrevistaInicio: dataHoraFormatted,
      tempoDecorrido: 0,
      timerAtivo: false,
      mecanicoId: mecanicoId !== 'team' ? mecanicoId : undefined,
      observacoes: observacoes.trim() || 'Serviço agendado no CarControl',
      historicoStatus: [
        {
          statusId: 'wf_agendamento',
          data: new Date().toISOString(),
          tipoTempo: 'parado'
        }
      ]
    };

    setData(prev => ({
      ...prev,
      contadorOS: novoContador,
      clientes: novosClientes,
      carros: novosCarros,
      ordensServico: [novaOS, ...prev.ordensServico]
    }));

    cometAudio.playPitWallBeep(true);
    toast.success(`🚗 Veículo ${placaClean} agendado com sucesso!`, {
      description: 'O agendamento foi registrado e adicionado à fila do Estacionamento do Race Control.'
    });

    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div 
        className="bg-[#0b1329] border border-amber-500/50 w-full max-w-xl rounded-2xl p-6 shadow-2xl text-slate-100 space-y-5 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white uppercase tracking-wide">
                  AGENDAR CARRO NO ESTACIONAMENTO
                </h2>
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded-full">
                  CARCONTROL
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Cadastre um novo veículo agendado para o Estacionamento do Race Control
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Section: Veículo */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 font-mono font-black uppercase tracking-wider text-[11px]">
              <Car className="w-4 h-4" />
              <span>DADOS DO VEÍCULO</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  PLACA DO CARRO *
                </label>
                <input
                  type="text"
                  required
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                  placeholder="ABC-1D23"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg font-mono font-black text-amber-300 text-sm tracking-wider focus:outline-none"
                />
              </div>

              <div className="col-span-1 sm:col-span-2">
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  MODELO / VERSÃO *
                </label>
                <input
                  type="text"
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ex: Honda Civic 2.0 EXL"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg text-slate-100 font-bold text-xs focus:outline-none"
                />
              </div>
            </div>

            {/* Cor do Carro */}
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                COR DO VEÍCULO (RACE CONTROL)
              </label>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {CAR_COLORS_OPTIONS.map(c => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setCorCarro(c.hex)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      corCarro === c.hex ? 'scale-110 border-white ring-2 ring-amber-400' : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Section: Cliente */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 font-mono font-black uppercase tracking-wider text-[11px]">
              <User className="w-4 h-4" />
              <span>DADOS DO CLIENTE</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  NOME DO CLIENTE *
                </label>
                <SearchableCombobox
                  options={clienteOptions}
                  value={clienteNome}
                  onChange={(val) => {
                    setClienteNome(val);
                    const existing = (data.clientes || []).find(c => c.nome.toLowerCase() === val.toLowerCase() || c.id === val);
                    if (existing) {
                      setClienteNome(existing.nome);
                      if (existing.telefone) setClienteTelefone(existing.telefone);
                    }
                  }}
                  placeholder="Digite o nome ou busque..."
                  allowCustom={true}
                  customBadgeText="Novo / Lead"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  TELEFONE / WHATSAPP
                </label>
                <input
                  type="text"
                  value={clienteTelefone}
                  onChange={(e) => setClienteTelefone(e.target.value)}
                  placeholder="(11) 98765-4321"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg text-slate-100 font-bold text-xs focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section: Horário & Serviço */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-mono font-black uppercase tracking-wider text-[11px]">
              <Clock className="w-4 h-4" />
              <span>DATA & SERVIÇO SOLICITADO</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  DATA DO AGENDAMENTO
                </label>
                <input
                  type="date"
                  required
                  value={dataAgendamento}
                  onChange={(e) => setDataAgendamento(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-emerald-300 font-mono font-bold text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                  HORÁRIO PREVISTO
                </label>
                <input
                  type="time"
                  required
                  value={horaAgendamento}
                  onChange={(e) => setHoraAgendamento(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-emerald-300 font-mono font-bold text-xs focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-slate-400 mb-1">
                SERVIÇO / DIAGNÓSTICO SOLICITADO
              </label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Ex: Revisão preventiva de freios, alinhamento 3D e troca de óleo."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-slate-100 text-xs focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
            >
              VOLTAR AO RACE CONTROL
            </button>

            <button
              type="submit"
              className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-amber-500/20 transition-all active:scale-95 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>CONFIRMAR AGENDAMENTO</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
