"use client";

import { useRef, useState } from 'react';
import { 
  Building2, Save, Image as ImageIcon, MapPin, Phone, 
  Mail, ShieldCheck, ClipboardList, Edit2, Trash2,
  Calculator, Plus, Users, Search, Loader2
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import { MotorPrecificacaoTab } from '@/components/settings/MotorPrecificacaoTab';
import { UsuarioModal } from '@/components/settings/UsuarioModal';
import { RHControlSubTab } from '@/components/settings/RHControlSubTab';
import type { OficinaConfig, Usuario } from '@/types/mecanicaflow';
import { maskCNPJ, maskCEP, maskPhone, normalizePhone, extractPhoneCoreDigits } from '@/utils/dataStandardizationEngine';

const UF_TO_STATE: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná',
  PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins'
};

const BRAZIL_STATES = [
  'Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal',
  'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul',
  'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí',
  'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia',
  'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins'
];

interface EmpresaTabProps {
  form: OficinaConfig;
  setForm: (config: OficinaConfig | ((prev: OficinaConfig) => OficinaConfig)) => void;
  onSave: () => void;
}

export function EmpresaTab({ form, setForm, onSave }: EmpresaTabProps) {
  const { data, setData } = useApp();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [activeSubTab, setActiveSubTab] = useState<'dados' | 'precificacao' | 'usuarios' | 'rh'>('dados');
  const [loadingCep, setLoadingCep] = useState(false);

  const [modalUserOpen, setModalUserOpen] = useState(false);
  const [editUser, setEditUser] = useState<Usuario | null>(null);

  const handleCepLookup = async (cepValue: string) => {
    const rawCep = cepValue.replace(/\D/g, '');
    if (rawCep.length !== 8) return;

    setLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`);
      const viaCepData = await res.json();

      if (viaCepData.erro) {
        toast.error('CEP não encontrado na base dos Correios.');
        return;
      }

      setForm((prev: OficinaConfig) => ({
        ...prev,
        cep: maskCEP(rawCep),
        endereco: viaCepData.logradouro || prev.endereco || '',
        bairro: viaCepData.bairro || prev.bairro || '',
        cidade: viaCepData.localidade || prev.cidade || '',
        estado: UF_TO_STATE[viaCepData.uf] || viaCepData.uf || prev.estado || 'Rio de Janeiro',
        codigoIbge: viaCepData.ibge || prev.codigoIbge || '',
        complemento: viaCepData.complemento || prev.complemento || '',
        ddd: viaCepData.ddd || prev.ddd || ''
      }));

      toast.success(`Endereço localizado: ${viaCepData.logradouro ? viaCepData.logradouro + ', ' : ''}${viaCepData.bairro ? viaCepData.bairro + ' - ' : ''}${viaCepData.localidade}/${viaCepData.uf}`);
    } catch {
      toast.error('Erro ao consultar o CEP automaticamente.');
    } finally {
      setLoadingCep(false);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setForm({ ...form, logoUrl: reader.result as string });
      reader.readAsDataURL(file);
    }
  };

  const handleSaveUser = (userData: Partial<Usuario>) => {
    const isEditing = !!editUser;
    const id = isEditing ? editUser.id : crypto.randomUUID();
    const record: Usuario = {
      id,
      nome: userData.nome || 'Novo Usuário',
      email: userData.email || '',
      senha: userData.senha || editUser?.senha || '',
      perfil: userData.perfil || 'mecanico',
      ativo: userData.ativo ?? true,
      criadoEm: editUser?.criadoEm || new Date().toISOString(),
      telefone: userData.telefone,
      especialidade: userData.especialidade,
      comissaoServico: userData.comissaoServico ?? 30,
      comissaoPeca: userData.comissaoPeca ?? 5,
      fotoUrl: userData.fotoUrl,
      fotoZoom: userData.fotoZoom,
      fotoPosX: userData.fotoPosX,
      fotoPosY: userData.fotoPosY,
      modulosAcesso: userData.modulosAcesso
    };

    setData(prev => {
      if (isEditing) return { ...prev, usuarios: prev.usuarios.map(u => u.id === id ? record : u) };
      return { ...prev, usuarios: [...prev.usuarios, record] };
    });
    toast.success(isEditing ? 'Usuário e acessos atualizados!' : 'Novo usuário cadastrado com sucesso!');
    setModalUserOpen(false);
    setEditUser(null);
  };

  const handleDeleteUser = (id: string) => {
    if (confirm("Deseja realmente remover este usuário?")) {
      setData(prev => ({ ...prev, usuarios: prev.usuarios.filter(u => u.id !== id) }));
      toast.success('Usuário removido.');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-black text-foreground">Empresa</h2>
            <p className="text-xs text-muted-foreground">Gerencie a identidade e o motor comercial da oficina</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-secondary/50 p-1 rounded-2xl border border-border">
          <button 
            type="button"
            onClick={() => setActiveSubTab('dados')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${activeSubTab === 'dados' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <ClipboardList className="w-3.5 h-3.5" /> Dados da Empresa
          </button>
          <button 
            type="button"
            onClick={() => setActiveSubTab('precificacao')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${activeSubTab === 'precificacao' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Calculator className="w-3.5 h-3.5" /> Precificação
          </button>
          <button 
            type="button"
            onClick={() => setActiveSubTab('usuarios')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${activeSubTab === 'usuarios' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Usuários
          </button>
          <button 
            type="button"
            onClick={() => setActiveSubTab('rh')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${activeSubTab === 'rh' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Users className="w-3.5 h-3.5" /> RH
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-sm">
        {activeSubTab === 'dados' && (
          <div className="space-y-8 animate-in slide-in-from-left-2 duration-300">
            <div className="flex flex-col md:flex-row items-center gap-8 pb-8 border-b border-border/50">
              <div className="relative group">
                <div className="w-32 h-32 rounded-[2rem] bg-secondary border-2 border-dashed border-border flex items-center justify-center overflow-hidden transition-all group-hover:border-primary/50">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="Logo" className="w-full h-full object-contain p-2" />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                  )}
                </div>
                <button type="button" onClick={() => logoInputRef.current?.click()} className="absolute -bottom-2 -right-2 p-2 bg-primary text-white rounded-xl shadow-lg hover:scale-110 transition-all">
                  <ImageIcon className="w-4 h-4" />
                </button>
                <input type="file" ref={logoInputRef} onChange={handleLogoChange} accept="image/*" className="hidden" />
              </div>
              <div className="text-center md:text-left">
                <h3 className="font-bold text-foreground">Logomarca e Identidade</h3>
                <p className="text-xs text-muted-foreground max-w-xs mt-1">Esta imagem aparecerá em todos os seus documentos (PDFs e Recibos).</p>
              </div>
            </div>

            <div className="space-y-6">
              {/* WhatsApp Integration Banner */}
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase text-foreground">WhatsApp da Empresa Configurado</h4>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500 text-white flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> Ativo para Envios e Recebimentos
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Número oficial utilizado para notificações automáticas, disparo de cotações de autopeças e envio de orçamentos: <span className="font-bold text-foreground">{form.celular || form.telefone || '+55 (24) 99989-0127'}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Grid Principal - Linha 1: Nome, CPF/CNPJ, CEP */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Nome da Empresa*</label>
                  <input 
                    value={form.nome || ''} 
                    onChange={e => setForm({...form, nome: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="MAZINHO CAR SERVICE" 
                  />
                </div>

                <div className="md:col-span-4 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">CPF/CNPJ*</label>
                  <input 
                    value={form.cnpj || ''} 
                    onChange={e => setForm({...form, cnpj: maskCNPJ(e.target.value)})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="07.045.964/0001-03" 
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">CEP da Empresa*</label>
                    {loadingCep && <span className="text-[9px] text-primary font-bold animate-pulse flex items-center gap-1"><Loader2 className="w-2.5 h-2.5 animate-spin" /> Buscando...</span>}
                  </div>
                  <div className="relative">
                    <input 
                      value={form.cep || ''} 
                      onChange={e => {
                        const masked = maskCEP(e.target.value);
                        setForm(prev => ({ ...prev, cep: masked }));
                        const rawCep = e.target.value.replace(/\D/g, '');
                        if (rawCep.length === 8) {
                          handleCepLookup(rawCep);
                        }
                      }} 
                      className="w-full bg-secondary/50 border border-border rounded-xl pl-3.5 pr-8 py-2.5 text-xs font-mono text-foreground focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="27333-262" 
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => form.cep && handleCepLookup(form.cep)}
                      disabled={loadingCep || !form.cep}
                      title="Consultar endereço pelo CEP"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      {loadingCep ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Linha 2: Email e Celular / WhatsApp Completo */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                    <input 
                      value={form.email || ''} 
                      onChange={e => setForm({...form, email: e.target.value})} 
                      className="w-full pl-10 pr-3.5 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs text-foreground focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="juliano.action@gmail.com" 
                    />
                  </div>
                </div>

                <div className="md:col-span-6 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Celular / WhatsApp (Número Completo)</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
                    <input 
                      value={form.celular || ''} 
                      onChange={e => {
                        const masked = maskPhone(e.target.value);
                        const rawDigits = extractPhoneCoreDigits(e.target.value);
                        const dddExtracted = rawDigits.length >= 2 ? rawDigits.slice(0, 2) : form.ddd;
                        setForm({
                          ...form, 
                          celular: masked,
                          telefone: masked,
                          ddd: dddExtracted,
                          whatsapp: rawDigits.length >= 10 ? `55${rawDigits}` : rawDigits
                        });
                      }} 
                      className="w-full pl-10 pr-3.5 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="+55 (24) 99989-0127" 
                    />
                  </div>
                </div>
              </div>

              {/* Linha 3: Endereço, Número, Complemento */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Endereço*</label>
                  <div className="relative">
                    <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                    <input 
                      value={form.endereco || ''} 
                      onChange={e => setForm({...form, endereco: e.target.value})} 
                      className="w-full pl-10 pr-3.5 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs text-foreground focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="Rua João Alvarenga" 
                    />
                  </div>
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Número*</label>
                  <input 
                    value={form.numero || ''} 
                    onChange={e => setForm({...form, numero: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground font-bold focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="612" 
                  />
                </div>

                <div className="md:col-span-5 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Complemento</label>
                  <input 
                    value={form.complemento || ''} 
                    onChange={e => setForm({...form, complemento: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="Cajueiro" 
                  />
                </div>
              </div>

              {/* Linha 4: Bairro, Cidade */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Bairro*</label>
                  <input 
                    value={form.bairro || ''} 
                    onChange={e => setForm({...form, bairro: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="Ponte Alta" 
                  />
                </div>

                <div className="md:col-span-6 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Cidade*</label>
                  <input 
                    value={form.cidade || ''} 
                    onChange={e => setForm({...form, cidade: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground font-bold focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="Barra Mansa" 
                  />
                </div>
              </div>

              {/* Linha 5: Código IBGE, Estado */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-4 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Código IBGE</label>
                  <input 
                    value={form.codigoIbge || ''} 
                    onChange={e => setForm({...form, codigoIbge: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="3300407" 
                  />
                </div>

                <div className="md:col-span-8 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Estado*</label>
                  <select 
                    value={form.estado || 'Rio de Janeiro'} 
                    onChange={e => setForm(prev => ({ ...prev, estado: e.target.value }))} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    {BRAZIL_STATES.map(ufName => (
                      <option key={ufName} value={ufName}>{ufName}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Linha 6: Regime Fiscal, Regime Especial, Natureza Legal, Natureza de Tributação */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Regime Fiscal</label>
                  <select 
                    value={form.regimeFiscal || 'Simples Nacional'} 
                    onChange={e => setForm({...form, regimeFiscal: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    <option value="Simples Nacional">Simples Nacional</option>
                    <option value="Lucro Presumido">Lucro Presumido</option>
                    <option value="Lucro Real">Lucro Real</option>
                    <option value="MEI">MEI</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Regime Especial</label>
                  <select 
                    value={form.regimeEspecial || ''} 
                    onChange={e => setForm({...form, regimeEspecial: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    <option value="">Nenhum</option>
                    <option value="Microempresa Municipal">Microempresa Municipal</option>
                    <option value="Estimativa">Estimativa</option>
                    <option value="Sociedade de Profissionais">Sociedade de Profissionais</option>
                    <option value="Cooperativa">Cooperativa</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Natureza Legal</label>
                  <select 
                    value={form.naturezaLegal || 'Sociedade Simples Limitada'} 
                    onChange={e => setForm({...form, naturezaLegal: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    <option value="Sociedade Simples Limitada">Sociedade Simples Limitada</option>
                    <option value="Sociedade Empresária Limitada">Sociedade Empresária Limitada</option>
                    <option value="Empresário Individual">Empresário Individual</option>
                    <option value="EIRELI">EIRELI</option>
                    <option value="Sociedade Anônima">Sociedade Anônima</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Natureza de Tributação</label>
                  <select 
                    value={form.naturezaTributacao || 'Isenção Parcial'} 
                    onChange={e => setForm({...form, naturezaTributacao: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    <option value="Isenção Parcial">Isenção Parcial</option>
                    <option value="Tributação no Município">Tributação no Município</option>
                    <option value="Tributação Fora do Município">Tributação Fora do Município</option>
                    <option value="Isenção Total">Isenção Total</option>
                    <option value="Imune">Imune</option>
                  </select>
                </div>
              </div>

              {/* Linha 7: Insc. Municipal, Insc. Estadual, Data de Abertura, Percentual de Ganho na Peça */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Insc. Municipal</label>
                  <input 
                    value={form.inscMunicipal || ''} 
                    onChange={e => setForm({...form, inscMunicipal: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="" 
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Insc. Estadual</label>
                  <input 
                    value={form.inscEstadual || ''} 
                    onChange={e => setForm({...form, inscEstadual: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="" 
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Data de Abertura</label>
                  <input 
                    type="date" 
                    value={form.dataAbertura || '2004-07-01'} 
                    onChange={e => setForm({...form, dataAbertura: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'precificacao' && (
          <MotorPrecificacaoTab form={form} setForm={setForm} />
        )}

        {activeSubTab === 'usuarios' && (
          <div className="space-y-6 animate-in slide-in-from-right-2 duration-300">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Equipe e Acessos</h3>
                  <p className="text-xs text-muted-foreground">Gerencie quem utiliza o sistema</p>
                </div>
              </div>
              <button onClick={() => { setEditUser(null); setModalUserOpen(true); }} className="px-5 py-2.5 bg-primary text-white rounded-xl font-bold text-xs flex items-center gap-2 hover:opacity-90">
                <Plus className="w-4 h-4" /> Novo Usuário
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.usuarios.map(u => {
                const placeholderAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(u.nome || 'User')}&background=f97316&color=fff&bold=true`;
                const allowedCount = u.modulosAcesso ? u.modulosAcesso.length : 13;

                return (
                  <div key={u.id} className="flex items-center gap-4 p-4 bg-secondary/30 border border-border rounded-2xl group hover:border-primary/40 transition-all">
                    <div className="w-12 h-12 rounded-full border-2 border-primary/50 overflow-hidden bg-black/40 flex items-center justify-center flex-shrink-0 relative">
                      <img
                        src={u.fotoUrl || placeholderAvatar}
                        alt={u.nome}
                        onError={(e) => { (e.target as HTMLImageElement).src = placeholderAvatar; }}
                        className="w-full h-full object-cover transition-transform"
                        style={{
                          transform: `scale(${u.fotoZoom || 1}) translate(${u.fotoPosX || 0}px, ${u.fotoPosY || 0}px)`,
                          transformOrigin: 'center center'
                        }}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-foreground truncate">{u.nome}</p>
                        <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded ${u.ativo ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                          {u.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span className="uppercase font-bold text-primary text-[10px] bg-primary/10 px-2 py-0.5 rounded">{u.perfil}</span>
                        <span className="text-[10px] text-muted-foreground font-semibold">
                          {allowedCount} {allowedCount === 1 ? 'módulo liberado' : 'módulos liberados'}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditUser(u); setModalUserOpen(true); }} className="p-2 rounded-lg hover:bg-card text-muted-foreground hover:text-foreground cursor-pointer" title="Editar Usuário & Acessos">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDeleteUser(u.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive cursor-pointer" title="Remover Usuário">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeSubTab === 'rh' && <RHControlSubTab />}

        <div className="pt-10 flex justify-end">
          <button onClick={onSave} className="w-full md:w-auto px-10 py-4 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 cursor-pointer">
            <Save className="w-5 h-5" /> SALVAR CONFIGURAÇÕES
          </button>
        </div>
      </div>

      {modalUserOpen && (
        <UsuarioModal
          initialUser={editUser}
          onSave={handleSaveUser}
          onClose={() => { setModalUserOpen(false); setEditUser(null); }}
        />
      )}
    </div>
  );
}