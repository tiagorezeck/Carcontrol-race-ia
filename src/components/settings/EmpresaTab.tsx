"use client";

import { useRef, useState } from 'react';
import { 
  Building2, Save, Image as ImageIcon, MapPin, Phone, 
  Mail, Target, CalendarDays, X, Plus, ShieldCheck,
  Percent, DollarSign, ClipboardList, Edit2, Trash2, Lock,
  Calculator
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import { CadastroModal } from '@/components/cadastros/CadastroModal';
import { MotorPrecificacaoTab } from '@/components/settings/MotorPrecificacaoTab';
import { UsuarioModal } from '@/components/settings/UsuarioModal';
import type { OficinaConfig, Usuario } from '@/types/mecanicaflow';

interface EmpresaTabProps {
  form: OficinaConfig;
  setForm: (config: OficinaConfig) => void;
  onSave: () => void;
}

const DIAS_SEMANA = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
];

export function EmpresaTab({ form, setForm, onSave }: EmpresaTabProps) {
  const { data, setData } = useApp();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [activeSubTab, setActiveSubTab] = useState<'dados' | 'metas' | 'precificacao' | 'usuarios'>('dados');
  const [dataExcluir, setDataExcluir] = useState('');
  
  const [vendedorId, setVendedorId] = useState('');
  const [tipoMeta, setTipoMeta] = useState<'valor' | 'percentual'>('valor');
  const [valorMeta, setValorMeta] = useState('');

  const [modalUserOpen, setModalUserOpen] = useState(false);
  const [editUser, setEditUser] = useState<Usuario | null>(null);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setForm({ ...form, logoUrl: reader.result as string });
      reader.readAsDataURL(file);
    }
  };

  const toggleDia = (id: number) => {
    const atual = form.diasTrabalhadosSemana || [];
    const novo = atual.includes(id) 
      ? atual.filter(d => d !== id) 
      : [...atual, id].sort();
    setForm({ ...form, diasTrabalhadosSemana: novo });
  };

  const addDataExcluida = () => {
    if (!dataExcluir) return;
    const atual = form.datasExcluidas || [];
    if (atual.includes(dataExcluir)) {
      toast.error("Data já está na lista.");
      return;
    }
    setForm({ ...form, datasExcluidas: [...atual, dataExcluir].sort() });
    setDataExcluir('');
  };

  const removeDataExcluida = (date: string) => {
    setForm({ ...form, datasExcluidas: (form.datasExcluidas || []).filter(d => d !== date) });
  };

  const addMetaVendedor = () => {
    if (!vendedorId || !valorMeta) {
      toast.error("Selecione um vendedor e o valor da meta.");
      return;
    }
    const valorGeral = form.metaMensal || 0;
    let valorFinal = Number(valorMeta);
    if (tipoMeta === 'percentual') valorFinal = (valorGeral * valorFinal) / 100;
    const novasMetas = [...(form.metasVendedores || [])];
    const index = novasMetas.findIndex(m => m.usuarioId === vendedorId);
    if (index >= 0) novasMetas[index].valor = valorFinal;
    else novasMetas.push({ usuarioId: vendedorId, valor: valorFinal });
    setForm({ ...form, metasVendedores: novasMetas });
    setVendedorId('');
    setValorMeta('');
    toast.success("Meta do vendedor adicionada!");
  };

  const removeMetaVendedor = (uid: string) => {
    setForm({ ...form, metasVendedores: (form.metasVendedores || []).filter(m => m.usuarioId !== uid) });
  };

  const totalMetasVendedores = (form.metasVendedores || []).reduce((s, m) => s + m.valor, 0);
  const diffMetas = (form.metaMensal || 0) - totalMetasVendedores;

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

        <div className="flex bg-secondary/50 p-1 rounded-xl border border-border">
          <button 
            onClick={() => setActiveSubTab('dados')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'dados' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <ClipboardList className="w-3.5 h-3.5" /> Dados da Empresa
          </button>
          <button 
            onClick={() => setActiveSubTab('metas')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'metas' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <Target className="w-3.5 h-3.5" /> Meta
          </button>
          <button 
            onClick={() => setActiveSubTab('precificacao')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'precificacao' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <Calculator className="w-3.5 h-3.5" /> Precificação
          </button>
          <button 
            onClick={() => setActiveSubTab('usuarios')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeSubTab === 'usuarios' ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground'}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Usuários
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
                      Número oficial utilizado para notificações automáticas, disparo de cotações de autopeças e envio de orçamentos: <span className="font-bold text-foreground">({form.ddd || '24'}) {form.celular || '9 9989-0127'}</span>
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
                    onChange={e => setForm({...form, cnpj: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="07.045.964/0001-03" 
                  />
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">CEP da Empresa*</label>
                  <input 
                    value={form.cep || ''} 
                    onChange={e => setForm({...form, cep: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="27.333-262" 
                  />
                </div>
              </div>

              {/* Linha 2: Email, DDD, Celular */}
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

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">DDD</label>
                  <input 
                    value={form.ddd || ''} 
                    onChange={e => {
                      const newDdd = e.target.value;
                      const cel = form.celular || '';
                      setForm({
                        ...form, 
                        ddd: newDdd,
                        telefone: `(${newDdd}) ${cel}`,
                        whatsapp: `${newDdd}${cel}`.replace(/\D/g, '')
                      });
                    }} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-center font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                    placeholder="24" 
                  />
                </div>

                <div className="md:col-span-4 space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Celular / WhatsApp (Envios e Recebimentos)</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
                    <input 
                      value={form.celular || ''} 
                      onChange={e => {
                        const newCel = e.target.value;
                        const ddd = form.ddd || '24';
                        setForm({
                          ...form, 
                          celular: newCel,
                          telefone: `(${ddd}) ${newCel}`,
                          whatsapp: `${ddd}${newCel}`.replace(/\D/g, '')
                        });
                      }} 
                      className="w-full pl-10 pr-3.5 py-2.5 bg-secondary/50 border border-border rounded-xl text-xs font-mono font-bold text-foreground focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="9 9989-0127" 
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
                    onChange={e => setForm({...form, estado: e.target.value})} 
                    className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground focus:ring-2 ring-primary/20 outline-none"
                  >
                    <option value="Rio de Janeiro">Rio de Janeiro</option>
                    <option value="São Paulo">São Paulo</option>
                    <option value="Minas Gerais">Minas Gerais</option>
                    <option value="Espírito Santo">Espírito Santo</option>
                    <option value="Paraná">Paraná</option>
                    <option value="Santa Catarina">Santa Catarina</option>
                    <option value="Rio Grande do Sul">Rio Grande do Sul</option>
                    <option value="Bahia">Bahia</option>
                    <option value="Goiás">Goiás</option>
                    <option value="Distrito Federal">Distrito Federal</option>
                    <option value="Pernambuco">Pernambuco</option>
                    <option value="Ceará">Ceará</option>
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

        {activeSubTab === 'metas' && (
          <div className="space-y-8 animate-in slide-in-from-right-2 duration-300">
            <div className="p-6 bg-primary/5 border border-primary/10 rounded-3xl space-y-6">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                <h3 className="text-sm font-black text-foreground uppercase tracking-widest">Metas e Parâmetros da Oficina</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Meta Mensal da Oficina (Geral)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">R$</span>
                    <input type="number" value={form.metaMensal || ''} onChange={e => setForm({...form, metaMensal: Number(e.target.value)})} className="w-full pl-11 pr-4 py-3 bg-card border border-border rounded-2xl text-sm font-mono font-black focus:ring-2 ring-primary/20 outline-none" placeholder="100000" />
                  </div>
                  <p className="text-[10px] text-muted-foreground ml-1">Meta global de faturamento mensal da oficina.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center gap-1">
                    Percentual de Ganho na Peça (%)
                    <span className="text-primary text-xs" title="Margem/mark-up alvo aplicada sobre o custo das peças">ⓘ</span>
                  </label>
                  <div className="relative">
                    <input 
                      type="number" 
                      value={form.percentualGanhoPeca !== undefined ? form.percentualGanhoPeca : 20} 
                      onChange={e => setForm({...form, percentualGanhoPeca: Number(e.target.value)})} 
                      className="w-full bg-card border border-border rounded-2xl pl-4 pr-9 py-3 text-sm font-mono font-black focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="20"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">%</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground ml-1">Meta de ganho/mark-up aplicada sobre o custo das peças.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1 flex items-center gap-1">
                    Valor do Homem/Hora (R$/h)
                    <span className="text-primary text-xs" title="Base para cobrança de serviços e remuneração variável">ⓘ</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">R$</span>
                    <input 
                      type="number" 
                      step="0.01"
                      value={form.valorHomemHora !== undefined ? form.valorHomemHora : 120} 
                      onChange={e => setForm({...form, valorHomemHora: Number(e.target.value)})} 
                      className="w-full pl-11 pr-4 py-3 bg-card border border-border rounded-2xl text-sm font-mono font-black focus:ring-2 ring-primary/20 outline-none" 
                      placeholder="120,00" 
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground ml-1">Base para cobrança de serviços e remuneração variável.</p>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-primary/10">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Dias da Semana Trabalhados</label>
                <div className="flex flex-wrap gap-2">
                  {DIAS_SEMANA.map(dia => {
                    const isSelected = (form.diasTrabalhadosSemana || []).includes(dia.id);
                    return (
                      <button key={dia.id} type="button" onClick={() => toggleDia(dia.id)} className={`px-3 py-2 rounded-xl text-xs font-bold border-2 transition-all ${isSelected ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20' : 'bg-card border-border text-muted-foreground hover:border-primary/30'}`}>
                        {dia.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-4 pt-6 border-t border-primary/10">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Distribuição por Equipe</label>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${diffMetas === 0 ? 'bg-status-success/10 text-status-success' : 'bg-status-warning/10 text-status-warning'}`}>
                    {diffMetas === 0 ? 'Meta 100% Distribuída' : `Faltam R$ ${diffMetas.toLocaleString()} para o total`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 p-4 bg-card rounded-2xl border border-border">
                  <select value={vendedorId} onChange={e => setVendedorId(e.target.value)} className="flex-1 min-w-[150px] bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold outline-none">
                    <option value="">Selecionar Vendedor...</option>
                    {data.usuarios.filter(u => u.ativo && (u.perfil === 'admin' || u.perfil === 'gerente' || u.perfil === 'caixa')).map(u => (
                      <option key={u.id} value={u.id}>{u.nome}</option>
                    ))}
                  </select>
                  <div className="flex bg-secondary p-1 rounded-xl border border-border">
                    <button onClick={() => setTipoMeta('valor')} className={`px-2 py-1 rounded-lg text-[10px] font-black ${tipoMeta === 'valor' ? 'bg-primary text-white' : 'text-muted-foreground'}`}><DollarSign className="w-3 h-3" /></button>
                    <button onClick={() => setTipoMeta('percentual')} className={`px-2 py-1 rounded-lg text-[10px] font-black ${tipoMeta === 'percentual' ? 'bg-primary text-white' : 'text-muted-foreground'}`}><Percent className="w-3 h-3" /></button>
                  </div>
                  <input type="number" placeholder={tipoMeta === 'valor' ? "R$ 0,00" : "%"} value={valorMeta} onChange={e => setValorMeta(e.target.value)} className="w-24 bg-secondary border border-border rounded-xl px-3 py-2 text-xs font-bold outline-none" />
                  <button onClick={addMetaVendedor} className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-black hover:opacity-90 transition-all">VINCULAR</button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(form.metasVendedores || []).map(meta => {
                    const user = data.usuarios.find(u => u.id === meta.usuarioId);
                    const perc = form.metaMensal ? (meta.valor / form.metaMensal) * 100 : 0;
                    return (
                      <div key={meta.usuarioId} className="flex items-center justify-between p-3 bg-card border border-border rounded-xl group">
                        <div>
                          <p className="text-[11px] font-black text-foreground">{user?.nome}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">R$ {meta.valor.toLocaleString()} ({perc.toFixed(1)}%)</p>
                        </div>
                        <button onClick={() => removeMetaVendedor(meta.usuarioId)} className="p-1.5 text-muted-foreground hover:text-status-danger opacity-0 group-hover:opacity-100 transition-all"><X className="w-4 h-4" /></button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Feriados e Exceções (Dias não trabalhados)</label>
              <div className="flex gap-2">
                <input type="date" value={dataExcluir} onChange={e => setDataExcluir(e.target.value)} className="flex-1 bg-secondary/50 border border-border rounded-2xl px-4 py-3 text-sm focus:ring-2 ring-primary/20 outline-none" />
                <button type="button" onClick={addDataExcluida} className="px-6 py-3 bg-secondary text-primary rounded-2xl font-bold text-xs hover:bg-primary hover:text-white transition-all flex items-center gap-2">
                  <Plus className="w-4 h-4" /> ADICIONAR
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                {(form.datasExcluidas || []).map(date => (
                  <div key={date} className="flex items-center gap-2 px-3 py-1.5 bg-secondary border border-border rounded-full text-[10px] font-bold text-foreground">
                    <CalendarDays className="w-3 h-3 text-primary" />
                    {new Date(date + 'T12:00:00').toLocaleDateString('pt-BR')}
                    <button onClick={() => removeDataExcluida(date)} className="p-0.5 hover:bg-card rounded-full text-muted-foreground hover:text-destructive">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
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