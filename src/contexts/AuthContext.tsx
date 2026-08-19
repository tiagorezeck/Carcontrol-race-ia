"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Usuario, PerfilUsuario } from '@/types/mecanicaflow';
import { useApp } from './AppContext';
import { sendSystemNotification } from '@/lib/systemNotifications';
import { toast } from 'sonner';

interface AuthContextType {
  user: Usuario | null;
  login: (nome: string, senha: string) => { success: boolean; message?: string; isPendingApproval?: boolean; isInactive?: boolean };
  register: (nome: string, cargo: PerfilUsuario, senha: string, telefone?: string) => { success: boolean; message?: string; pendingApproval?: boolean };
  logout: () => void;
  hasPermission: (moduloKey: string) => boolean;
  hasMobilePermission: (moduloKey: string) => boolean;
  isAdmin: boolean;
  isGerente: boolean;
  usuariosPendentes: Usuario[];
  aprovarUsuario: (usuarioId: string) => void;
  ativarUsuario: (usuarioId: string) => void;
  desativarUsuario: (usuarioId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, setData } = useApp();
  const [user, setUser] = useState<Usuario | null>(() => {
    const stored = localStorage.getItem('carcontrol_session');
    return stored ? JSON.parse(stored) : null;
  });

  // Garantir que o admin padrão exista na base de dados
  useEffect(() => {
    const hasAdmin = data.usuarios.some(u => u.nome.toLowerCase() === 'admin');
    if (!hasAdmin) {
      const adminPadrao: Usuario = {
        id: 'u1',
        nome: 'admin',
        email: 'admin@oficina.com',
        senha: '1234',
        perfil: 'admin',
        ativo: true,
        aguardandoAprovacao: false,
        criadoEm: new Date().toISOString()
      };
      setData(prev => ({
        ...prev,
        usuarios: [adminPadrao, ...prev.usuarios]
      }));
    }
  }, [data.usuarios, setData]);

  // Se o usuário logado for marcado como INATIVO no banco de dados, encerra a sessão imediatamente
  useEffect(() => {
    if (user && user.id !== 'u1' && user.nome.toLowerCase() !== 'admin') {
      const dbUser = data.usuarios.find(u => u.id === user.id || u.nome.toLowerCase() === user.nome.toLowerCase());
      if (dbUser && dbUser.ativo === false) {
        setUser(null);
        localStorage.removeItem('carcontrol_session');
        toast.error("Sua sessão foi encerrada: Seu usuário foi desativado pelo administrador.");
      }
    }
  }, [data.usuarios, user]);

  const login = (nome: string, senha: string) => {
    const trimmedNome = nome.trim();
    // 1. Lógica de Fallback para Admin Mestre com senha padrão
    if (trimmedNome.toLowerCase() === 'admin' && String(senha) === '1234') {
      const foundAdmin = data.usuarios.find(u => u.nome.toLowerCase() === 'admin');
      const adminUser = foundAdmin || {
        id: 'u1',
        nome: 'admin',
        email: 'admin@oficina.com',
        senha: '1234',
        perfil: 'admin',
        ativo: true,
        aguardandoAprovacao: false,
        criadoEm: new Date().toISOString()
      };
      setUser(adminUser);
      localStorage.setItem('carcontrol_session', JSON.stringify(adminUser));
      return { success: true };
    }

    // 2. Busca no banco de dados pelo nome de usuário
    const foundUser = data.usuarios.find(u => 
      u.nome.toLowerCase() === trimmedNome.toLowerCase()
    );

    if (!foundUser) {
      return { success: false, message: "Usuário não encontrado. Verifique o nome digitado ou realize seu cadastro." };
    }

    // 3. Validação de Senha
    if (String(foundUser.senha) !== String(senha)) {
      return { success: false, message: "Senha incorreta. Tente novamente." };
    }

    // 4. Validação de Autorização / Status Ativo (Regra de Negócio: Só entra se for autorizado)
    if (!foundUser.ativo) {
      if (foundUser.aguardandoAprovacao) {
        return { 
          success: false, 
          isPendingApproval: true,
          message: "Acesso pendente: Sua conta foi criada, mas está aguardando a liberação do administrador para entrar no sistema." 
        };
      }
      return { 
        success: false, 
        isInactive: true,
        message: "Acesso bloqueado: Este usuário foi marcado como Inativo no sistema. Não é possível entrar." 
      };
    }

    // 5. Sucesso: Usuário ativo com credenciais válidas
    setUser(foundUser);
    localStorage.setItem('carcontrol_session', JSON.stringify(foundUser));
    return { success: true };
  };

  const register = (nome: string, cargo: PerfilUsuario, senha: string, telefone?: string) => {
    const trimmedNome = nome.trim();
    const exists = data.usuarios.some(u => u.nome.toLowerCase() === trimmedNome.toLowerCase());
    if (exists) {
      return { success: false, message: "Este nome de usuário já está em uso. Escolha outro." };
    }

    // REGRA DE SEGURANÇA: Novo usuário inicia como INATIVO e aguardando aprovação
    const novoUsuario: Usuario = {
      id: crypto.randomUUID(),
      nome: trimmedNome,
      email: `${trimmedNome.toLowerCase().replace(/\s+/g, '')}@oficina.com`,
      senha,
      perfil: cargo,
      telefone: telefone || '',
      ativo: false, // Só entra se o administrador autorizar
      aguardandoAprovacao: true,
      criadoEm: new Date().toISOString()
    };

    setData(prev => ({
      ...prev,
      usuarios: [...prev.usuarios, novoUsuario]
    }));

    // Disparar notificação desktop / sistema caso permitido
    sendSystemNotification({
      title: '👤 Novo Cadastro de Usuário',
      body: `${trimmedNome} solicitou acesso como ${cargo}. Aguarda autorização no sistema.`,
      tag: `cadastro-${novoUsuario.id}`,
      dataUrl: '/configuracoes'
    });

    // NÃO faz login automático do usuário
    return { 
      success: true, 
      pendingApproval: true,
      message: "Cadastro realizado com sucesso! Sua conta foi enviada para o administrador e está aguardando liberação para acesso." 
    };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('carcontrol_session');
  };

