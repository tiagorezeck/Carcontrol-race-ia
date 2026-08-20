"use client";

import { useState, useRef, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { ClienteCarroSelector } from './ClienteCarroSelector';
import { DamageChecklist } from './DamageChecklist';
import { SymptomsChecklist } from './SymptomsChecklist';
import { BelongingsChecklist } from './BelongingsChecklist';
import { CameraViewfinder } from './CameraViewfinder';
import { ClienteModal } from '@/components/cadastros/ClienteModal';
import type { Cliente, Carro, DanoExistente, CategoriaProblema, CheckIn, OrdemServico } from '@/types/mecanicaflow';
import { generateNextOSNumber, formatOSNumber } from '@/utils/osNumber';
import { ClipboardCheck, ChevronLeft, ChevronRight, Fuel, Gauge, Save, Camera, Image as ImageIcon, X, Upload, UserCheck, Wrench } from 'lucide-react';
import { toast } from 'sonner';

type Step = 'cliente' | 'avarias' | 'sintomas' | 'pertences' | 'fotos' | 'detalhes';

const STEPS: { key: Step; label: string }[] = [
  { key: 'cliente', label: 'Cliente / Veículo' },
  { key: 'avarias', label: 'Avarias' },
  { key: 'sintomas', label: 'Sintomas' },
  { key: 'pertences', label: 'Pertences' },
  { key: 'fotos', label: 'Fotos' },
  { key: 'detalhes', label: 'Detalhes' },
];

interface CheckInFormProps {
  onComplete?: () => void;
  initialSellerId?: string;
}

export function CheckInForm({ onComplete, initialSellerId }: CheckInFormProps) {
  const { data, setData } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('cliente');
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [carro, setCarro] = useState<Carro | null>(null);
  const [danos, setDanos] = useState<DanoExistente[]>([]);
  const [sintomas, setSintomas] = useState<CategoriaProblema[]>([]);
  const [pertences, setPertences] = useState<string[]>([]);
  const [fotos, setFotos] = useState<string[]>([]);
  const [km, setKm] = useState('');
  const [combustivel, setCombustivel] = useState(50);
  const [descricao, setDescricao] = useState('');
  const [pertencesTexto, setPertencesTexto] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  
  // Novos campos de Responsáveis
  const [mecanicoId, setMecanicoId] = useState('');
  const [vendedorId, setVendedorId] = useState(initialSellerId || '');
  
  const [showCadastroModal, setShowCadastroModal] = useState(false);

  const stepIndex = STEPS.findIndex(s => s.key === step);
  const canNext = step === 'cliente' ? !!(cliente && carro) : true;

  const mecanicos = useMemo(() => data.usuarios.filter(u => u.perfil === 'mecanico' && u.ativo), [data.usuarios]);
  const vendedores = useMemo(() => data.usuarios.filter(u => ['admin', 'gerente', 'caixa'].includes(u.perfil) && u.ativo), [data.usuarios]);

  const nextStep = () => {
    if (stepIndex < STEPS.length - 1) setStep(STEPS[stepIndex + 1].key);
  };
  const prevStep = () => {
    if (stepIndex > 0) setStep(STEPS[stepIndex - 1].key);
  };

  const handleSelectClienteCarro = (c: Cliente | null, car: Carro | null) => {
    setCliente(c);
    setCarro(car);
    if (car) setKm(String(car.km));
    else setKm('');
  };

  const handleSaveNovoCliente = (clienteData: Partial<Cliente>, veiculosData: Partial<Carro>[]) => {
    const clienteId = crypto.randomUUID();
    const novoCliente: Cliente = { id: clienteId, ...clienteData, criadoEm: new Date().toISOString() };
    const novosCarros: Carro[] = veiculosData.map(v => ({ id: crypto.randomUUID(), ...v, clienteId }));

    setData(prev => ({
      ...prev,
      clientes: [...prev.clientes, novoCliente],
      carros: [...prev.carros, ...novosCarros]
    }));

    setCliente(novoCliente);
    if (novosCarros.length > 0) {
      setCarro(novosCarros[0]);
      setKm(String(novosCarros[0].km));
    }
    setShowCadastroModal(false);
    toast.success('Cliente e veículo cadastrados!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFotos(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCapturePhoto = (base64: string) => {
    setFotos(prev => [...prev, base64]);
  };

  const removerFoto = (index: number) => {
    setFotos(prev => prev.filter((_, i) => i !== index));
  };

  const salvar = () => {
    if (!cliente || !carro) return;

    const pertencesStr = [
      pertences.length > 0 ? `Itens: ${pertences.join(', ')}` : '',
      pertencesTexto ? `Relato: ${pertencesTexto}` : '',
    ].filter(Boolean).join(' | ');

    const checkIn: CheckIn = {
      id: crypto.randomUUID(),
      carroId: carro.id,
      clienteId: cliente.id,
      dataEntrada: new Date().toISOString(),
      kmEntrada: Number(km) || carro.km,
      nivelCombustivel: combustivel,
      danosExistentes: danos,
      sintomasRelatados: sintomas,
      descricaoProblema: descricao,
      pertencesNoVeiculo: pertencesStr || undefined,
      fotos: fotos.length > 0 ? fotos : undefined,
    };

    const novoNumero = generateNextOSNumber(data.ordensServico);
    setData(prev => ({
      ...prev,
      checkIns: [...prev.checkIns, checkIn],
      contadorOS: novoNumero,
      ordensServico: [
        ...prev.ordensServico,
        {
          id: crypto.randomUUID(),
          numero: novoNumero,
          checkInId: checkIn.id,
          carroId: carro.id,
          clienteId: cliente.id,
          statusId: 'wf_checkin',
          itens: [],
          aprovadoPeloCliente: false,
          dataCriacao: new Date().toISOString(),
          tempoDecorrido: 0,
          timerAtivo: false,
          mecanicoId: mecanicoId || undefined,
          vendedorId: vendedorId || undefined,
          prioridade: 'normal',
          tipoOS: 'normal',
          historicoStatus: [{ statusId: 'wf_checkin', data: new Date().toISOString(), tipoTempo: 'parado' }]
        },
      ],
    }));

    toast.success(`Check-in registrado! OS #${formatOSNumber(novoNumero)} criada.`);
    if (onComplete) onComplete();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {showCamera && (
        <CameraViewfinder 
          onCapture={handleCapturePhoto} 
          onClose={() => setShowCamera(false)} 
        />
      )}

      {/* Header com Responsáveis */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <ClipboardCheck className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Check-in & Diagnóstico</h1>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Nova Ordem de Serviço</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="space-y-1">
             <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 flex items-center gap-1"><Wrench className="w-3 h-3" /> Mecânico</label>
             <select 
               value={mecanicoId}
               onChange={e => setMecanicoId(e.target.value)}
               className="bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold focus:ring-1 ring-primary/30 outline-none min-w-[160px]"
             >
               <option value="">Não atribuído</option>
               {mecanicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
             </select>
          </div>
          <div className="space-y-1">
             <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 flex items-center gap-1"><UserCheck className="w-3 h-3" /> Vendedor / Atendimento</label>
             <select 
               value={vendedorId}
               onChange={e => setVendedorId(e.target.value)}
               className="bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold focus:ring-1 ring-primary/30 outline-none min-w-[160px]"
             >
               <option value="">A definir</option>
               {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
             </select>
          </div>
        </div>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-1 mb-8 overflow-x-auto pb-2 px-1">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center gap-1 flex-shrink-0">
            <div className={`flex items-center gap-1.5 ${i <= stepIndex ? '' : 'opacity-40'}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                i < stepIndex ? 'bg-status-success text-status-success-foreground'
                  : i === stepIndex ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground'
              }`}>
                {i < stepIndex ? '✓' : i + 1}
              </div>
              <span className="text-xs font-medium text-foreground hidden sm:block whitespace-nowrap">{s.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`h-0.5 w-4 flex-shrink-0 ${i < stepIndex ? 'bg-status-success' : 'bg-border'}`} />
            )}
          </div>
        ))}
      </div>

      <div className="min-h-[400px]">
        {step === 'cliente' && (
          <ClienteCarroSelector 
            onSelect={handleSelectClienteCarro} 
            onAddNew={() => setShowCadastroModal(true)}
            selectedClienteId={cliente?.id} 
            selectedCarroId={carro?.id} 
          />
        )}
        {step === 'avarias' && <DamageChecklist danos={danos} onChange={setDanos} />}
        {step === 'sintomas' && <SymptomsChecklist selected={sintomas} onChange={setSintomas} />}
        {step === 'pertences' && (
          <BelongingsChecklist 
            selected={pertences} 
            onChange={setPertences} 
            textValue={pertencesTexto}
            onTextChange={setPertencesTexto}
          />
        )}
        {step === 'fotos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-foreground flex items-center gap-2"><Camera className="w-5 h-5 text-primary" /> Fotos do Veículo</h3>
              
              <div className="flex gap-2">
                <input 
                  type="file" 
                  multiple
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="touch-button flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-xl text-sm font-bold"
                >
                  <Upload className="w-4 h-4" /> Galeria
                </button>
                <button 
                  onClick={() => setShowCamera(true)} 
                  className="touch-button flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold"
                >
                  <Camera className="w-4 h-4" /> Abrir Câmera
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {fotos.map((f, i) => (
                <div key={i} className="aspect-square rounded-xl overflow-hidden border border-border relative group">
                  <img src={f} alt="Foto check-in" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => removerFoto(i)} 
                    className="absolute top-1 right-1 p-1.5 bg-destructive text-white rounded-lg shadow-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {fotos.length === 0 && (
                <div className="col-span-full py-12 border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center text-muted-foreground">
                  <ImageIcon className="w-8 h-8 mb-2 opacity-20" />
                  <p className="text-sm">Nenhuma foto registrada.</p>
                </div>
              )}
            </div>
          </div>
        )}
        {step === 'detalhes' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">
                  <Gauge className="w-4 h-4 inline mr-1.5" /> Quilometragem Atual
                </label>
                <input type="number" value={km} onChange={e => setKm(e.target.value)} placeholder="Ex: 45000"
                  className="w-full px-4 py-3.5 bg-secondary text-foreground rounded-xl border border-border text-lg font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground mb-2">
                  <Fuel className="w-4 h-4 inline mr-1.5" /> Nível de Combustível: {combustivel}%
                </label>
                <div className="pt-2">
                  <input type="range" min="0" max="100" step="5" value={combustivel} onChange={e => setCombustivel(Number(e.target.value))}
                    className="w-full h-3 rounded-full appearance-none cursor-pointer accent-primary bg-secondary" />
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                    <span>Vazio</span><span>1/4</span><span>1/2</span><span>3/4</span><span>Cheio</span>
                  </div>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Descreva o problema (com as palavras do cliente)</label>
              <textarea value={descricao} onChange={e => setDescricao(e.target.value)}
                placeholder="Ex: 'O carro está fazendo um barulho quando pisa no freio'..." rows={4}
                className="w-full px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none" />
            </div>
          </div>
        )}
      </div>

      {/* Navigation buttons */}
      <div className="flex items-center gap-3 mt-8 pt-4 border-t border-border">
        {stepIndex > 0 && (
          <button onClick={prevStep} className="touch-button flex items-center gap-2 px-5 py-3 bg-secondary text-secondary-foreground rounded-xl font-semibold hover:bg-secondary/80">
            <ChevronLeft className="w-5 h-5" /> Voltar
          </button>
        )}
        <div className="flex-1" />
        {stepIndex < STEPS.length - 1 ? (
          <button onClick={nextStep} disabled={!canNext}
            className="touch-button flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed">
            Próximo <ChevronRight className="w-5 h-5" />
          </button>
        ) : (
          <button onClick={salvar}
            className="touch-button flex items-center gap-2 px-6 py-3 bg-status-success text-status-success-foreground rounded-xl font-bold hover:opacity-90">
            <Save className="w-5 h-5" /> Salvar Check-in
          </button>
        )}
      </div>

      {showCadastroModal && (
        <ClienteModal 
          onSave={handleSaveNovoCliente}
          onClose={() => setShowCadastroModal(false)}
        />
      )}
    </div>
  );
}