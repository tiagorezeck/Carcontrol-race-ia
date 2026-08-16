import React, { useState } from 'react';
import { X, Plus, Car } from 'lucide-react';
import { CometVehicle, VehicleStage } from '@/types/cometRace';

interface CometNewVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddVehicle: (vehicle: Partial<CometVehicle>) => void;
}

export const CometNewVehicleModal: React.FC<CometNewVehicleModalProps> = ({
  isOpen,
  onClose,
  onAddVehicle,
}) => {
  const [placa, setPlaca] = useState('');
  const [modelo, setModelo] = useState('');
  const [cliente, setCliente] = useState('');
  const [categoria, setCategoria] = useState<'GT3' | 'RALLY' | 'SEDAN' | 'SUV' | 'SUPERCAR'>('GT3');
  const [stage, setStage] = useState<VehicleStage>('entrada');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placa || !modelo) return;

    onAddVehicle({
      placa: placa.toUpperCase(),
      modelo,
      cliente: cliente || 'Cliente Padrão',
      categoria,
      stage,
      progress: 10,
      statusTexto: 'Novo Veículo Adicionado no Paddock',
      corCarro: '#06b6d4'
    });

    setPlaca('');
    setModelo('');
    setCliente('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl text-slate-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-500/20 rounded-lg text-amber-400 border border-amber-500/30">
              <Car className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-white">
              Novo Veículo no Circuito
            </h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Placa do Veículo *
            </label>
            <input
              type="text"
              required
              value={placa}
              onChange={(e) => setPlaca(e.target.value)}
              placeholder="Ex: ABC-1234"
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 font-mono text-sm rounded-lg px-3 py-2 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Modelo do Veículo *
            </label>
            <input
              type="text"
              required
              value={modelo}
              onChange={(e) => setModelo(e.target.value)}
              placeholder="Ex: Porsche 911 GT3 RS"
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-sm rounded-lg px-3 py-2 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Nome do Cliente
            </label>
            <input
              type="text"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Ex: Roberto Mendes"
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-sm rounded-lg px-3 py-2 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Categoria
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as 'GT3' | 'RALLY' | 'SEDAN' | 'SUV' | 'SUPERCAR')}
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
              >
                <option value="GT3">GT3</option>
                <option value="SUPERCAR">SUPERCAR</option>
                <option value="SEDAN">SEDAN</option>
                <option value="RALLY">RALLY</option>
                <option value="SUV">SUV</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Estágio Inicial
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as VehicleStage)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 text-slate-100 text-xs rounded-lg px-3 py-2 focus:outline-none"
              >
                <option value="entrada">1. Entrada</option>
                <option value="diagnostico">2. Diagnóstico</option>
                <option value="orcamento">3. Orçamento</option>
                <option value="execucao">4. Execução (Box)</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 text-xs font-black transition-all shadow"
            >
              Adicionar no Circuito
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
