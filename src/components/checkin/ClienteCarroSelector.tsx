import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { Cliente, Carro } from '@/types/mecanicaflow';
import { Search, User, Car, UserPlus, CheckCircle2, X } from 'lucide-react';

interface ClienteCarroSelectorProps {
  onSelect: (cliente: Cliente | null, carro: Carro | null) => void;
  onAddNew: () => void;
  selectedClienteId?: string;
  selectedCarroId?: string;
}

export function ClienteCarroSelector({ onSelect, onAddNew, selectedClienteId, selectedCarroId }: ClienteCarroSelectorProps) {
  const { data } = useApp();
  const [busca, setBusca] = useState('');

  const selectedCliente = data.clientes.find(c => c.id === selectedClienteId);
  const selectedCarro = data.carros.find(c => c.id === selectedCarroId);

  const clientesFiltrados = data.clientes.filter(c =>
    c.nome.toLowerCase().includes(busca.toLowerCase()) ||
    data.carros.some(car => car.clienteId === c.id && car.placa.toLowerCase().includes(busca.toLowerCase()))
  );

  const carrosDoCliente = selectedClienteId
    ? data.carros.filter(c => c.clienteId === selectedClienteId)
    : [];

  const handleClearCliente = () => {
    onSelect(null, null);
    setBusca('');
  };

  const handleClearCarro = () => {
    if (selectedCliente) {
      onSelect(selectedCliente, null);
    }
  };

  return (
    <div className="space-y-4">
      {/* SELEÇÃO DE CLIENTE */}
      {!selectedClienteId ? (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar por nome do cliente ou placa..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-secondary text-foreground rounded-xl border border-border text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <button 
              onClick={onAddNew}
              className="touch-button flex items-center gap-2 px-4 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90"
            >
              <UserPlus className="w-5 h-5" />
              <span className="hidden sm:inline">Novo</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto p-1">
            {clientesFiltrados.map(cliente => {
              const carros = data.carros.filter(c => c.clienteId === cliente.id);
              return (
                <button
                  key={cliente.id}
                  onClick={() => onSelect(cliente, (carros.length === 1 ? carros[0] : null))}
                  className="touch-button flex items-center gap-3 p-4 rounded-xl border-2 border-border bg-card text-left hover:border-primary/50 transition-all"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate text-foreground">{cliente.nome}</p>
                    <p className="text-xs text-muted-foreground">{cliente.telefone}</p>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">{carros.length} veículo(s)</p>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="animate-in fade-in slide-in-from-left-2 duration-200">
          <p className="text-xs font-bold text-muted-foreground uppercase mb-2">Cliente Selecionado:</p>
          <div className="flex items-center gap-3 p-4 rounded-xl border-2 border-primary bg-primary/5 text-left">
            <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm truncate text-primary">{selectedCliente?.nome}</p>
              <p className="text-xs text-muted-foreground">{selectedCliente?.telefone}</p>
            </div>
            <button 
              onClick={handleClearCliente}
              className="p-2 hover:bg-primary/10 rounded-lg text-primary transition-colors"
              title="Trocar Cliente"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* SELEÇÃO DE VEÍCULO */}
      {selectedClienteId && (
        <div className="pt-4 border-t border-border animate-in fade-in slide-in-from-top-2">
          {!selectedCarroId ? (
            <>
              <p className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Car className="w-4 h-4 text-primary" /> Selecione o veículo:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {carrosDoCliente.map(carro => (
                  <button
                    key={carro.id}
                    onClick={() => onSelect(selectedCliente!, carro)}
                    className="touch-button flex items-center gap-3 p-4 rounded-xl border-2 border-border bg-card text-left hover:border-status-success/50 transition-all"
                  >
                    <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                      <Car className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-sm text-foreground">{carro.marca} {carro.modelo}</p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {carro.placa} • {carro.cor}
                        {(carro.motor || carro.cilindradas) && ` • Motor ${[carro.motor, carro.cilindradas].filter(Boolean).join(' ')}`}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="animate-in fade-in slide-in-from-left-2 duration-200">
              <p className="text-xs font-bold text-muted-foreground uppercase mb-2">Veículo Selecionado:</p>
              <div className="flex items-center gap-3 p-4 rounded-xl border-2 border-status-success bg-status-success/5 text-left">
                <div className="w-10 h-10 rounded-full bg-status-success text-white flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-sm text-status-success">{selectedCarro?.marca} {selectedCarro?.modelo}</p>
                  <p className="text-xs text-muted-foreground font-mono">
                    {selectedCarro?.placa} • {selectedCarro?.cor}
                    {(selectedCarro?.motor || selectedCarro?.cilindradas) && ` • Motor ${[selectedCarro.motor, selectedCarro.cilindradas].filter(Boolean).join(' ')}`}
                  </p>
                </div>
                <button 
                  onClick={handleClearCarro}
                  className="p-2 hover:bg-status-success/10 rounded-lg text-status-success transition-colors"
                  title="Trocar Veículo"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}