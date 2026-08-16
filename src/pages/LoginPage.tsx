"use client";

import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Brand } from '@/components/layout/Brand';
import { User, Lock, ArrowRight, Loader2, ShieldCheck, Briefcase, Phone, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import type { PerfilUsuario } from '@/types/mecanicaflow';

export default function LoginPage() {
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const [isRegistering, setIsRegistering] = useState(false);
  const [nome, setNome] = useState('admin');
  const [senha, setSenha] = useState('1234');
  const [telefone, setTelefone] = useState('');
  const [cargo, setCargo] = useState<PerfilUsuario>('mecanico');
  const [loading, setLoading] = useState(false);

  // Estado para feedback de cadastro aguardando autorização
  const [pendingSuccessData, setPendingSuccessData] = useState<{ nome: string; cargo: string } | null>(null);
  const [loginAlert, setLoginAlert] = useState<{ type: 'pending' | 'inactive' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLoginAlert(null);
    
    setTimeout(() => {
      if (isRegistering) {
        const result = register(nome, cargo, senha, telefone);
        setLoading(false);
        if (result.success && result.pendingApproval) {
          setPendingSuccessData({ nome, cargo });
          toast.info("Cadastro realizado! Aguardando autorização do administrador.");
        } else if (result.success) {
          toast.success("Conta criada com sucesso!");
          const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/";
          navigate(from, { replace: true });
        } else {
          toast.error(result.message || "Erro ao processar cadastro.");
        }
      } else {
        const result = login(nome, senha);
        setLoading(false);
        if (result.success) {
          toast.success("Bem-vindo ao CARCONTROL!");
          const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/";
          navigate(from, { replace: true });
        } else {
          if (result.isPendingApproval) {
            setLoginAlert({
              type: 'pending',
              message: result.message || 'Sua conta está cadastrada, porém aguarda liberação do administrador para entrar no sistema.'
            });
            toast.warning("Acesso pendente de liberação pelo administrador.");
          } else if (result.isInactive) {
            setLoginAlert({
              type: 'inactive',
              message: result.message || 'Este usuário foi marcado como Inativo no sistema. Não é possível acessar.'
            });
            toast.error("Usuário inativo no sistema.");
          } else {
            setLoginAlert({
              type: 'error',
              message: result.message || 'Credenciais inválidas. Verifique seu usuário e senha.'
            });
            toast.error(result.message || "Erro ao fazer login.");
          }
        }
      }
    }, 600);
  };

  const handleBackToLogin = () => {
    setPendingSuccessData(null);
    setIsRegistering(false);
    setLoginAlert(null);
    setSenha('');
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px]" />

      <div className="w-full max-w-md space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="flex flex-col items-center text-center space-y-4">
          <Brand className="scale-125 mb-4" />
          <div className="space-y-1">
            <h1 className="text-2xl font-black text-foreground tracking-tight">
              {pendingSuccessData 
                ? 'Aguardando Liberação' 
                : isRegistering 
                ? 'Criar Nova Conta' 
                : 'Acesso ao Sistema'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {pendingSuccessData 
                ? 'Seu cadastro foi recebido com sucesso' 
                : isRegistering 
                ? 'Preencha os dados para solicitar acesso' 
                : 'Digite suas credenciais para entrar'}
            </p>
          </div>
        </div>

        {/* TELA DE SUCESSO DO CADASTRO (AGUARDANDO APROVAÇÃO DO ADMIN) */}
        {pendingSuccessData ? (
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-2xl shadow-primary/5 space-y-6 animate-in fade-in duration-300">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-amber-500/10 text-amber-500 rounded-3xl mx-auto flex items-center justify-center border border-amber-500/20 shadow-inner">
                <Clock className="w-8 h-8 animate-pulse" />
              </div>
              
              <div className="space-y-2">
                <h2 className="text-lg font-black text-foreground">
                  Cadastro Realizado com Sucesso!
                </h2>
                <div className="p-4 bg-secondary/50 border border-border rounded-2xl text-left space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-bold">Usuário:</span>
                    <span className="font-mono font-bold text-foreground">{pendingSuccessData.nome}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-bold">Cargo Solicitado:</span>
                    <span className="font-bold text-primary uppercase text-[11px]">{pendingSuccessData.cargo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground font-bold">Status:</span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black text-[10px] uppercase">
                      Aguardando Liberação
                    </span>
                  </div>
                </div>

                <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-2xl text-left space-y-1.5">
                  <div className="flex items-center gap-2 text-primary font-bold text-xs">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Controle de Entrada Ativo</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Uma notificação foi enviada ao administrador da oficina. Por segurança, você só poderá entrar no sistema <strong>após o administrador autorizar e ativar sua conta</strong>.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleBackToLogin}
              className="w-full py-4 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              VOLTAR AO LOGIN
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-[2.5rem] p-8 shadow-2xl shadow-primary/5">
            {/* ALERTA DE BLOQUEIO / CONTA PENDENTE OU INATIVA */}
            {loginAlert && (
              <div className={`mb-5 p-4 rounded-2xl border text-xs space-y-1.5 animate-in slide-in-from-top-2 duration-200 ${
                loginAlert.type === 'pending'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                  : loginAlert.type === 'inactive'
                  ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {loginAlert.type === 'pending' 
                      ? 'Aguardando Liberação do Administrador' 
                      : loginAlert.type === 'inactive' 
                      ? 'Usuário Inativo / Acesso Bloqueado' 
                      : 'Erro de Acesso'}
                  </span>
                </div>
                <p className="text-[11px] opacity-90 leading-relaxed">{loginAlert.message}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Nome de Usuário</label>
                <div className="relative group">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <input 
                    required
                    type="text"
                    value={nome}
                    onChange={e => { setNome(e.target.value); setLoginAlert(null); }}
                    className="w-full pl-11 pr-4 py-3.5 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none transition-all"
                    placeholder="Ex: joaosilva"
                    autoFocus
                  />
                </div>
              </div>

              {isRegistering && (
                <>
                  <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Cargo / Função</label>
                    <div className="relative group">
                      <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                      <select 
                        required
                        value={cargo}
                        onChange={e => setCargo(e.target.value as PerfilUsuario)}
                        className="w-full pl-11 pr-4 py-3.5 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none transition-all appearance-none"
                      >
                        <option value="mecanico">Mecânico / Técnico</option>
                        <option value="caixa">Caixa / Recepção</option>
                        <option value="gerente">Gerente / Gestor</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Telefone / WhatsApp (Opcional)</label>
                    <div className="relative group">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                      <input 
                        type="tel"
                        value={telefone}
                        onChange={e => setTelefone(e.target.value)}
                        className="w-full pl-11 pr-4 py-3.5 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none transition-all"
                        placeholder="(24) 99999-9999"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Senha</label>
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <input 
                    required
                    type="password"
                    value={senha}
                    onChange={e => { setSenha(e.target.value); setLoginAlert(null); }}
                    className="w-full pl-11 pr-4 py-3.5 bg-secondary/50 border border-border rounded-2xl text-sm focus:ring-2 ring-primary/20 outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {isRegistering && (
                <div className="p-3 bg-primary/5 border border-primary/20 rounded-2xl flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <p className="text-[11px]">
                    Após o envio, o administrador receberá um alerta para <strong>autorizar e liberar</strong> sua entrada no sistema.
                  </p>
                </div>
              )}

              <button 
                disabled={loading}
                type="submit" 
                className="w-full py-4 bg-primary text-white rounded-2xl font-black shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                  <>
                    {isRegistering ? 'SOLICITAR CADASTRO' : 'ENTRAR NO SISTEMA'}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-border text-center">
              <button 
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setLoginAlert(null);
                  if (!isRegistering) {
                    setNome('');
                    setSenha('');
                  }
                }}
                className="text-xs font-bold text-primary hover:underline flex items-center justify-center gap-2 mx-auto cursor-pointer"
              >
                {isRegistering ? (
                  <>Já tenho uma conta autorizada. <span className="uppercase">Fazer Login</span></>
                ) : (
                  <>Não tem acesso? <span className="uppercase">Criar Conta</span></>
                )}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          <ShieldCheck className="w-3 h-3 text-primary" />
          Ambiente Seguro com Controle de Autorização CARCONTROL
        </div>
      </div>
    </div>
  );
}