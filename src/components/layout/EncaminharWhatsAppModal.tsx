import React, { useState, useEffect } from 'react';
import { X, MessageCircle, Send, User, Wrench, Building2, PhoneCall, Sparkles, Check, Edit3 } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';

export interface NotificationForWA {
  id: string;
  title: string;
  description: string;
  carlosInsight: string;
  whatsappMsg: string;
  clienteNome?: string;
  clienteTelefone?: string;
  mecanicoNome?: string;
  mecanicoTelefone?: string;
}

interface EncaminharWhatsAppModalProps {
  notification: NotificationForWA | null;
  onClose: () => void;
}

export function EncaminharWhatsAppModal({ notification, onClose }: EncaminharWhatsAppModalProps) {
  const { data } = useApp();

  const gestorTelefone = data.oficinaConfig?.whatsapp || '24999890127';

  // Opção selecionada: 'gestor' | 'mecanico' | 'cliente' | 'comercial' | 'outro'
  const [recipientType, setRecipientType] = useState<'gestor' | 'mecanico' | 'cliente' | 'comercial' | 'outro'>('mecanico');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [nameInput, setNameInput] = useState<string>('');
  const [messageText, setMessageText] = useState<string>(notification?.whatsappMsg || '');

  // Lista de mecânicos e comercial dos usuários da oficina
  const mecanicos = data.usuarios.filter(u => u.perfil === 'mecanico' && u.ativo);
  const comercialStaff = data.usuarios.filter(u => (u.perfil === 'gerente' || u.perfil === 'admin' || u.perfil === 'caixa') && u.ativo);

  useEffect(() => {
    if (!notification) return;
    setMessageText(notification.whatsappMsg);

    // Selecionar destino padrão inteligente
    if (notification.mecanicoTelefone) {
      setRecipientType('mecanico');
      setPhoneInput(notification.mecanicoTelefone);
      setNameInput(notification.mecanicoNome || 'Mecânico Responsável');
    } else if (mecanicos.length > 0) {
      setRecipientType('mecanico');
      const m0 = mecanicos[0];
      setSelectedUserId(m0.id);
      setPhoneInput(m0.telefone || gestorTelefone);
      setNameInput(m0.nome);
    } else if (notification.clienteTelefone) {
      setRecipientType('cliente');
      setPhoneInput(notification.clienteTelefone);
      setNameInput(notification.clienteNome || 'Cliente');
    } else {
      setRecipientType('gestor');
      setPhoneInput(gestorTelefone);
      setNameInput('Gestor da Oficina');
    }
  }, [notification, gestorTelefone, mecanicos]);

  if (!notification) return null;

  const handleSelectRecipientType = (type: 'gestor' | 'mecanico' | 'cliente' | 'comercial' | 'outro') => {
    setRecipientType(type);
    if (type === 'gestor') {
      setPhoneInput(gestorTelefone);
      setNameInput('Gestor da Oficina');
    } else if (type === 'cliente') {
      setPhoneInput(notification.clienteTelefone || '');
      setNameInput(notification.clienteNome || 'Cliente');
    } else if (type === 'mecanico') {
      if (notification.mecanicoTelefone) {
        setPhoneInput(notification.mecanicoTelefone);
        setNameInput(notification.mecanicoNome || 'Mecânico Responsável');
      } else if (mecanicos.length > 0) {
        const m = mecanicos.find(u => u.id === selectedUserId) || mecanicos[0];
        setPhoneInput(m.telefone || '');
        setNameInput(m.nome);
      } else {
        setPhoneInput('');
        setNameInput('Mecânico');
      }
    } else if (type === 'comercial') {
      if (comercialStaff.length > 0) {
        const c = comercialStaff[0];
        setPhoneInput(c.telefone || gestorTelefone);
        setNameInput(c.nome);
      } else {
        setPhoneInput(gestorTelefone);
        setNameInput('Equipe Comercial');
      }
    } else {
      setPhoneInput('');
      setNameInput('Outro Contato');
    }
  };

  const handleSelectUser = (userId: string, isMecanico: boolean) => {
    setSelectedUserId(userId);
    const list = isMecanico ? mecanicos : comercialStaff;
    const u = list.find(item => item.id === userId);
    if (u) {
      setPhoneInput(u.telefone || '');
      setNameInput(u.nome);
    }
  };

  const handleSend = () => {
    const rawPhone = phoneInput.replace(/\D/g, '');
    if (!rawPhone || rawPhone.length < 8) {
      toast.error('Informe um número de telefone com DDD válido para enviar pelo WhatsApp.');
      return;
    }

    const cleanPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
    const encodedMsg = encodeURIComponent(messageText);
    const url = `https://wa.me/${cleanPhone}?text=${encodedMsg}`;

    window.open(url, '_blank');
    toast.success(`Notificação enviada via WhatsApp para ${nameInput || 'o contato'}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-card border border-border rounded-2xl max-w-lg w-full shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header (Fixo) */}
        <div className="flex items-center justify-between border-b border-border p-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/20">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground">Encaminhar via WhatsApp</h3>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-primary" /> Escolha o destinatário do alerta
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo com Rolagem (Scrollable Body) */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          
          {/* Resumo da Notificação */}
          <div className="p-3 bg-secondary/50 rounded-xl border border-border space-y-1">
            <p className="text-xs font-bold text-foreground">{notification.title}</p>
            <p className="text-[11px] text-muted-foreground">{notification.description}</p>
          </div>

          {/* Escolha do Destinatário */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-foreground block">Para quem deseja enviar?</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              
              <button
                type="button"
                onClick={() => handleSelectRecipientType('mecanico')}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  recipientType === 'mecanico'
                    ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                    : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Wrench className="w-4 h-4 mb-1" />
                  {recipientType === 'mecanico' && <Check className="w-3.5 h-3.5" />}
                </div>
                <div>
                  <span className="text-xs block">Mecânico</span>
                  <span className="text-[9px] opacity-80 block truncate">
                    {notification.mecanicoNome || 'Equipe Técnica'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRecipientType('comercial')}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  recipientType === 'comercial'
                    ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                    : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Building2 className="w-4 h-4 mb-1" />
                  {recipientType === 'comercial' && <Check className="w-3.5 h-3.5" />}
                </div>
                <div>
                  <span className="text-xs block">Comercial</span>
                  <span className="text-[9px] opacity-80 block truncate">Vendas / Atendimento</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRecipientType('cliente')}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  recipientType === 'cliente'
                    ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                    : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center justify-between">
                  <User className="w-4 h-4 mb-1" />
                  {recipientType === 'cliente' && <Check className="w-3.5 h-3.5" />}
                </div>
                <div>
                  <span className="text-xs block">Cliente</span>
                  <span className="text-[9px] opacity-80 block truncate">
                    {notification.clienteNome || 'Cliente OS'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRecipientType('gestor')}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  recipientType === 'gestor'
                    ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                    : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center justify-between">
                  <PhoneCall className="w-4 h-4 mb-1" />
                  {recipientType === 'gestor' && <Check className="w-3.5 h-3.5" />}
                </div>
                <div>
                  <span className="text-xs block">Gestor (Mim)</span>
                  <span className="text-[9px] opacity-80 block truncate">Oficina</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRecipientType('outro')}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between col-span-2 sm:col-span-2 ${
                  recipientType === 'outro'
                    ? 'bg-primary/10 border-primary text-primary font-bold shadow-sm'
                    : 'bg-secondary/40 border-border text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Edit3 className="w-4 h-4 mb-1" />
                  {recipientType === 'outro' && <Check className="w-3.5 h-3.5" />}
                </div>
                <div>
                  <span className="text-xs block">Outro Contato / Fornecedor</span>
                  <span className="text-[9px] opacity-80 block">Digitar número de telefone...</span>
                </div>
              </button>

            </div>
          </div>

          {/* Sub-Seleção de Usuário Específico se Mecânico/Comercial */}
          {recipientType === 'mecanico' && mecanicos.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground block">Selecione o Mecânico:</label>
              <select
                value={selectedUserId}
                onChange={(e) => handleSelectUser(e.target.value, true)}
                className="w-full bg-secondary border border-border rounded-xl p-2 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {mecanicos.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.nome} {m.especialidade ? `(${m.especialidade})` : ''} - {m.telefone || 'Sem telefone'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {recipientType === 'comercial' && comercialStaff.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground block">Selecione o Atendente/Gerente:</label>
              <select
                value={selectedUserId}
                onChange={(e) => handleSelectUser(e.target.value, false)}
                className="w-full bg-secondary border border-border rounded-xl p-2 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {comercialStaff.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({c.perfil.toUpperCase()}) - {c.telefone || 'Sem telefone'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Campo de Telefone e Nome */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Nome do Destinatário:</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ex: João Mecânico"
                className="w-full bg-secondary border border-border rounded-xl p-2 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">Telefone WhatsApp (DDD):</label>
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Ex: 24 99989-0127"
                className="w-full bg-secondary border border-border rounded-xl p-2 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {/* Mensagem Editável */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-muted-foreground block">Mensagem a ser enviada:</label>
              <span className="text-[10px] text-primary italic">Você pode editar o texto abaixo</span>
            </div>
            <textarea
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              rows={4}
              className="w-full bg-secondary/80 border border-border rounded-xl p-2.5 text-xs text-foreground font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

        </div>

        {/* Rodapé de Ação (Fixo) */}
        <div className="p-3 sm:p-4 border-t border-border bg-card rounded-b-2xl shrink-0 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-secondary hover:bg-muted text-foreground text-xs font-bold rounded-xl transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSend}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-md transition-transform active:scale-95"
          >
            <Send className="w-4 h-4" /> Enviar para {nameInput || 'Contato'}
          </button>
        </div>

      </div>
    </div>
  );
}
