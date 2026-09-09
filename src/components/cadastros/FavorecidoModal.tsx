import React, { useState, useEffect } from 'react';
import { X, Save, Building2, Phone, Tag, FileText, Plus, Check, Receipt, CreditCard, History, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import type { Favorecido, FavorecidoPagamentoHistorico } from '@/types/mecanicaflow';
import {
  maskPhone, normalizePhone, validatePhone,
  maskCpfCnpj, normalizeCpfCnpj, validateCpfCnpj
} from '@/utils/dataStandardizationEngine';

interface FavorecidoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (favorecido: Omit<Favorecido, 'id' | 'criadoEm'> & { id?: string }) => void;
  initialData?: Favorecido | null;
  defaultNome?: string;
}

export function FavorecidoModal({
  isOpen,
  onClose,
  onSave,
  initialData,
  defaultNome = ''
}: FavorecidoModalProps) {
  const { data } = useApp();
  const [tab, setTab] = useState<'dados' | 'historico'>('dados');

  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [categoria, setCategoria] = useState('');
  const [documento, setDocumento] = useState('');
  const [observacoes, setObservacoes] = useState('');
  
  // Produtos e Serviços Fornecidos
  const [produtosServicos, setProdutosServicos] = useState<string[]>([]);
  const [novoItem, setNovoItem] = useState('');

  // Padrões Financeiros
  const [categoriaPadraoId, setCategoriaPadraoId] = useState('');
  const [formaPagamentoPadrao, setFormaPagamentoPadrao] = useState('Boleto');

  // Histórico de pagamentos
  const [historicoPagamentos, setHistoricoPagamentos] = useState<FavorecidoPagamentoHistorico[]>([]);

  useEffect(() => {
    if (initialData) {
      setNome(initialData.nome || '');
      setTelefone(initialData.telefone ? normalizePhone(initialData.telefone) : '');
      setCategoria(initialData.categoria || '');
      setDocumento(initialData.documento ? normalizeCpfCnpj(initialData.documento) : '');
      setObservacoes(initialData.observacoes || '');
      setProdutosServicos(initialData.produtosServicos || (initialData.nome.toLowerCase().includes('saae') ? ['Água', 'Conta de Água', 'Taxa de Esgoto'] : []));
      setCategoriaPadraoId(initialData.categoriaPadraoId || '');
      setFormaPagamentoPadrao(initialData.formaPagamentoPadrao || 'Boleto');
      setHistoricoPagamentos(initialData.historicoPagamentos || []);
    } else {
      setNome(defaultNome || '');
      setTelefone('');
      setCategoria('');
      setDocumento('');
      setObservacoes('');
      setProdutosServicos(defaultNome.toLowerCase().includes('saae') ? ['Água', 'Conta de Água', 'Taxa de Esgoto'] : []);
      setCategoriaPadraoId('');
      setFormaPagamentoPadrao('Boleto');
      setHistoricoPagamentos([]);
    }
  }, [initialData, defaultNome, isOpen]);

  if (!isOpen) return null;

  const handleAddProdutoServico = (itemToAdd?: string) => {
    const valor = (itemToAdd || novoItem).trim();
    if (!valor) return;
    if (!produtosServicos.some(p => p.toLowerCase() === valor.toLowerCase())) {
      setProdutosServicos(prev => [...prev, valor]);
    }
    setNovoItem('');
  };

  const handleRemoveProdutoServico = (indexToRemove: number) => {
    setProdutosServicos(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error('Informe o nome do favorecido / empresa.');
      return;
    }

    // Validação telefone se preenchido
    if (telefone.trim()) {
      const phoneCheck = validatePhone(telefone, false);
      if (!phoneCheck.valid) {
        toast.error(phoneCheck.error || 'Telefone inválido.');
        return;
      }
    }

    // Validação CPF/CNPJ se preenchido
    if (documento.trim()) {
      const docCheck = validateCpfCnpj(documento, false);
      if (!docCheck.valid) {
        toast.error(docCheck.error || 'Documento CPF/CNPJ inválido.');
        return;
      }
    }

    const catObj = data.planoContas?.find(p => p.codigo === categoriaPadraoId);

    onSave({
      id: initialData?.id,
      nome: nome.trim(),
      telefone: telefone.trim() ? normalizePhone(telefone) : undefined,
      categoria: categoria.trim() || undefined,
      documento: documento.trim() ? normalizeCpfCnpj(documento) : undefined,
      observacoes: observacoes.trim() || undefined,
      produtosServicos: produtosServicos.length > 0 ? produtosServicos : undefined,
      categoriaPadraoId: categoriaPadraoId || undefined,
      categoriaPadraoNome: catObj?.nome || undefined,
      formaPagamentoPadrao: formaPagamentoPadrao || undefined,
      historicoPagamentos: historicoPagamentos.length > 0 ? historicoPagamentos : undefined,
    });

    toast.success(`Favorecido "${nome.trim()}" salvo com sucesso!`);
    onClose();
  };

  // Sugestões inteligentes de produtos/serviços baseadas no nome
  const getSugestoes = () => {
    const n = nome.toLowerCase();
    if (n.includes('saae') || n.includes('agua') || n.includes('água')) return ['Água', 'Conta de Água', 'Taxa de Esgoto', 'Religamento'];
    if (n.includes('light') || n.includes('energia') || n.includes('enel')) return ['Energia Elétrica', 'Conta de Luz', 'Luz'];
    if (n.includes('zamix') || n.includes('internet')) return ['Internet Fibra', 'Telefonia', 'Link Dedicado'];
    if (n.includes('bom sabor') || n.includes('padaria')) return ['Café da Manhã', 'Lanches', 'Pão de Queijo'];
    if (n.includes('auto') || n.includes('pecas') || n.includes('peças')) return ['Peças de Motor', 'Pastilhas de Freio', 'Filtros', 'Óleo'];
    return ['Serviços Prestados', 'Taxa Mensal', 'Mercadorias'];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-card border border-border rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 bg-muted/40 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {initialData ? `Editar Favorecido: ${initialData.nome}` : 'Novo Favorecido / Fornecedor'}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Cadastro com vínculo automático de produtos e serviços para o Financeiro
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-1 border-b border-border flex gap-2 shrink-0 bg-secondary/30">
          <button
            type="button"
            onClick={() => setTab('dados')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              tab === 'dados'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Dados & Produtos Fornecidos</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('historico')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              tab === 'historico'
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Histórico de Pagamentos ({historicoPagamentos.length})</span>
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1 scrollbar-thin">
          {tab === 'dados' ? (
            <form id="favorecido-form" onSubmit={handleSubmit} className="space-y-4">
              
              {/* Nome */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                  Nome do Favorecido / Razão Social *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={nome}
                    onChange={e => setNome(e.target.value)}
                    placeholder="Ex: SAAE, Light, Zamix, Padaria Bom Sabor..."
                    className="w-full pl-10 pr-4 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-bold text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              {/* PRODUTOS E SERVIÇOS QUE ESTE FAVORECIDO FORNECE */}
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-black uppercase text-primary flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Produtos & Serviços Fornecidos (Auto-Preenchimento)</span>
                  </label>
                  <span className="text-[10px] text-muted-foreground font-medium">
                    Puxa automaticamente no lançamento
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={novoItem}
                    onChange={e => setNovoItem(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddProdutoServico();
                      }
                    }}
                    placeholder="Ex: Água, Taxa de Esgoto, Energia Elétrica, Internet..."
                    className="flex-1 px-3 py-1.5 bg-background border border-border rounded-xl text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddProdutoServico()}
                    className="px-3 py-1.5 bg-primary text-white rounded-xl font-bold text-xs flex items-center gap-1 hover:bg-primary/90 transition-all shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar
                  </button>
                </div>

                {/* Tags Cadastradas */}
                <div className="flex flex-wrap gap-1.5 min-h-[32px] items-center pt-1">
                  {produtosServicos.map((prod, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-xs font-bold border border-primary/30 animate-in fade-in"
                    >
                      <span>{prod}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveProdutoServico(idx)}
                        className="hover:text-destructive p-0.5 rounded transition-colors"
                        title="Remover produto/serviço"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {produtosServicos.length === 0 && (
                    <p className="text-[11px] text-muted-foreground italic">
                      Nenhum produto/serviço cadastrado ainda. Digite acima ou clique nas sugestões abaixo.
                    </p>
                  )}
                </div>

                {/* Sugestões Rápidas */}
                <div className="pt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                  <span className="font-bold">Sugestões:</span>
                  {getSugestoes().map(sug => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => handleAddProdutoServico(sug)}
                      className="px-2 py-0.5 rounded-md bg-secondary hover:bg-primary/10 hover:text-primary transition-colors border border-border"
                    >
                      + {sug}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid: Plano de Contas e Forma de Pagamento Padrão */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                    Categoria Padrão (Plano de Contas)
                  </label>
                  <select
                    value={categoriaPadraoId}
                    onChange={e => setCategoriaPadraoId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">(Automático / Detectar do texto)</option>
                    {(data.planoContas || []).map(p => (
                      <option key={p.codigo} value={p.codigo}>
                        {p.codigo} - {p.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                    Forma de Pagamento Padrão
                  </label>
                  <select
                    value={formaPagamentoPadrao}
                    onChange={e => setFormaPagamentoPadrao(e.target.value)}
                    className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="Boleto">Boleto</option>
                    <option value="Pix">Pix</option>
                    <option value="À vista (Dinheiro)">À vista (Dinheiro)</option>
                    <option value="Cartão de Crédito">Cartão de Crédito</option>
                    <option value="Cartão de Débito">Cartão de Débito</option>
                    <option value="Transferência Bancária">Transferência Bancária</option>
                  </select>
                </div>
              </div>

              {/* Telefone / WhatsApp e Categoria */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5 flex items-center justify-between">
                    <span>Telefone / WhatsApp</span>
                    <span className="text-[9px] font-mono">+55 (XX) XXXXX-XXXX</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={telefone}
                      onChange={e => setTelefone(maskPhone(e.target.value))}
                      placeholder="+55 (24) 99999-9999"
                      className="w-full pl-10 pr-4 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-bold focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                    Segmento / Ramo
                  </label>
                  <input
                    type="text"
                    value={categoria}
                    onChange={e => setCategoria(e.target.value)}
                    placeholder="Ex: Água, Energia, Internet..."
                    className="w-full px-3 py-2.5 bg-secondary border border-border rounded-xl text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              {/* CNPJ / CPF e Observações */}
              <div>
                <label className="text-[10px] font-black uppercase text-muted-foreground block mb-1.5">
                  CNPJ ou CPF (Opcional)
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={documento}
                    onChange={e => setDocumento(maskCpfCnpj(e.target.value))}
                    placeholder="00.000.000/0001-00"
                    className="w-full pl-10 pr-4 py-2 bg-secondary border border-border rounded-xl text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 font-mono"
                  />
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-secondary/50 p-3 rounded-xl border border-border">
                <div>
                  <p className="text-xs font-bold text-foreground">Pagamentos Recebidos</p>
                  <p className="text-[10px] text-muted-foreground">
                    Registrados automaticamente a cada lançamento de conta neste favorecido
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-[10px] uppercase font-black text-muted-foreground">Total Pago</p>
                  <p className="text-sm font-bold text-primary">
                    R$ {historicoPagamentos.reduce((acc, curr) => acc + curr.valor, 0).toFixed(2)}
                  </p>
                </div>
              </div>

              {historicoPagamentos.length > 0 ? (
                <div className="border border-border rounded-2xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-secondary/80 text-muted-foreground text-left">
                        <th className="p-2.5 font-black uppercase text-[9px]">Data</th>
                        <th className="p-2.5 font-black uppercase text-[9px]">Descrição</th>
                        <th className="p-2.5 font-black uppercase text-[9px]">Forma</th>
                        <th className="p-2.5 font-black uppercase text-[9px] text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {historicoPagamentos.map(item => (
                        <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                          <td className="p-2.5 font-mono text-muted-foreground whitespace-nowrap">{item.data}</td>
                          <td className="p-2.5 font-medium text-foreground">{item.descricao}</td>
                          <td className="p-2.5 text-muted-foreground whitespace-nowrap">{item.formaPagamento || '-'}</td>
                          <td className="p-2.5 text-right font-mono font-bold text-foreground">R$ {item.valor.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-muted-foreground">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-xs font-bold">Nenhum pagamento registrado ainda</p>
                  <p className="text-[10px] mt-0.5">Ao lançar contas para este favorecido, o histórico será preenchido aqui automaticamente.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-muted/30 border-t border-border flex justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-secondary text-foreground rounded-xl font-bold text-xs hover:bg-secondary/80 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="favorecido-form"
            onClick={tab === 'historico' ? handleSubmit : undefined}
            className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-xs flex items-center gap-1.5 hover:bg-primary/90 transition-all shadow-md"
          >
            <Save className="w-4 h-4" /> Salvar Favorecido
          </button>
        </div>

      </div>
    </div>
  );
}

// Re-export for compatibility
export { FavorecidoModal as DestinatarioModal };
