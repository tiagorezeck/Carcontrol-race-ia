"use client";

import { useState } from 'react';
import { X, Save, Plus, Trash2, Truck, User, Phone, Mail, Briefcase, MapPin } from 'lucide-react';
import type { Fornecedor, ContatoFornecedor } from '@/types/mecanicaflow';
import { 
  maskPhone, normalizePhone, validatePhone,
  maskCNPJ, normalizeCNPJ, validateCNPJ,
  normalizeEmail, validateEmail
} from '@/utils/dataStandardizationEngine';
import { toast } from 'sonner';

interface FornecedorModalProps {
  fornecedor?: Fornecedor;
  onSave: (fornecedor: Partial<Fornecedor>) => void;
  onClose: () => void;
}

export function FornecedorModal({ fornecedor, onSave, onClose }: FornecedorModalProps) {
  const [formData, setFormData] = useState({
    nome: fornecedor?.nome || '',
    cnpj: fornecedor?.cnpj ? normalizeCNPJ(fornecedor.cnpj) : '',
    telefone: fornecedor?.telefone ? normalizePhone(fornecedor.telefone) : '',
    email: fornecedor?.email || '',
    segmento: fornecedor?.segmento || '',
    endereco: fornecedor?.endereco || '',
    observacoes: fornecedor?.observacoes || '',
    limiteCrediario: fornecedor?.limiteCrediario || 0
  });

  const [contatos, setContatos] = useState<Partial<ContatoFornecedor>[]>(
    fornecedor?.contatos?.map(c => ({
      ...c,
      telefone: c.telefone ? normalizePhone(c.telefone) : '',
      email: c.email ? normalizeEmail(c.email) : ''
    })) || [{ id: crypto.randomUUID(), nome: '', cargo: 'Vendedor', telefone: '', email: '', mostrarAtalho: false }]
  );

  const addContato = () => {
    setContatos([...contatos, { id: crypto.randomUUID(), nome: '', cargo: 'Vendedor', telefone: '', email: '', mostrarAtalho: false }]);
  };

  const removeContato = (id: string) => {
    setContatos(contatos.filter(c => c.id !== id));
  };

  const updateContato = (id: string, field: keyof ContatoFornecedor, value: string | boolean) => {
    setContatos(contatos.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleToggleAtalho = (id: string, checked: boolean) => {
    if (checked) {
      const checkedCount = contatos.filter(c => c.mostrarAtalho).length;
      if (checkedCount >= 3) {
        toast.error("Você já selecionou os 3 contatos mais importantes. Desmarque um antes de selecionar outro.");
        return;
      }
    }
    updateContato(id, 'mostrarAtalho', checked);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nome.trim()) {
      toast.error("O nome do fornecedor é obrigatório.");
      return;
    }

    // Validação CNPJ se preenchido
    if (formData.cnpj.trim()) {
      const cnpjCheck = validateCNPJ(formData.cnpj, false);
      if (!cnpjCheck.valid) {
        toast.error(cnpjCheck.error || 'CNPJ do fornecedor inválido.');
        return;
      }
    }

    // Validação Telefone se preenchido
    if (formData.telefone.trim()) {
      const phoneCheck = validatePhone(formData.telefone, false);
      if (!phoneCheck.valid) {
        toast.error(phoneCheck.error || 'Telefone principal inválido.');
        return;
      }
    }

    // Validação Email se preenchido
    if (formData.email.trim()) {
      const emailCheck = validateEmail(formData.email, false);
      if (!emailCheck.valid) {
        toast.error(emailCheck.error || 'E-mail do fornecedor inválido.');
        return;
      }
    }

    // Validar contatos
    const contatosValidados: ContatoFornecedor[] = [];
    for (let i = 0; i < contatos.length; i++) {
      const c = contatos[i];
      if (c.nome?.trim()) {
        if (c.telefone?.trim()) {
          const cPhoneCheck = validatePhone(c.telefone, false);
          if (!cPhoneCheck.valid) {
            toast.error(`Contato "${c.nome}": ${cPhoneCheck.error}`);
            return;
          }
        }
        if (c.email?.trim()) {
          const cEmailCheck = validateEmail(c.email, false);
          if (!cEmailCheck.valid) {
            toast.error(`Contato "${c.nome}": ${cEmailCheck.error}`);
            return;
          }
        }
        contatosValidados.push({
          id: c.id || crypto.randomUUID(),
          nome: c.nome.trim(),
          cargo: c.cargo || 'Vendedor',
          telefone: c.telefone?.trim() ? normalizePhone(c.telefone) : undefined,
          email: c.email?.trim() ? normalizeEmail(c.email) : undefined,
          mostrarAtalho: !!c.mostrarAtalho
        });
      }
    }

    onSave({ 
      ...formData,
      nome: formData.nome.trim(),
      cnpj: formData.cnpj.trim() ? normalizeCNPJ(formData.cnpj) : undefined,
      telefone: formData.telefone.trim() ? normalizePhone(formData.telefone) : undefined,
      email: formData.email.trim() ? normalizeEmail(formData.email) : undefined,
      contatos: contatosValidados 
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">{fornecedor ? 'Editar' : 'Novo'} Fornecedor</h2>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Gestão de Parceiros e Suprimentos</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Dados da Empresa */}
          <section className="space-y-4">
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
              <Truck className="w-3 h-3" /> Dados da Empresa
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase">Razão Social / Nome *</label>
                <input 
                  required
                  value={formData.nome} 
                  onChange={e => setFormData({...formData, nome: e.target.value})}
                  placeholder="Ex: Auto Peças Central Ltda"
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase">CNPJ</label>
                <input 
                  value={formData.cnpj} 
                  onChange={e => setFormData({...formData, cnpj: maskCNPJ(e.target.value)})}
                  placeholder="00.000.000/0000-00"
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center justify-between">
                  <span>Telefone Principal</span>
                  <span className="text-[9px] font-mono">+55 (XX) XXXXX-XXXX</span>
                </label>
                <input 
                  value={formData.telefone} 
                  onChange={e => setFormData({...formData, telefone: maskPhone(e.target.value)})}
                  placeholder="+55 (00) 00000-0000"
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm font-mono focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase">E-mail Comercial</label>
                <input 
                  type="email"
                  value={formData.email} 
                  onChange={e => setFormData({...formData, email: e.target.value})}
                  placeholder="comercial@fornecedor.com"
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase">Segmento / Especialidade</label>
                <input 
                  value={formData.segmento} 
                  onChange={e => setFormData({...formData, segmento: e.target.value})}
                  placeholder="Ex: Peças de Motor, Suspensão, Lubrificantes..."
                  className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase flex items-center gap-1">
                  <span>Limite de Crediário Concedido (R$)</span>
                </label>
                <input 
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.limiteCrediario || ''} 
                  onChange={e => setFormData({...formData, limiteCrediario: parseFloat(e.target.value) || 0})}
                  placeholder="0,00"
                  className="w-full px-4 py-2.5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-sm font-bold font-mono text-emerald-700 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500/50 outline-none"
                />
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[10px] font-black text-muted-foreground uppercase">Endereço</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input 
                    value={formData.endereco} 
                    onChange={e => setFormData({...formData, endereco: e.target.value})}
                    placeholder="Rua, Número, Bairro, Cidade - UF"
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary border border-border rounded-xl text-sm focus:ring-2 focus:ring-primary/50 outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Pessoas de Contato */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <User className="w-3 h-3" /> Pessoas de Contato
              </h3>
              <button 
                type="button"
                onClick={addContato}
                className="text-[10px] font-black text-primary hover:underline flex items-center gap-1 uppercase"
              >
                <Plus className="w-3 h-3" /> Adicionar Pessoa
              </button>
            </div>

            <div className="space-y-3">
              {contatos.map((contato, index) => (
                <div key={contato.id} className="p-4 bg-secondary/30 border border-border rounded-2xl relative group animate-in slide-in-from-top-2 duration-200">
                  <button 
                    type="button"
                    onClick={() => removeContato(contato.id!)}
                    className="absolute top-2 right-2 p-1.5 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-muted-foreground uppercase">Nome</label>
                      <div className="relative">
                        <User className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                        <input 
                          value={contato.nome} 
                          onChange={e => updateContato(contato.id!, 'nome', e.target.value)}
                          placeholder="Nome do contato"
                          className="w-full pl-8 pr-3 py-1.5 bg-card border border-border rounded-lg text-xs focus:ring-1 focus:ring-primary/50 outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-muted-foreground uppercase">Cargo / Função</label>
                      <div className="relative">
                        <Briefcase className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                        <select 
                          value={contato.cargo} 
                          onChange={e => updateContato(contato.id!, 'cargo', e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-card border border-border rounded-lg text-xs focus:ring-1 focus:ring-primary/50 outline-none appearance-none"
                        >
                          <option value="Vendedor">Vendedor</option>
                          <option value="Compras">Compras</option>
                          <option value="Gerente">Gerente</option>
                          <option value="Financeiro">Financeiro</option>
                          <option value="Logística">Logística</option>
                          <option value="Outro">Outro</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-muted-foreground uppercase">Telefone / WhatsApp</label>
                      <div className="relative">
                        <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                        <input 
                          value={contato.telefone} 
                          onChange={e => updateContato(contato.id!, 'telefone', maskPhone(e.target.value))}
                          placeholder="+55 (00) 00000-0000"
                          className="w-full pl-8 pr-3 py-1.5 bg-card border border-border rounded-lg text-xs font-mono focus:ring-1 focus:ring-primary/50 outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-muted-foreground uppercase">E-mail</label>
                      <div className="relative">
                        <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                        <input 
                          type="email"
                          value={contato.email} 
                          onChange={e => updateContato(contato.id!, 'email', e.target.value)}
                          placeholder="email@contato.com"
                          className="w-full pl-8 pr-3 py-1.5 bg-card border border-border rounded-lg text-xs focus:ring-1 focus:ring-primary/50 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        checked={!!contato.mostrarAtalho}
                        onChange={e => handleToggleAtalho(contato.id!, e.target.checked)}
                        className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                      />
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        Mostrar no atalho do card (Contato Importante)
                      </span>
                    </label>
                    {contato.mostrarAtalho && (
                      <span className="text-[9px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded uppercase tracking-wider animate-pulse">
                        Destaque Ativo
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase">Observações Internas</label>
            <textarea 
              value={formData.observacoes} 
              onChange={e => setFormData({...formData, observacoes: e.target.value})}
              rows={3}
              placeholder="Ex: Melhores dias para pedido, prazos de entrega, condições de pagamento negociadas..."
              className="w-full px-4 py-2.5 bg-secondary border border-border rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary/50 outline-none"
            />
          </div>
        </form>

        {/* Footer Actions */}
        <div className="p-5 border-t border-border bg-secondary/10 flex gap-3">
          <button 
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-secondary text-secondary-foreground rounded-xl font-bold text-sm hover:bg-secondary/80 transition-all"
          >
            Cancelar
          </button>
          <button 
            onClick={handleSubmit}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-primary text-primary-foreground rounded-xl font-black text-sm hover:opacity-90 shadow-lg shadow-primary/20 transition-all"
          >
            <Save className="w-5 h-5" /> {fornecedor ? 'Salvar Alterações' : 'Cadastrar Fornecedor'}
          </button>
        </div>
      </div>
    </div>
  );
}