import { useState, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { CadastroModal } from '@/components/cadastros/CadastroModal';
import { ClienteModal } from '@/components/cadastros/ClienteModal';
import { ProdutoModal } from '@/components/cadastros/ProdutoModal';
import { FornecedorModal } from '@/components/cadastros/FornecedorModal';
import { FavorecidoModal } from '@/components/cadastros/FavorecidoModal';
import { ServicoModal } from '@/components/cadastros/ServicoModal';
import { ClientHistory } from '@/components/ClientHistory';
import { CadastrosTabViews } from '@/components/cadastros/CadastrosTabViews';
import { Users, Car, Truck, Package, Wrench, Plus, Search, FileSpreadsheet, Copy, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ComponentType } from 'react';
import type { Cliente, Carro, Produto, Fornecedor, Servico, Favorecido } from '@/types/mecanicaflow';

type Tab = 'clientes' | 'carros' | 'fornecedores' | 'favorecidos' | 'destinatarios' | 'produtos' | 'servicos';

const TABS: { key: Tab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { key: 'clientes', label: 'Clientes', icon: Users },
  { key: 'carros', label: 'Carros', icon: Car },
  { key: 'fornecedores', label: 'Fornecedores', icon: Truck },
  { key: 'favorecidos', label: 'Favorecidos', icon: Building2 },
  { key: 'produtos', label: 'Produtos', icon: Package },
  { key: 'servicos', label: 'Serviços', icon: Wrench },
];

const CadastrosPage = () => {
  const { data, setData } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const clientIdParam = searchParams.get('clientId');
  
  const [tab, setTab] = useState<Tab>('clientes');
  const [busca, setBusca] = useState(searchParams.get('busca') || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Record<string, unknown> | null>(null);
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null);

  useEffect(() => {
    if (clientIdParam) {
      const found = data.clientes.find(c => c.id === clientIdParam);
      if (found) {
        setSelectedCliente(found);
      }
    }
  }, [clientIdParam, data.clientes]);

  const handleCopyServicosJSON = () => {
    if (!data.servicos || data.servicos.length === 0) {
      toast.error('Nenhum serviço cadastrado para copiar.');
      return;
    }
    const jsonStr = JSON.stringify(data.servicos, null, 2);
    navigator.clipboard.writeText(jsonStr);
    toast.success(`${data.servicos.length} serviços copiados em formato JSON! Cole aqui na nossa conversa.`);
  };

  const termo = busca.toLowerCase();

  const openNew = () => { setEditItem(null); setModalOpen(true); };
  const openEdit = (item: Record<string, unknown>) => { setEditItem(item); setModalOpen(true); };

  const getFields = () => {
    switch (tab) {
      case 'servicos': return [
        { key: 'nome', label: 'Nome do Serviço', required: true, placeholder: 'Troca de Óleo' },
        { key: 'categoria', label: 'Categoria', required: true, placeholder: 'Manutenção, Freios...' },
        { key: 'precoCusto', label: 'Preço de Custo (R$)', type: 'number' as const, placeholder: '40.00' },
        { key: 'precoBase', label: 'Preço Base (R$)', type: 'number' as const, required: true, placeholder: '80.00' },
        { key: 'tempoEstimado', label: 'Tempo Estimado (min)', type: 'number' as const, required: true, placeholder: '30' },
        { key: 'descricao', label: 'Descrição', type: 'textarea' as const, placeholder: 'Detalhes do serviço...' },
        { key: 'ativo', label: 'Status', type: 'checkbox' as const, defaultValue: true, placeholder: 'Serviço ativo' },
      ];
      default: return [];
    }
  };

  const handleSaveCliente = (clienteData: Omit<Cliente, 'id' | 'criadoEm'>, veiculosData: Array<Omit<Carro, 'id' | 'clienteId'> & { id?: string }>) => {
    const clienteId = editItem?.id || crypto.randomUUID();
    const novoCliente: Cliente = {
      id: clienteId as string,
      ...clienteData,
      criadoEm: (editItem?.criadoEm as string) || new Date().toISOString()
    };

    const novosCarros: Carro[] = veiculosData.map(v => ({
      id: v.id || crypto.randomUUID(),
      ...v,
      clienteId: clienteId as string
    }));

    setData(prev => ({
      ...prev,
      clientes: editItem 
        ? prev.clientes.map(c => c.id === clienteId ? novoCliente : c)
        : [...prev.clientes, novoCliente],
      carros: [
        ...prev.carros.filter(c => c.clienteId !== clienteId),
        ...novosCarros
      ]
    }));

    toast.success('Cliente e veículos salvos com sucesso!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleSaveProduto = (produtoData: Omit<Produto, 'id'>) => {
    const isEditing = !!editItem;
    const id = isEditing ? (editItem.id as string) : crypto.randomUUID();
    const record = { id, ...produtoData } as Produto;

    setData(prev => ({
      ...prev,
      produtos: isEditing 
        ? prev.produtos.map(p => p.id === id ? record : p)
        : [...prev.produtos, record]
    }));

    toast.success(isEditing ? 'Produto atualizado!' : 'Produto cadastrado!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleSaveFornecedor = (fornecedorData: Omit<Fornecedor, 'id'>) => {
    const isEditing = !!editItem;
    const id = isEditing ? (editItem.id as string) : crypto.randomUUID();
    const record = { id, ...fornecedorData } as Fornecedor;

    setData(prev => ({
      ...prev,
      fornecedores: isEditing 
        ? prev.fornecedores.map(f => f.id === id ? record : f)
        : [...prev.fornecedores, record]
    }));

    toast.success(isEditing ? 'Fornecedor atualizado!' : 'Fornecedor cadastrado!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleSaveFavorecido = (favorecidoData: Omit<Favorecido, 'id' | 'criadoEm'> & { id?: string }) => {
    const isEditing = !!editItem || !!favorecidoData.id;
    const id = (favorecidoData.id || editItem?.id || crypto.randomUUID()) as string;
    const record: Favorecido = {
      id,
      nome: favorecidoData.nome,
      telefone: favorecidoData.telefone,
      categoria: favorecidoData.categoria,
      documento: favorecidoData.documento,
      observacoes: favorecidoData.observacoes,
      criadoEm: (editItem?.criadoEm as string) || new Date().toISOString()
    };

    setData(prev => {
      const list = (prev.favorecidos && prev.favorecidos.length > 0) 
        ? prev.favorecidos 
        : (prev.destinatarios || []);
      const updatedList = isEditing
        ? list.map(d => d.id === id ? record : d)
        : [record, ...list];

      return {
        ...prev,
        favorecidos: updatedList,
        destinatarios: updatedList
      };
    });

    toast.success(isEditing ? 'Favorecido atualizado!' : 'Favorecido cadastrado!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleSaveServico = (servicoData: Partial<Servico>) => {
    const isEditing = !!editItem;
    const id = (servicoData.id || editItem?.id || crypto.randomUUID()) as string;
    const record: Servico = {
      id,
      nome: servicoData.nome || 'Serviço Sem Nome',
      categoria: servicoData.categoria || 'Manutenção',
      precoCusto: servicoData.precoCusto ?? 0,
      precoBase: servicoData.precoBase ?? 0,
      tempoEstimado: servicoData.tempoEstimado ?? 60,
      ativo: servicoData.ativo ?? true,
      descricao: servicoData.descricao || '',
      pecasPadrao: servicoData.pecasPadrao || []
    };

    setData(prev => ({
      ...prev,
      servicos: isEditing 
        ? prev.servicos.map(s => s.id === id ? record : s)
        : [...prev.servicos, record]
    }));

    toast.success(isEditing ? 'Serviço e kit de peças atualizados!' : 'Serviço e kit de peças cadastrados!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleSaveGeneric = (values: Record<string, unknown>) => {
    const isEditing = !!editItem;
    const id = isEditing ? editItem.id : crypto.randomUUID();
    const record = { id, ...values };

    setData(prev => {
      const key = tab as keyof typeof prev;
      const list = (prev[key] as Array<Record<string, unknown>>) || [];
      if (isEditing) {
        return { ...prev, [key]: list.map((item) => item.id === id ? { ...item, ...values } : item) };
      }
      return { ...prev, [key]: [...list, record] };
    });

    toast.success(isEditing ? 'Registro atualizado!' : 'Registro criado!');
    setModalOpen(false);
    setEditItem(null);
  };

  const handleDelete = (id: string) => {
    setData(prev => {
      const key = tab as keyof typeof prev;
      if (tab === 'clientes') {
        return {
          ...prev,
          clientes: prev.clientes.filter(c => c.id !== id),
          carros: prev.carros.filter(car => car.clienteId !== id)
        };
      }
      if (tab === 'favorecidos' || tab === 'destinatarios') {
        const updatedFav = (prev.favorecidos || []).filter(item => item.id !== id);
        const updatedDest = (prev.destinatarios || []).filter(item => item.id !== id);
        return {
          ...prev,
          favorecidos: updatedFav,
          destinatarios: updatedDest
        };
      }
      return { ...prev, [key]: ((prev[key] as Array<Record<string, unknown>>) || []).filter((item) => item.id !== id) };
    });
    toast.success('Registro removido.');
  };

  if (selectedCliente) {
    return (
      <ClientHistory
        cliente={selectedCliente}
        onClose={() => {
          setSelectedCliente(null);
          setSearchParams({});
        }}
        onOpenOS={(osId) => navigate(`/checkin?os=${osId}`)}
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 rounded-xl glow-orange">
            <Users className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground">Cadastros</h1>
            <p className="text-sm text-muted-foreground">Gerencie sua base de dados unificada</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'servicos' && (
            <button
              type="button"
              onClick={handleCopyServicosJSON}
              className="touch-button flex items-center gap-1.5 px-3.5 py-3 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400 rounded-xl font-bold transition-all text-xs border border-amber-500/30"
              title="Copiar os serviços em formato JSON para tornar o padrão definitivo no código"
            >
              <Copy className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">Copiar Serviços (JSON)</span>
            </button>
          )}

          <button 
            onClick={() => navigate('/configuracoes?tab=integracoes_dados')} 
            className="touch-button flex items-center gap-1.5 px-3.5 py-3 bg-secondary text-foreground hover:bg-primary/10 hover:text-primary rounded-xl font-bold transition-all text-xs border border-border"
            title="Importar ou exportar planilhas CSV/XLSX por módulo"
          >
            <FileSpreadsheet className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">Importar/Exportar CSV / XLSX</span>
          </button>

          {tab !== 'carros' && (
            <button onClick={openNew} className="touch-button flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90">
              <Plus className="w-5 h-5" /> Novo
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-6 overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setBusca(''); setSearchParams({}); }}
            className={`touch-button flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex-1 justify-center ${
              tab === t.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input type="text" placeholder="Buscar..." value={busca} onChange={e => setBusca(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
      </div>

      <CadastrosTabViews
        tab={tab}
        termo={termo}
        clientes={data.clientes}
        carros={data.carros}
        fornecedores={data.fornecedores}
        favorecidos={data.favorecidos || data.destinatarios || []}
        destinatarios={data.favorecidos || data.destinatarios || []}
        produtos={data.produtos}
        servicos={data.servicos}
        setSelectedCliente={setSelectedCliente}
        openEdit={openEdit}
        handleDelete={handleDelete}
      />

      {modalOpen && tab === 'clientes' && (
        <ClienteModal
          cliente={editItem as Cliente | null}
          carrosExistentes={data.carros.filter(c => c.clienteId === editItem?.id)}
          onSave={handleSaveCliente}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}

      {modalOpen && (tab === 'favorecidos' || tab === 'destinatarios') && (
        <FavorecidoModal
          isOpen={modalOpen}
          initialData={editItem as Favorecido | null}
          onSave={handleSaveFavorecido}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}

      {modalOpen && tab === 'produtos' && (
        <ProdutoModal
          produto={editItem as Produto | null}
          onSave={handleSaveProduto}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}

      {modalOpen && tab === 'fornecedores' && (
        <FornecedorModal
          fornecedor={editItem as Fornecedor | null}
          onSave={handleSaveFornecedor}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}

      {modalOpen && tab === 'servicos' && (
        <ServicoModal
          servico={editItem as Servico | null}
          onSave={handleSaveServico}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}

      {modalOpen && !['clientes', 'produtos', 'fornecedores', 'servicos', 'favorecidos', 'destinatarios'].includes(tab) && (
        <CadastroModal
          title={TABS.find(t => t.key === tab)?.label.replace(/s$/, '') || ''}
          fields={getFields()}
          initialValues={editItem}
          onSave={handleSaveGeneric}
          onClose={() => { setModalOpen(false); setEditItem(null); }}
        />
      )}
    </div>
  );
};

export default CadastrosPage;
