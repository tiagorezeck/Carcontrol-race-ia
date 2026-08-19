"use client";

import { useState, useMemo } from 'react';
import { useApp } from '@/contexts/AppContext';
import { 
  ArrowRight, Search, FileText, Wrench, Package, 
  User, Car, Phone, ChevronDown, ChevronUp, Clock,
  CheckCircle2, DollarSign, Filter, Sparkles, AlertCircle
} from 'lucide-react';
import type { OrdemServico, Cliente, Carro, Usuario } from '@/types/mecanicaflow';

interface OSOpenToBillListProps {
  ordensServico?: OrdemServico[];
  clientes?: Cliente[];
  onCarregarOS: (os: OrdemServico) => void;
}

export function OSOpenToBillList({ ordensServico: propOS, clientes: propClientes, onCarregarOS }: OSOpenToBillListProps) {
  const { data } = useApp();
  
  const ordens = propOS || data.ordensServico || [];
  const clientes = propClientes || data.clientes || [];
  const carros = data.carros || [];
  const usuarios = data.usuarios || [];
  const vendas = data.vendas || [];

  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<'todas' | 'prontas' | 'andamento' | 'faturadas'>('prontas');
  const [expandedOSId, setExpandedOSId] = useState<string | null>(null);

  // Mapeia OSs com dados complementares e status de faturamento
  const osProcessadas = useMemo(() => {
    const faturadasIds = new Set(
      vendas
        .filter(v => v.ordemServicoId && v.status !== 'cancelada')
        .map(v => v.ordemServicoId as string)
    );

    return ordens.map(os => {
      const cliente = clientes.find(c => c.id === os.clienteId);
      const carro = carros.find(c => c.id === os.carroId);
      const mecanico = usuarios.find(u => u.id === os.mecanicoId);

      const servicos = (os.itens || []).filter(i => i.tipo === 'servico');
      const pecas = (os.itens || []).filter(i => i.tipo === 'peca');

      const totalServicos = servicos.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0);
      const totalPecas = pecas.reduce((s, i) => s + (i.quantidade * i.valorUnitario), 0);
      const totalGeral = totalServicos + totalPecas;

      const isFaturada = faturadasIds.has(os.id);
      const isPronta = os.statusId === 'st6' || os.statusId === 'st5' || os.statusId === 'wf_finalizado' || os.statusId === 'concluido' || os.statusId === 'faturar';

      let statusCategoria: 'pronta' | 'andamento' | 'faturada' = 'andamento';
      if (isFaturada) {
        statusCategoria = 'faturada';
      } else if (isPronta) {
        statusCategoria = 'pronta';
      }

      const dataStr = (os.dataFinalizacao || os.dataAbertura || os.dataCriacao || '').split('T')[0] || '';

      return {
        ...os,
        cliente,
        carro,
        mecanico,
        servicos,
        pecas,
        totalServicos,
        totalPecas,
        totalGeral,
        isFaturada,
        isPronta,
        statusCategoria,
        dataStr
      };
    });
  }, [ordens, clientes, carros, usuarios, vendas]);

  // Filtra as OSs conforme a busca e a aba selecionada
  const osFiltradas = useMemo(() => {
    return osProcessadas.filter(os => {
      // Filtro de aba
      if (filtroTipo === 'prontas' && (os.isFaturada || !os.isPronta)) return false;
      if (filtroTipo === 'andamento' && (os.isFaturada || os.isPronta)) return false;
      if (filtroTipo === 'faturadas' && !os.isFaturada) return false;

      // Filtro de busca textual
      if (busca.trim()) {
        const termo = busca.toLowerCase();
        const numStr = String(os.numero);
        const cliNome = (os.cliente?.nome || '').toLowerCase();
        const cliTel = (os.cliente?.telefone || '').toLowerCase();
        const placa = (os.carro?.placa || '').toLowerCase();
        const modelo = (os.carro?.modelo || '').toLowerCase();
        const marca = (os.carro?.marca || '').toLowerCase();
        const mecNome = (os.mecanico?.nome || '').toLowerCase();

        const match = 
          numStr.includes(termo) ||
          cliNome.includes(termo) ||
          cliTel.includes(termo) ||
          placa.includes(termo) ||
          modelo.includes(termo) ||
          marca.includes(termo) ||
          mecNome.includes(termo);

        if (!match) return false;
      }

      return true;
    }).sort((a, b) => {
      // Ordena decrescente pelo número da OS
      return b.numero - a.numero;
    });
  }, [osProcessadas, filtroTipo, busca]);

  // KPIs
  const kpis = useMemo(() => {
    const prontas = osProcessadas.filter(os => !os.isFaturada && os.isPronta);
    const totalValorProntas = prontas.reduce((acc, os) => acc + os.totalGeral, 0);
    const totalPecas = prontas.reduce((acc, os) => acc + os.totalPecas, 0);
    const totalServicos = prontas.reduce((acc, os) => acc + os.totalServicos, 0);

    return {
      qtdProntas: prontas.length,
      totalValor: totalValorProntas,
      totalPecas,
      totalServicos
    };
  }, [osProcessadas]);

  return (
    <div className="flex flex-col h-full space-y-3 animate-in fade-in slide-in-from-bottom-2 overflow-hidden pb-2">
      
      {/* KPI STRIP SUPERIOR */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
        <div className="bg-card border border-border p-3 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">Aguardando Faturamento</span>
            <p className="text-lg font-black text-foreground mt-0.5">{kpis.qtdProntas} <span className="text-xs font-semibold text-muted-foreground">OSs</span></p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border p-3 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">Total a Receber</span>
            <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">R$ {kpis.totalValor.toFixed(2)}</p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border p-3 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">Mão de Obra (Serviços)</span>
            <p className="text-lg font-black font-mono text-primary mt-0.5">R$ {kpis.totalServicos.toFixed(2)}</p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold">
            <Wrench className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border p-3 rounded-xl shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">Peças & Insumos</span>
            <p className="text-lg font-black font-mono text-blue-600 dark:text-blue-400 mt-0.5">R$ {kpis.totalPecas.toFixed(2)}</p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center font-bold">
            <Package className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* BARRA DE PESQUISA E FILTROS */}
      <div className="bg-card border border-border p-2.5 rounded-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
        
        {/* Abas Rápidas */}
        <div className="flex items-center bg-secondary/60 p-1 rounded-lg border border-border overflow-x-auto w-full sm:w-auto">
          {[
            { key: 'prontas', label: 'Prontas p/ Faturar', count: kpis.qtdProntas },
            { key: 'todas', label: 'Todas as OSs', count: osProcessadas.length },
            { key: 'andamento', label: 'Em Execução' },
            { key: 'faturadas', label: 'Já Faturadas' }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFiltroTipo(tab.key as 'todas' | 'prontas' | 'andamento' | 'faturadas')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
                filtroTipo === tab.key
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black ${
                  filtroTipo === tab.key ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Campo de Busca */}
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Buscar por OS #, cliente, placa, modelo..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-secondary border border-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground"
          />
        </div>
      </div>

      {/* TABELA ALINHADA E COMPACTA DE ORDENS DE SERVIÇO */}
      <div className="flex-1 bg-card border border-border rounded-xl overflow-y-auto shadow-sm scrollbar-thin">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-secondary/60 text-muted-foreground text-left sticky top-0 z-10 backdrop-blur-md border-b border-border">
              <th className="p-3 font-black uppercase tracking-widest text-[10px] w-24">OS #</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px]">Cliente & Contato</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px]">Veículo</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px]">Itens / Composição</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px] text-right">Valor Total</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px] text-center w-32">Status</th>
              <th className="p-3 font-black uppercase tracking-widest text-[10px] text-right w-36">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {osFiltradas.map(os => {
              const isExpanded = expandedOSId === os.id;

              return (
                <tr 
                  key={os.id}
                  className="group hover:bg-secondary/20 transition-colors"
                >
                  <td colSpan={7} className="p-0">
                    {/* LINHA PRINCIPAL DA OS */}
                    <div className="p-3 flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                      
                      {/* OS # & DATA */}
                      <div className="w-24 shrink-0">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-black text-[10px]">
                            OS
                          </div>
                          <div>
                            <span className="font-black text-xs text-foreground block font-mono">
                              #{String(os.numero).padStart(4, '0')}
                            </span>
                            {os.dataStr && (
                              <span className="text-[10px] text-muted-foreground font-mono">
                                {new Date(os.dataStr + 'T12:00:00').toLocaleDateString('pt-BR')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* CLIENTE */}
                      <div className="min-w-[160px] flex-1">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span className="font-bold text-foreground truncate block">
                            {os.cliente?.nome || 'Cliente Consumidor'}
                          </span>
                        </div>
                        {os.cliente?.telefone && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Phone className="w-2.5 h-2.5" /> {os.cliente.telefone}
                          </span>
                        )}
                      </div>

                      {/* VEÍCULO */}
                      <div className="min-w-[140px] flex-1">
                        {os.carro ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="bg-slate-900 text-white dark:bg-slate-800 border border-slate-700 px-1.5 py-0.2 rounded font-mono font-black text-[10px] uppercase tracking-wider shadow-sm">
                                {os.carro.placa}
                              </span>
                              <span className="text-xs font-semibold text-foreground truncate">
                                {os.carro.modelo}
                              </span>
                            </div>
                            <span className="text-[10px] text-muted-foreground block mt-0.5">
                              {os.carro.marca} {os.carro.ano ? `• ${os.carro.ano}` : ''}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground/60 italic text-[11px] flex items-center gap-1">
                            <Car className="w-3 h-3" /> Veículo balcão
                          </span>
                        )}
                      </div>

                      {/* COMPOSIÇÃO DOS ITENS */}
                      <div className="min-w-[150px] flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {os.servicos.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                              <Wrench className="w-2.5 h-2.5" /> {os.servicos.length} {os.servicos.length === 1 ? 'serviço' : 'serviços'}
                            </span>
                          )}
                          {os.pecas.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                              <Package className="w-2.5 h-2.5" /> {os.pecas.length} {os.pecas.length === 1 ? 'peça' : 'peças'}
                            </span>
                          )}
                          {os.itens.length === 0 && (
                            <span className="text-muted-foreground/60 text-[10px] italic">Sem itens lançados</span>
                          )}
                        </div>

                        {os.itens.length > 0 && (
                          <button
                            onClick={() => setExpandedOSId(isExpanded ? null : os.id)}
                            className="text-[10px] text-muted-foreground hover:text-primary flex items-center gap-1 mt-1 font-semibold transition-colors"
                          >
                            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            <span>{isExpanded ? 'Ocultar itens' : 'Ver detalhes'}</span>
                          </button>
                        )}
                      </div>

                      {/* VALOR TOTAL */}
                      <div className="w-28 text-right shrink-0">
                        <span className="text-[9px] text-muted-foreground font-bold uppercase block">Total OS</span>
                        <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400 block">
                          R$ {os.totalGeral.toFixed(2)}
                        </span>
                      </div>

                      {/* STATUS BADGE */}
                      <div className="w-32 text-center shrink-0">
                        {os.isFaturada ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Faturada
                          </span>
                        ) : os.isPronta ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                            <Clock className="w-2.5 h-2.5" /> Pronta p/ Cobrar
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border">
                            Em Execução
                          </span>
                        )}
                      </div>

                      {/* BOTÃO FATURAR */}
                      <div className="w-36 text-right shrink-0">
                        {os.isFaturada ? (
                          <span className="text-[10px] text-muted-foreground font-bold italic">
                            Concluída no Caixa
                          </span>
                        ) : (
                          <button
                            onClick={() => onCarregarOS(os)}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-gradient-to-r from-primary to-primary/90 text-primary-foreground rounded-lg font-black text-xs uppercase tracking-wider hover:opacity-95 transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98]"
                          >
                            <span>Faturar</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                    </div>

                    {/* EXPANSÃO DE DETALHES DOS ITENS */}
                    {isExpanded && (
                      <div className="bg-secondary/40 border-t border-border p-3.5 px-6 space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">
                            Detalhamento de Itens da OS #{String(os.numero).padStart(4, '0')}
                          </span>
                          {os.mecanico && (
                            <span className="text-[10px] text-muted-foreground font-semibold">
                              Mecânico / Consultor: <strong className="text-foreground">{os.mecanico.nome}</strong>
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {/* Serviços */}
                          <div className="bg-card border border-border rounded-lg p-2.5">
                            <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-border text-[10px] font-black uppercase text-primary">
                              <span className="flex items-center gap-1"><Wrench className="w-3 h-3" /> Serviços ({os.servicos.length})</span>
                              <span>R$ {os.totalServicos.toFixed(2)}</span>
                            </div>
                            {os.servicos.length === 0 ? (
                              <p className="text-[10px] text-muted-foreground italic">Nenhum serviço registrado.</p>
                            ) : (
                              <div className="space-y-1">
                                {os.servicos.map((s, idx) => (
                                  <div key={idx} className="flex items-center justify-between text-[11px]">
                                    <span className="text-foreground">{s.quantidade}x {s.descricao}</span>
                                    <span className="font-mono font-bold text-foreground">R$ {(s.quantidade * s.valorUnitario).toFixed(2)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Peças */}
                          <div className="bg-card border border-border rounded-lg p-2.5">
                            <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-border text-[10px] font-black uppercase text-blue-500">
                              <span className="flex items-center gap-1"><Package className="w-3 h-3" /> Peças & Insumos ({os.pecas.length})</span>
                              <span>R$ {os.totalPecas.toFixed(2)}</span>
                            </div>
                            {os.pecas.length === 0 ? (
                              <p className="text-[10px] text-muted-foreground italic">Nenhuma peça registrada.</p>
                            ) : (
                              <div className="space-y-1">
                                {os.pecas.map((p, idx) => (
                                  <div key={idx} className="flex items-center justify-between text-[11px]">
                                    <span className="text-foreground">{p.quantidade}x {p.descricao}</span>
                                    <span className="font-mono font-bold text-foreground">R$ {(p.quantidade * p.valorUnitario).toFixed(2)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {os.observacoes && (
                          <div className="text-[10px] text-muted-foreground bg-card p-2 rounded border border-border">
                            <strong className="text-foreground">Observações:</strong> {os.observacoes}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}

            {osFiltradas.length === 0 && (
              <tr>
                <td colSpan={7} className="p-12 text-center text-muted-foreground italic">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <FileText className="w-8 h-8 text-muted-foreground/40" />
                    <p className="font-bold text-xs">Nenhuma Ordem de Serviço encontrada para os filtros selecionados.</p>
                    <p className="text-[11px] text-muted-foreground/70">
                      {filtroTipo === 'prontas' ? 'Não há OSs com status concluído aguardando faturamento no momento.' : 'Tente buscar por outro termo ou alterar o filtro de status.'}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}
