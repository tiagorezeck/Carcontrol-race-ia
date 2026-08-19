"use client";

import { useState } from 'react';
import { 
  X, User, Mail, Lock, Phone, Wrench, Shield, Percent, 
  Upload, Link as LinkIcon, ZoomIn, MoveHorizontal, MoveVertical, 
  RotateCcw, ChevronDown, ChevronUp, Check, ShieldCheck, Sparkles,
  Target, TrendingUp, Edit3, DollarSign, Clock, CheckCircle2, Calendar
} from 'lucide-react';
import { MODULOS_SISTEMA } from './AcessoTab';
import type { Usuario, PerfilUsuario } from '@/types/mecanicaflow';
import type { UserGoal, OperationalGoal } from '@/types/goals';
import { UserGoalsModal } from '@/components/metas/UserGoalsModal';

interface UsuarioModalProps {
  initialUser?: Partial<Usuario> | null;
  onSave: (userData: Partial<Usuario>) => void;
  onClose: () => void;
}

export function UsuarioModal({ initialUser, onSave, onClose }: UsuarioModalProps) {
  const [nome, setNome] = useState(initialUser?.nome || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [senha, setSenha] = useState(initialUser?.senha || '');
  const [perfil, setPerfil] = useState<PerfilUsuario>(initialUser?.perfil || 'mecanico');
  const [telefone, setTelefone] = useState(initialUser?.telefone || '');
  const [dataNascimento, setDataNascimento] = useState(initialUser?.dataNascimento || '');
  const [especialidade, setEspecialidade] = useState(initialUser?.especialidade || '');
  const [comissaoServico, setComissaoServico] = useState<number>(initialUser?.comissaoServico ?? 30);
  const [comissaoPeca, setComissaoPeca] = useState<number>(initialUser?.comissaoPeca ?? 5);
  const [ativo, setAtivo] = useState(initialUser?.ativo ?? true);

  // Metas Individuais do Colaborador
  const [goals, setGoals] = useState<UserGoal[]>(initialUser?.goals || []);
  const [opGoals, setOpGoals] = useState<OperationalGoal[]>(initialUser?.operationalGoals || []);
  const [isGoalsModalOpen, setIsGoalsModalOpen] = useState(false);

  // Foto e Gamificação
  const [photoMode, setPhotoMode] = useState<'upload' | 'url'>('upload');
  const [fotoUrl, setFotoUrl] = useState(initialUser?.fotoUrl || '');
  const [fotoZoom, setFotoZoom] = useState<number>(initialUser?.fotoZoom ?? 1.0);
  const [fotoPosX, setFotoPosX] = useState<number>(initialUser?.fotoPosX ?? 0);
  const [fotoPosY, setFotoPosY] = useState<number>(initialUser?.fotoPosY ?? 0);

  // Módulos com Acesso Autorizado (Área Recolhida)
  const defaultModules = MODULOS_SISTEMA.map(m => m.key);
  const [modulosAcesso, setModulosAcesso] = useState<string[]>(
    initialUser?.modulosAcesso && initialUser.modulosAcesso.length > 0
      ? initialUser.modulosAcesso
      : defaultModules
  );
  const [isModulesExpanded, setIsModulesExpanded] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setFotoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetPhotoAdjustments = () => {
    setFotoZoom(1.0);
    setFotoPosX(0);
    setFotoPosY(0);
  };

  const toggleModulo = (moduloKey: string) => {
    setModulosAcesso(prev => 
      prev.includes(moduloKey) 
        ? prev.filter(m => m !== moduloKey) 
        : [...prev, moduloKey]
    );
  };

  const handleSelectAllModules = () => setModulosAcesso(defaultModules);
  const handleDeselectAllModules = () => setModulosAcesso([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !email.trim()) return;

    onSave({
      id: initialUser?.id,
      nome,
      email,
      senha: senha || undefined,
      perfil,
      telefone,
      dataNascimento,
      especialidade,
      comissaoServico: Number(comissaoServico),
      comissaoPeca: Number(comissaoPeca),
      ativo,
      fotoUrl,
      fotoZoom,
      fotoPosX,
      fotoPosY,
      modulosAcesso,
      goals,
      operationalGoals: opGoals
    });
  };

  const placeholderAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(nome || 'User')}&background=f97316&color=fff&bold=true`;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-card border border-border rounded-[2.5rem] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
        
        {/* HEADER DO MODAL */}
        <div className="flex items-center justify-between p-6 border-b border-border bg-secondary/30">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-primary/10 rounded-2xl text-primary glow-orange">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground tracking-tight">
                {initialUser?.id ? 'Editar Usuário & Gamificação' : 'Novo Usuário do Sistema'}
              </h2>
              <p className="text-xs text-muted-foreground">
                Configure os dados, foto de perfil para gamificação e permissões de acesso ao app.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CORPO DO FORMULÁRIO */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-8 custom-scrollbar">
          
          {/* SEÇÃO 1: DADOS PRINCIPAIS */}
          <div className="space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
              <User className="w-4 h-4" /> Dados de Acesso & Identificação
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Nome de Usuário (Login) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  E-mail <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@oficina.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Senha de Acesso {initialUser?.id ? '(deixe em branco se não quiser alterar)' : '*'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required={!initialUser?.id}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Perfil de Acesso (Cargo) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <select
                    value={perfil}
                    onChange={(e) => setPerfil(e.target.value as PerfilUsuario)}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground cursor-pointer"
                  >
                    <option value="admin">Administrador (Total)</option>
                    <option value="gerente">Gerente / Gestor</option>
                    <option value="mecanico">Mecânico / Técnico</option>
                    <option value="caixa">Caixa / Recepção</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Telefone</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="(24) 99999-9999"
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Data de Nascimento (Aniversário RH)</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="date"
                    value={dataNascimento}
                    onChange={(e) => setDataNascimento(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Especialidade / Função</label>
                <div className="relative">
                  <Wrench className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={especialidade}
                    onChange={(e) => setEspecialidade(e.target.value)}
                    placeholder="Ex: Motor, Suspensão, Injeção Eletrônica..."
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Comissão M.O. (%)</label>
                <div className="relative">
                  <Percent className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={comissaoServico}
                    onChange={(e) => setComissaoServico(Number(e.target.value))}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Comissão Peças (%)</label>
                <div className="relative">
                  <Percent className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={comissaoPeca}
                    onChange={(e) => setComissaoPeca(Number(e.target.value))}
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary/30 border border-border rounded-xl text-sm font-medium focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="userAtivoToggle"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                className="w-4 h-4 rounded text-primary border-border focus:ring-primary accent-primary cursor-pointer"
              />
              <label htmlFor="userAtivoToggle" className="text-xs font-bold text-foreground cursor-pointer">
                Usuário Ativo no Sistema
              </label>
            </div>
          </div>

          {/* SEÇÃO 2: FOTO DE PERFIL E ENQUADRAMENTO GAMIFICADO */}
          <div className="p-5 bg-secondary/20 border border-border rounded-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <h3 className="text-xs font-black uppercase tracking-widest text-foreground">
                  Foto de Perfil & Ajuste de Enquadramento (Gamificação)
                </h3>
              </div>

              <div className="flex items-center gap-1 p-1 bg-card border border-border rounded-xl">
                <button
                  type="button"
                  onClick={() => setPhotoMode('upload')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    photoMode === 'upload' ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Upload className="w-3 h-3" /> Upar Imagem
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoMode('url')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    photoMode === 'url' ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <LinkIcon className="w-3 h-3" /> Link de URL
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* LADO ESQUERDO: PREVIEW DA FOTO GAMIFICADA */}
              <div className="md:col-span-4 flex flex-col items-center justify-center p-4 bg-card border border-border rounded-2xl">
                <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-3">
                  Preview do Avatar no Race Control
                </p>

                <div className="relative w-28 h-28 rounded-full border-4 border-primary/50 overflow-hidden shadow-xl bg-black/40 flex items-center justify-center">
                  <img
                    src={fotoUrl || placeholderAvatar}
                    alt="Avatar Preview"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = placeholderAvatar;
                    }}
                    className="w-full h-full object-cover transition-transform duration-75 pointer-events-none"
                    style={{
                      transform: `scale(${fotoZoom}) translate(${fotoPosX}px, ${fotoPosY}px)`,
                      transformOrigin: 'center center'
                    }}
                  />
                  <div className="absolute inset-0 ring-1 ring-white/20 rounded-full pointer-events-none" />
                </div>

                <div className="mt-3 flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 rounded-full border border-primary/20 text-primary text-[10px] font-bold">
                  <span>Zoom: {Math.round(fotoZoom * 100)}%</span>
                  <span>•</span>
                  <span>Pos: ({fotoPosX}px, {fotoPosY}px)</span>
                </div>
              </div>

              {/* LADO DIREITO: CONTROLES DE AJUSTE */}
              <div className="md:col-span-8 space-y-4">
                {photoMode === 'upload' ? (
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5">
                      Carregar Arquivo de Imagem
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="w-full text-xs text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-primary file:text-white hover:file:bg-primary/90 cursor-pointer"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5">
                      URL da Imagem de Perfil
                    </label>
                    <input
                      type="url"
                      value={fotoUrl}
                      onChange={(e) => setFotoUrl(e.target.value)}
                      placeholder="https://exemplo.com/minha-foto.jpg"
                      className="w-full px-3.5 py-2 bg-card border border-border rounded-xl text-xs font-medium focus:outline-none focus:border-primary text-foreground"
                    />
                  </div>
                )}

                {/* CONTROLES DE ZOOM E POSIÇÃO */}
                <div className="p-3 bg-card border border-border rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                      <ZoomIn className="w-3.5 h-3.5 text-primary" /> Ajuste de Zoom
                    </span>
                    <span className="text-[11px] font-black text-primary">{Math.round(fotoZoom * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="1.0"
                    max="2.5"
                    step="0.05"
                    value={fotoZoom}
                    onChange={(e) => setFotoZoom(parseFloat(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                  />

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold text-muted-foreground flex items-center gap-1">
                          <MoveHorizontal className="w-3 h-3 text-primary" /> Posição X
                        </span>
                        <span className="text-[10px] font-bold text-foreground">{fotoPosX}px</span>
                      </div>
                      <input
                        type="range"
                        min="-50"
                        max="50"
                        step="1"
                        value={fotoPosX}
                        onChange={(e) => setFotoPosX(parseInt(e.target.value))}
                        className="w-full accent-primary cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-bold text-muted-foreground flex items-center gap-1">
                          <MoveVertical className="w-3 h-3 text-primary" /> Posição Y
                        </span>
                        <span className="text-[10px] font-bold text-foreground">{fotoPosY}px</span>
                      </div>
                      <input
                        type="range"
                        min="-50"
                        max="50"
                        step="1"
                        value={fotoPosY}
                        onChange={(e) => setFotoPosY(parseInt(e.target.value))}
                        className="w-full accent-primary cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetPhotoAdjustments}
                    className="text-[10px] font-bold text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 cursor-pointer pt-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Resetar Ajustes de Posição
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SEÇÃO 3: ÁREA RECOLHIDA - MÓDULOS DE ACESSO INDIVIDUAL */}
          <div className="border border-border rounded-2xl overflow-hidden bg-card shadow-xs transition-all">
            <button
              type="button"
              onClick={() => setIsModulesExpanded(!isModulesExpanded)}
              className="w-full p-4 bg-secondary/30 hover:bg-secondary/50 flex items-center justify-between text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-foreground">
                    Módulos com Acesso Autorizado (Sistema & Aplicativo Mobile)
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Clique para expadir e definir os módulos individualmente para este usuário
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-full ${
                  modulosAcesso.length === defaultModules.length
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    : 'bg-primary/10 text-primary border border-primary/20'
                }`}>
                  {modulosAcesso.length} de {defaultModules.length} Liberados
                </span>
                {isModulesExpanded ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>
            </button>

            {isModulesExpanded && (
              <div className="p-5 space-y-4 border-t border-border animate-in fade-in duration-200">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <span className="text-xs font-bold text-muted-foreground">
                    Selecione quais telas este usuário poderá acessar no sistema web e no app:
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllModules}
                      className="px-2.5 py-1 bg-primary/10 text-primary hover:bg-primary/20 text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Marcar Todos
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAllModules}
                      className="px-2.5 py-1 bg-secondary text-muted-foreground hover:text-foreground text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Desmarcar Todos
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {MODULOS_SISTEMA.map(m => {
                    const isAllowed = modulosAcesso.includes(m.key);
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => toggleModulo(m.key)}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                          isAllowed 
                            ? 'bg-primary/5 border-primary/40 text-foreground' 
                            : 'bg-secondary/10 border-border text-muted-foreground opacity-60 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <div className={`p-1.5 rounded-lg ${isAllowed ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground'}`}>
                            <m.icon className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-xs font-bold truncate">{m.label}</span>
                        </div>

                        <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                          isAllowed ? 'bg-primary border-primary text-white' : 'border-border bg-card'
                        }`}>
                          {isAllowed && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* SEÇÃO 4: METAS INDIVIDUAIS & PRODUTIVIDADE */}
          <div className="p-5 bg-primary/5 border border-primary/20 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-foreground">
                    Metas Individuais & Produtividade
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {perfil === 'mecanico' 
                      ? 'Defina quanto este produtivo precisa gerar/produzir por dia e metas operacionais.' 
                      : 'Defina a meta de faturamento/vendas, ticket médio e conversão deste colaborador.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsGoalsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-sm cursor-pointer shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Configurar Metas
              </button>
            </div>

            {/* Quick overview pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2 border-t border-primary/10">
              {perfil === 'mecanico' ? (
                <>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-primary" /> Meta Produção Diária
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {goals.find(g => g.type === 'producao_dia')?.target 
                        ? `R$ ${goals.find(g => g.type === 'producao_dia')?.target.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/dia` 
                        : 'Não definida'}
                    </p>
                  </div>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3 text-primary" /> Horas Produzidas
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {goals.find(g => g.type === 'horas_produzidas')?.target 
                        ? `${goals.find(g => g.type === 'horas_produzidas')?.target}h/mês` 
                        : 'Padrão (160h)'}
                    </p>
                  </div>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-primary" /> Metas Operacionais
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {opGoals.length} configuradas
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <DollarSign className="w-3 h-3 text-primary" /> Meta de Vendas (R$)
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {goals.find(g => g.type === 'money')?.target 
                        ? `R$ ${goals.find(g => g.type === 'money')?.target.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` 
                        : 'Não definida'}
                    </p>
                  </div>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <TrendingUp className="w-3 h-3 text-primary" /> Conversão Alvo
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {goals.find(g => g.type === 'conversion')?.target 
                        ? `${goals.find(g => g.type === 'conversion')?.target}%` 
                        : '60%'}
                    </p>
                  </div>
                  <div className="p-2.5 bg-card border border-border rounded-xl">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-primary" /> Metas Operacionais
                    </span>
                    <p className="text-sm font-black font-mono text-foreground mt-0.5">
                      {opGoals.length} configuradas
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* BOTÕES DE AÇÃO DO RODAPÉ */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-border text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-primary/20 transition-all cursor-pointer"
            >
              Salvar Usuário
            </button>
          </div>

        </form>
      </div>

      {/* MODAL DE CONFIGURAÇÃO DE METAS INDIVIDUAIS */}
      {isGoalsModalOpen && (
        <UserGoalsModal
          user={{
            id: initialUser?.id || 'temp',
            nome: nome || 'Colaborador',
            perfil: perfil,
            email: email,
            ativo: ativo,
            goals: goals,
            operationalGoals: opGoals
          } as Usuario}
          onClose={() => setIsGoalsModalOpen(false)}
          onSave={(updatedGoals, updatedOpGoals) => {
            setGoals(updatedGoals);
            setOpGoals(updatedOpGoals);
            setIsGoalsModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