  // Funções de Gerenciamento e Autorização de Usuários
  const aprovarUsuario = (usuarioId: string) => {
    setData(prev => {
      const userToApprove = prev.usuarios.find(u => u.id === usuarioId);
      const updated = prev.usuarios.map(u => {
        if (u.id === usuarioId) {
          return {
            ...u,
            ativo: true,
            aguardandoAprovacao: false,
            dataAprovacao: new Date().toISOString(),
            aprovadoPor: user?.nome || 'Admin'
          };
        }
        return u;
      });
      return { ...prev, usuarios: updated };
    });
    const target = data.usuarios.find(u => u.id === usuarioId);
    toast.success(`Usuário ${target?.nome || ''} aprovado com sucesso! Acesso liberado.`);
  };

  const ativarUsuario = (usuarioId: string) => {
    setData(prev => ({
      ...prev,
      usuarios: prev.usuarios.map(u => u.id === usuarioId ? { ...u, ativo: true, aguardandoAprovacao: false } : u)
    }));
    const target = data.usuarios.find(u => u.id === usuarioId);
    toast.success(`Usuário ${target?.nome || ''} ativado! Entrada liberada.`);
  };

  const desativarUsuario = (usuarioId: string) => {
    setData(prev => ({
      ...prev,
      usuarios: prev.usuarios.map(u => u.id === usuarioId ? { ...u, ativo: false } : u)
    }));
    const target = data.usuarios.find(u => u.id === usuarioId);
    toast.info(`Usuário ${target?.nome || ''} marcado como Inativo. Acesso bloqueado.`);
  };

  const usuariosPendentes = data.usuarios.filter(u => !u.ativo || u.aguardandoAprovacao);

  const hasPermission = (moduloKey: string) => {
    if (!user) return false;

    // Se o usuário está inativo, sem permissão
    if (user.ativo === false) return false;

    // 1. Se o usuário possui um conjunto individual de módulos customizado
    if (user.modulosAcesso && Array.isArray(user.modulosAcesso)) {
      return user.modulosAcesso.includes(moduloKey);
    }

    // 2. Administrador tem acesso irrestrito se não houver trava individual
    if (user.perfil === 'admin') return true;

    // 3. Permissão por Cargo (Matriz de Permissões)
    const permissaoCargo = data.permissoesPorCargo?.find(p => p.role === user.perfil);
    if (!permissaoCargo) {
      const defaults: Record<PerfilUsuario, string[]> = {
        admin: ['dashboard', 'satelite', 'painel', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'marketing', 'financeiro', 'cadastros', 'configuracoes'],
        gerente: ['dashboard', 'satelite', 'painel', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'marketing', 'financeiro', 'cadastros'],
        mecanico: ['satelite', 'painel', 'agenda', 'checkin'],
        caixa: ['agenda', 'caixa', 'crm', 'pos-venda', 'marketing']
      };
      return (defaults[user.perfil] || []).includes(moduloKey);
    }

    return permissaoCargo.modulosPermitidos.includes(moduloKey);
  };

  const hasMobilePermission = (moduloKey: string) => {
    if (!user) return false;
    if (user.ativo === false) return false;

    // 1. Se o usuário possui um conjunto individual de módulos customizado
    if (user.modulosAcesso && Array.isArray(user.modulosAcesso)) {
      return user.modulosAcesso.includes(moduloKey);
    }

    // 2. Administrador tem acesso total
    if (user.perfil === 'admin') return true;

    // 3. Matriz de Permissões Mobile por Cargo
    const permissaoMobileCargo = data.permissoesMobilePorCargo?.find(p => p.role === user.perfil);
    if (!permissaoMobileCargo) {
      // Padrões por cargo solicitados:
      // Vendedor / Caixa: Comercial e Operacional (CRM, Check-in/OS, Caixa, Agenda, Comercial, Pós-Venda)
      // Mecânico: Apenas Operacional (Race Control / Pista, Check-in/Diagnóstico, Agenda)
      // Gerente / Gestor: Todos
      const mobileDefaults: Record<PerfilUsuario, string[]> = {
        admin: ['dashboard', 'satelite', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'financeiro', 'cadastros'],
        gerente: ['dashboard', 'satelite', 'agenda', 'checkin', 'caixa', 'estoque', 'crm', 'comercial', 'pos-venda', 'financeiro', 'cadastros'],
        caixa: ['crm', 'checkin', 'caixa', 'agenda', 'comercial', 'pos-venda'],
        mecanico: ['satelite', 'checkin', 'agenda']
      };
      return (mobileDefaults[user.perfil] || []).includes(moduloKey);
    }

    return permissaoMobileCargo.modulosPermitidos.includes(moduloKey);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      login, 
      register,
      logout, 
      hasPermission,
      hasMobilePermission,
      isAdmin: user?.perfil === 'admin',
      isGerente: user?.perfil === 'gerente' || user?.perfil === 'admin',
      usuariosPendentes,
      aprovarUsuario,
      ativarUsuario,
      desativarUsuario
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}