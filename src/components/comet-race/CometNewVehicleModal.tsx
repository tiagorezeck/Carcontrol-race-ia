import React, { useState, useMemo } from 'react';
import { X, Plus, Car, User, Phone, Wrench, Calendar, CheckCircle2, ExternalLink } from 'lucide-react';
import { CometVehicle, VehicleStage } from '@/types/cometRace';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';

interface CometNewVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddVehicle: (vehicle: Partial<CometVehicle> & {
    clienteId?: string;
    carroId?: string;
    telefone?: string;
    defeito?: string;
    corCarro?: string;
    mecanicoId?: string;
  }) => void;
}

const CAR_COLOR_OPTIONS = [
  { label: 'Ciano Racer', hex: '#06b6d4' },
  { label: 'Vermelho Ferr.', hex: '#ef4444' },
  { label: 'Amarelo RBR', hex: '#eab308' },
  { label: 'Verde Sprint', hex: '#10b981' },
  { label: 'Laranja McLaren', hex: '#f97316' },
  { label: 'Azul Williams', hex: '#3b82f6' },
  { label: 'Roxo GT', hex: '#8b5cf6' },
  { label: 'Prata Metal', hex: '#94a3b8' },
];

export const CometNewVehicleModal: React.FC<CometNewVehicleModalProps> = ({
  isOpen,
  onClose,
  onAddVehicle,
}) => {
  const { data } = useApp();
  const navigate = useNavigate();

  const [selectedClienteId, setSelectedClienteId] = useState<string>('');
  const [clienteNome, setClienteNome] = useState('');
  const [telefone, setTelefone] = useState('');
  
  const [placa, setPlaca] = useState('');
  const [modelo, setModelo] = useState('');
  const [marca, setMarca] = useState('');
  const [corCarro, setCorCarro] = useState('#06b6d4');
  const [categoria, setCategoria] = useState<'GT3' | 'RALLY' | 'SEDAN' | 'SUV' | 'SUPERCAR'>('GT3');
  
  const [stage, setStage] = useState<VehicleStage>('wf_checkin');
  const [mecanicoId, setMecanicoId] = useState('');
  const [defeito, setDefeito] = useState('');

  const existingClientes = useMemo(() => data?.clientes || [], [data?.clientes]);
  const mecanicosList = useMemo(() => (data?.usuarios || []).filter(u => u.perfil === 'mecanico' && u.ativo), [data?.usuarios]);

  if (!isOpen) return null;

  const handleSelectExistingCliente = (id: string) => {
    setSelectedClienteId(id);
    if (id) {
      const found = existingClientes.find(c => c.id === id);
      if (found) {
        setClienteNome(found.nome);
        setTelefone(found.telefone || '');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placa || !modelo) return;

    onAddVehicle({
      placa: placa.toUpperCase().trim(),
      modelo: modelo.trim(),
      categoria,
      cliente: clienteNome || 'Cliente Cadastrado',
      clienteId: selectedClienteId || undefined,
      telefone: telefone || '(11) 99999-8888',
      stage,
      statusTexto: defeito || 'Nova Ordem de Serviço cadastrada via Race Control',
      corCarro,
      defeito: defeito || 'Revisão Geral do Veículo',
      mecanicoId: mecanicoId || undefined
    });

    // Reset fields
    setPlaca('');
    setModelo('');
    setMarca('');
    setClienteNome('');
    setTelefone('');
    setDefeito('');
    setSelectedClienteId('');
    onClose();
  };

  const handleOpenFullCheckinPage = () => {
    onClose();
    navigate('/checkin');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-[#0b1329] border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl text-slate-100 space-y-4 max-h-[90vh] overflow-y-auto scrollbar-thin">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl text-slate-950 font-black shadow">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                <span>Criar OS no CarControl</span>
                <span className="bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[9px] px-1.5 py-0.5 rounded font-mono">
                  Sincronizado 🏁
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                O veículo será registrado no CarControl e aparecerá imediatamente no circuito 3D.
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Cliente Info Section */}
          <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 flex items-center gap-1">
              <User className="w-3 h-3" />
              <span>Informações do Cliente</span>
            </span>

            {existingClientes.length > 0 && (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Selecionar Cliente Existente (Opcional)
                </label>
                <select
                  value={selectedClienteId}
                  onChange={(e) => handleSelectExistingCliente(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                >
                  <option value="">-- Novo Cliente --</option>
                  {existingClientes.map(c => (
                    <option key={c.id} value={c.id}>{c.nome} {c.telefone ? `(${c.telefone})` : ''}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Nome do Cliente *
                </label>
                <input
                  type="text"
                  required
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex: Carlos Roberto"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="Ex: (11) 99999-8888"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Veículo Info Section */}
          <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 flex items-center gap-1">
              <Car className="w-3 h-3" />
              <span>Dados do Veículo</span>
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Placa do Veículo *
                </label>
                <input
                  type="text"
                  required
                  value={placa}
                  onChange={(e) => setPlaca(e.target.value)}
                  placeholder="Ex: ABC-1234"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-amber-400 font-mono font-bold text-xs rounded-lg px-3 py-2 uppercase focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Marca / Modelo *
                </label>
                <input
                  type="text"
                  required
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ex: Porsche 911 GT3"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Cor do Veículo
                </label>
                <div className="flex items-center gap-2">
                  <span 
                    className="w-6 h-6 rounded-lg border border-slate-700 shadow shrink-0" 
                    style={{ backgroundColor: corCarro }}
                  />
                  <select
                    value={corCarro}
                    onChange={(e) => setCorCarro(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-2 py-1.5 focus:outline-none"
                  >
                    {CAR_COLOR_OPTIONS.map(c => (
                      <option key={c.hex} value={c.hex}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Categoria
                </label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as 'GT3' | 'SUPERCAR' | 'SEDAN' | 'RALLY' | 'SUV')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                >
                  <option value="GT3">GT3 (Esportivo)</option>
                  <option value="SUPERCAR">SUPERCAR (Superesportivo)</option>
                  <option value="SEDAN">SEDAN / Passeio</option>
                  <option value="RALLY">RALLY / Off-road</option>
                  <option value="SUV">SUV / Utilitário</option>
                </select>
              </div>
            </div>
          </div>

          {/* Etapa & Diagnóstico Section */}
          <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 flex items-center gap-1">
              <Wrench className="w-3 h-3" />
              <span>Etapa e Diagnóstico</span>
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Etapa Inicial no Circuito *
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as VehicleStage)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-amber-300 font-bold text-xs rounded-lg px-3 py-2 focus:outline-none"
                >
                  <option value="wf_agendamento">📅 1. Agendados (Estacionamento)</option>
                  <option value="wf_checkin">📋 2. Check-in (Recepção)</option>
                  <option value="wf_diagnostico">🔍 3. Diagnóstico (Pista Superior)</option>
                  <option value="wf_orcamento">💰 4. Orçamento (Pista Superior)</option>
                  <option value="wf_liberado">🟢 5. Liberado (Farol Verde Aceso)</option>
                  <option value="wf_execucao">🏎️ 6. Execução (Elevador Box)</option>
                  <option value="wf_testes">⏱️ 7. Testes (Curva de Pista)</option>
                  <option value="standby">⚠️ 8. Stand By (Interrupção/Peças)</option>
                  <option value="wf_finalizado">🏆 9. Finalizado (Pódio)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                  Mecânico Responsável
                </label>
                <select
                  value={mecanicoId}
                  onChange={(e) => setMecanicoId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
                >
                  <option value="">Não Atribuído</option>
                  {mecanicosList.map(m => (
                    <option key={m.id} value={m.id}>{m.nome}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-300 uppercase tracking-wider mb-1">
                Sintoma / Defeito Relatado
              </label>
              <textarea
                rows={2}
                value={defeito}
                onChange={(e) => setDefeito(e.target.value)}
                placeholder="Ex: Barulho na suspensão dianteira ao frear, revisão de 50k km"
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleOpenFullCheckinPage}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              title="Abrir formulário avançado de Check-in no CarControl"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Check-in Completo OS</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black transition-all shadow-lg active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>Cadastrar e Exibir no Circuito</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
