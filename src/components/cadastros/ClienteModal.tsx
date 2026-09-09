import { useState, useMemo, useEffect } from 'react';
import { X, Save, Plus, Trash2, Car as CarIcon, User, MapPin, Search, Loader2, Wand2, Building2, UserCheck } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { VehicleLookupService } from '@/services/VehicleLookupService';
import { FipeService, type FipeItem } from '@/services/FipeService';
import type { Cliente, Carro } from '@/types/mecanicaflow';
import { 
  maskPhone, normalizePhone, validatePhone,
  maskCpfCnpj, normalizeCpfCnpj, validateCpfCnpj,
  maskCEP, normalizeCEP, validateCEP,
  normalizeEmail, validateEmail,
  maskPlate, normalizePlate, validatePlate
} from '@/utils/dataStandardizationEngine';
import { toast } from 'sonner';

interface ClienteModalProps {
  cliente?: Cliente;
  carrosExistentes?: Carro[];
  onSave: (cliente: Partial<Cliente>, carros: Partial<Carro>[]) => void;
  onClose: () => void;
}

const vehicleService = new VehicleLookupService();
const fipeService = new FipeService();

export function ClienteModal({ cliente, carrosExistentes = [], onSave, onClose }: ClienteModalProps) {
  const { data } = useApp();
  const [marcasFipe, setMarcasFipe] = useState<FipeItem[]>([]);
  const [modelosPorCarro, setModelosPorCarro] = useState<Record<number, FipeItem[]>>({});
  const [buscandoCep, setBuscandoCep] = useState(false);

  const [formData, setFormData] = useState(() => {
    if (cliente) {
      const rawCpfCnpj = normalizeCpfCnpj(cliente.cpfCnpj || '');
      const digitsCpfCnpj = rawCpfCnpj.replace(/\D/g, '');
      const isPj = cliente.tipoPessoa === 'pj' || digitsCpfCnpj.length > 11;
      const parts = cliente.endereco?.split(',') || [];

      return {
        tipoPessoa: (isPj ? 'pj' : 'pf') as 'pf' | 'pj',
        nome: cliente.nome || '',
        responsavel: cliente.responsavel || '',
        telefone: normalizePhone(cliente.telefone || ''),
        email: cliente.email || '',
        cpfCnpj: rawCpfCnpj,
        cep: normalizeCEP(cliente.cep || ''),
        rua: cliente.rua || parts[0]?.trim() || '',
        bairro: cliente.bairro || '',
        cidade: cliente.cidade || '',
        numero: cliente.numero || parts[1]?.trim() || '',
        complemento: cliente.complemento || '',
        observacoes: cliente.observacoes || ''
      };
    }
    return { 
      tipoPessoa: 'pf' as 'pf' | 'pj',
      nome: '', 
      responsavel: '',
      telefone: '', 
      email: '', 
      cpfCnpj: '', 
      cep: '', 
      rua: '', 
      bairro: '', 
      cidade: '', 
      numero: '', 
      complemento: '', 
      observacoes: '' 
    };
  });

  const [veiculos, setVeiculos] = useState<Partial<Carro>[]>(() => {
    if (carrosExistentes && carrosExistentes.length > 0) {
      return carrosExistentes.map(c => ({
        ...c,
        placa: normalizePlate(c.placa)
      }));
    }
    return [{ placa: '', marca: '', modelo: '', motor: '', cilindradas: '', ano: new Date().getFullYear(), cor: '', km: 0 }];
  });

  const [buscandoPlaca, setBuscandoPlaca] = useState<number | null>(null);

  // Carrega marcas ao montar o componente
  useEffect(() => {
    fipeService.getMarcas().then(setMarcasFipe);
  }, []);

  // Busca de Endereço automática por CEP via ViaCEP
  const handleCepLookup = async (cepInput?: string) => {
    const rawCep = (cepInput !== undefined ? cepInput : formData.cep).replace(/\D/g, '');
    if (rawCep.length !== 8) {
      toast.error('Informe um CEP válido com 8 dígitos.');
      return;
    }

    setBuscandoCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`);
      const data = await res.json();

      if (data.erro) {
        toast.error('CEP não encontrado.');
        return;
      }

      const cidadeUf = data.uf ? `${data.localidade} - ${data.uf}` : data.localidade || '';

      setFormData(prev => ({
        ...prev,
        cep: formatCep(rawCep),
        rua: data.logradouro || prev.rua,
        bairro: data.bairro || prev.bairro,
        cidade: cidadeUf || prev.cidade,
      }));

      toast.success(`Endereço localizado: ${data.logradouro || ''}, ${data.bairro || ''}`);
    } catch (error) {
      toast.error('Erro ao buscar informações do CEP.');
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleCpfCnpjChange = (v: string) => {
    const formatted = maskCpfCnpj(v);
    const digits = v.replace(/\D/g, '');
    const isPj = digits.length > 11;
    setFormData(prev => ({
      ...prev,
      cpfCnpj: formatted,
      tipoPessoa: isPj ? 'pj' : prev.tipoPessoa
    }));
  };

  // Quando a marca muda, busca os modelos correspondentes
  const handleMarcaChange = async (index: number, marcaNome: string) => {
    updateVeiculo(index, 'marca', marcaNome);
    
    const marcaEncontrada = marcasFipe.find(m => m.nome.toLowerCase() === marcaNome.toLowerCase());
    if (marcaEncontrada) {
      const modelos = await fipeService.getModelos(marcaEncontrada.codigo);
      setModelosPorCarro(prev => ({ ...prev, [index]: modelos }));
    }
  };

  const handleMagicLookup = async (index: number) => {
    const placa = veiculos[index].placa;
    if (!placa || placa.length < 7) {
      toast.error("Digite a placa completa.");
      return;
    }

    setBuscandoPlaca(index);
    try {
      const cleanPlate = placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const local = data.carros.find(c => c.placa.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() === cleanPlate);

      if (local) {
        const newVeiculos = [...veiculos];
        newVeiculos[index] = { ...newVeiculos[index], marca: local.marca, modelo: local.modelo, ano: local.ano, cor: local.cor };
        setVeiculos(newVeiculos);
        toast.success("Encontrado no histórico da oficina!");
        setBuscandoPlaca(null);
        return;
      }

      const info = await vehicleService.identifyViaAI(placa, data.oficinaConfig);
      if (info && info.marca) {
        const newVeiculos = [...veiculos];
        newVeiculos[index] = { ...newVeiculos[index], marca: info.marca, modelo: info.modelo, ano: info.ano, cor: info.cor };
        setVeiculos(newVeiculos);
        toast.success("Veículo identificado via IA!");
        setBuscandoPlaca(null);
        return;
      }

      toast.error("Não conseguimos identificar esta placa automáticamente.");
    } catch (error) {
      toast.error("Erro na busca.");
    } finally {
      setBuscandoPlaca(null);
    }
  };

  const addVeiculo = () => setVeiculos([...veiculos, { placa: '', marca: '', modelo: '', motor: '', cilindradas: '', ano: new Date().getFullYear(), cor: '', km: 0 }]);
  const removeVeiculo = (index: number) => setVeiculos(veiculos.filter((_, i) => i !== index));
  const updateVeiculo = (index: number, field: keyof Carro, value: unknown) => {
    const newVeiculos = [...veiculos];
    newVeiculos[index] = { ...newVeiculos[index], [field]: value };
    setVeiculos(newVeiculos);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // 1. Validar Nome
    if (!formData.nome.trim()) {
      toast.error(formData.tipoPessoa === 'pj' ? 'Informe a Razão Social da empresa.' : 'Informe o Nome Completo do cliente.');
      return;
    }

    // 2. Validar Responsável se PJ
    if (formData.tipoPessoa === 'pj' && !formData.responsavel.trim()) {
      toast.error('Informe o Nome do Responsável / Contato da empresa.');
      return;
    }

    // 3. Validar Telefone (+55 obrigatório, DDD, celular/fixo)
    const phoneCheck = validatePhone(formData.telefone, true);
    if (!phoneCheck.valid) {
      toast.error(phoneCheck.error || 'Telefone inválido.');
      return;
    }

    // 4. Validar CPF / CNPJ matematicamente (se preenchido)
    if (formData.cpfCnpj.trim()) {
      const docCheck = validateCpfCnpj(formData.cpfCnpj, false);
      if (!docCheck.valid) {
        toast.error(docCheck.error || 'Documento CPF/CNPJ inválido.');
        return;
      }

      // Validar se é único no sistema
      const cleanDoc = formData.cpfCnpj.replace(/\D/g, '');
      const docDuplicado = data.clientes.find(c => 
        c.id !== cliente?.id && 
        c.cpfCnpj && 
        c.cpfCnpj.replace(/\D/g, '') === cleanDoc
      );
      if (docDuplicado) {
        toast.error(`Já existe um cliente cadastrado com este documento: "${docDuplicado.nome}".`);
        return;
      }
    }

    // 5. Validar Email se preenchido
    if (formData.email.trim()) {
      const emailCheck = validateEmail(formData.email, false);
      if (!emailCheck.valid) {
        toast.error(emailCheck.error || 'E-mail inválido.');
        return;
      }
    }

    // 6. Validar CEP se preenchido
    if (formData.cep.trim()) {
      const cepCheck = validateCEP(formData.cep, false);
      if (!cepCheck.valid) {
        toast.error(cepCheck.error || 'CEP inválido.');
        return;
      }
    }

    // 7. Validar Veículos
    const veiculosNormalizados: Partial<Carro>[] = [];
    for (let i = 0; i < veiculos.length; i++) {
      const v = veiculos[i];
      if (v.placa || v.modelo || veiculos.length === 1) {
        if (!v.placa?.trim()) {
          toast.error(`Informe a placa do ${i + 1}º veículo.`);
          return;
        }
        const plateCheck = validatePlate(v.placa, true);
        if (!plateCheck.valid) {
          toast.error(`Veículo ${i + 1}: ${plateCheck.error}`);
          return;
        }
        veiculosNormalizados.push({
          ...v,
          placa: normalizePlate(v.placa),
          km: Math.max(0, Number(v.km) || 0)
        });
      }
    }

    // Concatena partes do endereço para exibição resumida
    const partesEndereco = [
      formData.rua.trim(),
      formData.numero.trim() ? `Nº ${formData.numero.trim()}` : '',
      formData.complemento.trim() ? `(${formData.complemento.trim()})` : '',
      formData.bairro.trim(),
      formData.cidade.trim(),
      formData.cep.trim() ? `CEP: ${normalizeCEP(formData.cep)}` : ''
    ].filter(Boolean).join(', ');

    onSave({
      ...formData,
      nome: formData.nome.trim(),
      responsavel: formData.responsavel.trim() || undefined,
      telefone: normalizePhone(formData.telefone),
      cpfCnpj: normalizeCpfCnpj(formData.cpfCnpj) || undefined,
      email: normalizeEmail(formData.email) || undefined,
      cep: normalizeCEP(formData.cep) || undefined,
      endereco: partesEndereco
    }, veiculosNormalizados);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      
      {/* Datalist global para marcas (alimentado pela API) */}
      <datalist id="fipe-marcas">
        {marcasFipe.map(m => <option key={m.codigo} value={m.nome} />)}
      </datalist>

      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card rounded-t-2xl z-10">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-black text-foreground">Novo Cliente & Veículos</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* SEÇÃO 1: INFORMAÇÕES DO CLIENTE */}
          <section className="space-y-4">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Informações do Cliente</h3>
            
            {/* Seletor Tipo de Pessoa */}
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, tipoPessoa: 'pf' })}
                className={`flex-1 py-2.5 px-4 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  formData.tipoPessoa === 'pf'
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                <User className="w-4 h-4" /> Pessoa Física (CPF)
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, tipoPessoa: 'pj' })}
                className={`flex-1 py-2.5 px-4 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  formData.tipoPessoa === 'pj'
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                <Building2 className="w-4 h-4" /> Pessoa Jurídica (CNPJ)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  {formData.tipoPessoa === 'pj' ? 'Razão Social / Nome da Empresa *' : 'Nome Completo *'}
                </label>
                <input
                  required
                  value={formData.nome}
                  onChange={e => setFormData({ ...formData, nome: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder={formData.tipoPessoa === 'pj' ? "Ex: Auto Peças & Oficina Silva LTDA" : "Ex: João da Silva"}
                />
              </div>

              {formData.tipoPessoa === 'pj' ? (
                <div>
                  <label className="block text-xs font-bold text-primary mb-1.5 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" /> Nome do Responsável / Contato *
                  </label>
                  <input
                    required={formData.tipoPessoa === 'pj'}
                    value={formData.responsavel}
                    onChange={e => setFormData({ ...formData, responsavel: e.target.value })}
                    className="w-full px-4 py-2.5 bg-secondary border-2 border-primary/30 rounded-xl text-sm focus:border-primary outline-none"
                    placeholder="Ex: Carlos Oliveira (Gerente de Frota)"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">CPF / CNPJ</label>
                  <input
                    value={formData.cpfCnpj}
                    onChange={e => handleCpfCnpjChange(e.target.value)}
                    className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono"
                    placeholder="000.000.000-00"
                  />
                </div>
              )}

              {formData.tipoPessoa === 'pj' && (
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">CNPJ da Empresa</label>
                  <input
                    value={formData.cpfCnpj}
                    onChange={e => handleCpfCnpjChange(e.target.value)}
                    className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono"
                    placeholder="00.000.000/0001-00"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5 flex items-center justify-between">
                  <span>Contato / WhatsApp *</span>
                  <span className="text-[10px] font-mono text-muted-foreground">+55 (XX) XXXXX-XXXX</span>
                </label>
                <input
                  required
                  value={formData.telefone}
                  onChange={e => setFormData({ ...formData, telefone: maskPhone(e.target.value) })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono"
                  placeholder="+55 (24) 99999-9999"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">E-mail</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder="cliente@email.com"
                />
              </div>
            </div>
          </section>

          {/* SEÇÃO 2: ENDEREÇO (COMEÇANDO PELO CEP COM BUSCA AUTOMÁTICA) */}
          <section className="space-y-4 pt-2 border-t border-border">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" /> Endereço do Cliente
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. CEP */}
              <div className="col-span-1">
                <label className="block text-xs font-bold text-foreground mb-1.5">CEP (Busca Automática)</label>
                <div className="flex gap-2">
                  <input
                    value={formData.cep}
                    onChange={e => {
                      const val = maskCEP(e.target.value);
                      setFormData({ ...formData, cep: val });
                      if (val.replace(/\D/g, '').length === 8) {
                        handleCepLookup(val);
                      }
                    }}
                    onBlur={() => {
                      if (formData.cep.replace(/\D/g, '').length === 8) {
                        handleCepLookup();
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono"
                    placeholder="00000-000"
                  />
                  <button
                    type="button"
                    onClick={() => handleCepLookup()}
                    disabled={buscandoCep}
                    className="px-4 py-2.5 bg-primary text-white rounded-xl hover:opacity-90 disabled:opacity-50 font-bold text-xs shrink-0 flex items-center gap-1.5 shadow-sm"
                    title="Buscar Endereço pelo CEP"
                  >
                    {buscandoCep ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    <span>Buscar</span>
                  </button>
                </div>
              </div>

              {/* 2. Rua */}
              <div className="col-span-1 md:col-span-2">
                <label className="block text-xs font-bold text-foreground mb-1.5">Rua / Logradouro</label>
                <input
                  value={formData.rua}
                  onChange={e => setFormData({ ...formData, rua: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder="Ex: Av. Paulista, Rua das Flores"
                />
              </div>

              {/* 3. Bairro */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Bairro</label>
                <input
                  value={formData.bairro}
                  onChange={e => setFormData({ ...formData, bairro: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder="Ex: Centro, Bela Vista"
                />
              </div>

              {/* 4. Cidade */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Cidade / UF</label>
                <input
                  value={formData.cidade}
                  onChange={e => setFormData({ ...formData, cidade: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder="Ex: São Paulo - SP"
                />
              </div>

              {/* 5. Número */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Número</label>
                <input
                  value={formData.numero}
                  onChange={e => setFormData({ ...formData, numero: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono"
                  placeholder="Ex: 1230 ou S/N"
                />
              </div>

              {/* 6. Complemento */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Complemento</label>
                <input
                  value={formData.complemento}
                  onChange={e => setFormData({ ...formData, complemento: e.target.value })}
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm"
                  placeholder="Ex: Apto 42, Bloco B, Sala 10"
                />
              </div>
            </div>
          </section>

          {/* SEÇÃO 3: VEÍCULOS */}
          <section className="space-y-4 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Veículos (Consulta FIPE Ativa)</h3>
              <button type="button" onClick={addVeiculo} className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"><Plus className="w-4 h-4" /> Adicionar Veículo</button>
            </div>
            <div className="space-y-4">
              {veiculos.map((v, index) => (
                <div key={index} className="p-4 bg-secondary/50 border border-border rounded-xl relative group">
                  <button type="button" onClick={() => removeVeiculo(index)} className="absolute top-1.5 right-1.5 p-1.5 text-muted-foreground hover:text-status-danger transition-colors z-10"><Trash2 className="w-4 h-4" /></button>
                  
                  {/* Datalist dinâmico para modelos deste veículo específico */}
                  <datalist id={`fipe-modelos-${index}`}>
                    {modelosPorCarro[index]?.map(m => <option key={m.codigo} value={m.nome} />)}
                  </datalist>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                    <div className="col-span-2 sm:col-span-2 lg:col-span-2">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Placa</label>
                      <div className="flex gap-1">
                        <input value={v.placa || ''} onChange={e => updateVeiculo(index, 'placa', maskPlate(e.target.value))} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs font-mono font-bold uppercase" placeholder="ABC1D23" maxLength={8} />
                        <button 
                          type="button" 
                          onClick={() => handleMagicLookup(index)} 
                          disabled={buscandoPlaca !== null} 
                          className="p-2 bg-primary text-white rounded-lg hover:opacity-90 disabled:opacity-50 shadow-lg shadow-primary/20 transition-all shrink-0"
                          title="Busca Mágica (IA)"
                        >
                          {buscandoPlaca === index ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="col-span-2 sm:col-span-2 lg:col-span-3">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Marca</label>
                      <input 
                        list="fipe-marcas"
                        value={v.marca || ''} 
                        onChange={e => handleMarcaChange(index, e.target.value)} 
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs" 
                        placeholder="Ex: Fiat, VW, Ford..."
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-2 lg:col-span-3">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Modelo</label>
                      <input 
                        list={`fipe-modelos-${index}`}
                        value={v.modelo || ''} 
                        onChange={e => updateVeiculo(index, 'modelo', e.target.value)} 
                        disabled={!v.marca}
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs disabled:opacity-50" 
                        placeholder={v.marca ? "Ex: Palio, Gol, Ka..." : "Escolha a marca"}
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-2 lg:col-span-2">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Motor</label>
                      <input 
                        value={v.motor || ''} 
                        onChange={e => updateVeiculo(index, 'motor', e.target.value)} 
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs" 
                        placeholder="Ex: EA111, AP, Turbo, Fire"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-2 lg:col-span-2">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Cilindradas (L/cc)</label>
                      <input 
                        value={v.cilindradas || ''} 
                        onChange={e => updateVeiculo(index, 'cilindradas', e.target.value)} 
                        className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs font-mono" 
                        placeholder="Ex: 1.0, 1.6, 2.0, 1600cc"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-1 lg:col-span-1">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Ano</label>
                      <input type="number" value={v.ano || ''} onChange={e => updateVeiculo(index, 'ano', Number(e.target.value))} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs" />
                    </div>

                    <div className="col-span-1 sm:col-span-1 lg:col-span-1">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">Cor</label>
                      <input value={v.cor || ''} onChange={e => updateVeiculo(index, 'cor', e.target.value)} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs" />
                    </div>

                    <div className="col-span-2 sm:col-span-2 lg:col-span-2">
                      <label className="block text-[10px] font-bold text-muted-foreground mb-1 uppercase">KM</label>
                      <input type="text" value={v.km === 0 ? '' : v.km?.toLocaleString('pt-BR')} onChange={e => updateVeiculo(index, 'km', Number(e.target.value.replace(/\D/g, '')))} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-xs font-mono" placeholder="0" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </form>

        <div className="p-5 border-t border-border flex gap-3 bg-card rounded-b-2xl sticky bottom-0 z-10">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-semibold hover:bg-secondary/80">Cancelar</button>
          <button onClick={handleSubmit} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90"><Save className="w-4 h-4" /> Salvar Cadastro</button>
        </div>
      </div>
    </div>
  );
}
