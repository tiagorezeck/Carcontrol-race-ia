"use client";

import { useState } from 'react';
import { Search, Wrench, AlertCircle, CheckCircle2, Plus, X, Zap, ShieldAlert } from 'lucide-react';
import type { PrioridadeOS, TipoOS } from '@/types/mecanicaflow';

interface DiagnosisFormProps {
  problemaInformado: string;
  problemaConstatado: string;
  servicoExecutado: string;
  prioridade: PrioridadeOS;
  tipoOS: TipoOS;
  onChangeConstatado: (value: string) => void;
  onChangeExecutado: (value: string) => void;
  onChangePrioridade: (value: PrioridadeOS) => void;
  onChangeTipoOS: (value: TipoOS) => void;
  readOnly?: boolean;
}

const PROBLEMAS_COMUNS = [
  'Problema na bateria',
  'Trocar velas',
  'Limpeza nos bicos',
  'Regular motor',
  'Trocar limpador',
  'Trocar alternador',
  'Trocar pastilhas de freio',
  'Trocar discos de freio',
  'Alinhamento e balanceamento',
  'Trocar correia dentada',
  'Trocar filtro de ar',
  'Trocar filtro de óleo',
  'Trocar óleo do motor',
  'Revisar suspensão',
  'Trocar amortecedores',
  'Verificar vazamento',
  'Trocar bomba d\'água',
  'Reparar ar condicionado',
];

const PRIORIDADES: { val: PrioridadeOS; label: string; color: string }[] = [
  { val: 'baixa', label: 'Baixa', color: 'bg-slate-400' },
  { val: 'normal', label: 'Normal', color: 'bg-blue-500' },
  { val: 'alta', label: 'Alta', color: 'bg-orange-500' },
  { val: 'urgente', label: 'Urgente', color: 'bg-status-danger' },
];

export function DiagnosisForm({
  problemaInformado,
  problemaConstatado,
  servicoExecutado,
  prioridade,
  tipoOS,
  onChangeConstatado,
  onChangeExecutado,
  onChangePrioridade,
  onChangeTipoOS,
  readOnly = false,
}: DiagnosisFormProps) {
  const [buscaProblema, setBuscaProblema] = useState('');
  const [showSugestoes, setShowSugestoes] = useState(false);

  const constatadoList = problemaConstatado.split('\n').filter(Boolean);
  const executadoList = servicoExecutado.split('\n').filter(Boolean);

  const sugestoesFiltradas = PROBLEMAS_COMUNS.filter(
    p => (!buscaProblema || p.toLowerCase().includes(buscaProblema.toLowerCase())) &&
      !constatadoList.includes(`- ${p}`)
  );

  const addConstatado = (item: string) => {
    const nova = [...constatadoList, `- ${item}`].join('\n');
    onChangeConstatado(nova);
    setBuscaProblema('');
    setShowSugestoes(false);
  };

  const removeConstatado = (index: number) => {
    const nova = constatadoList.filter((_, i) => i !== index).join('\n');
    onChangeConstatado(nova);
  };

  const addExecutado = (item: string) => {
    const nova = [...executadoList, `- ${item}`].join('\n');
    onChangeExecutado(nova);
  };

  const removeExecutado = (index: number) => {
    const nova = executadoList.filter((_, i) => i !== index).join('\n');
    onChangeExecutado(nova);
  };

  return (
    <div className="space-y-6">
      {/* Problema Informado pelo Cliente */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-status-warning/20 flex items-center justify-center">
            <AlertCircle className="w-4 h-4 text-status-warning" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Problema Informado</h3>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">O que o cliente relatou</p>
          </div>
        </div>
        <div className="p-3 bg-secondary rounded-lg">
          <p className="text-sm text-foreground whitespace-pre-line">
            {problemaInformado || 'Nenhum relato registrado no check-in.'}
          </p>
        </div>
      </div>

      {/* Problema Constatado pelo Mecânico */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <Search className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Problema Constatado</h3>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Diagnóstico Técnico</p>
          </div>
        </div>

        {!readOnly && (
          <div className="relative mb-3">
            <input
              type="text"
              placeholder="Buscar ou digitar problema encontrado..."
              value={buscaProblema}
              onChange={e => { setBuscaProblema(e.target.value); setShowSugestoes(true); }}
              onFocus={() => setShowSugestoes(true)}
              className="w-full px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            {buscaProblema && (
              <button
                onClick={() => { addConstatado(buscaProblema); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            {showSugestoes && sugestoesFiltradas.length > 0 && (
              <div className="absolute z-10 top-full mt-1 w-full bg-card border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto">
                {sugestoesFiltradas.slice(0, 8).map(s => (
                  <button
                    key={s}
                    onClick={() => addConstatado(s)}
                    className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-primary/10 transition-colors first:rounded-t-xl last:rounded-b-xl"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {constatadoList.length > 0 ? (
          <div className="space-y-1.5">
            {constatadoList.map((item, i) => (
              <div key={i} className="flex items-center gap-2 p-2.5 bg-secondary rounded-lg group border border-border/40">
                <span className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-black flex items-center justify-center flex-shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm font-bold text-foreground flex-1">{item.replace(/^- /, '')}</span>
                {!readOnly && (
                  <button onClick={() => removeConstatado(i)} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-3">Nenhum problema constatado ainda.</p>
        )}

        {!readOnly && (
          <textarea
            value={problemaConstatado}
            onChange={e => onChangeConstatado(e.target.value)}
            placeholder="Ou escreva livremente os problemas encontrados..."
            rows={3}
            className="w-full mt-3 px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
          />
        )}
      </div>

      {/* Serviço a Executar */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-status-success/20 flex items-center justify-center">
              <Wrench className="w-4 h-4 text-status-success" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Serviço a Executar</h3>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Roteiro de Trabalho</p>
            </div>
          </div>

          {/* Seletor de Prioridade no Topo Direito */}
          {!readOnly && (
            <div className="flex bg-secondary p-1 rounded-xl border border-border">
              {PRIORIDADES.map(p => (
                <button
                  key={p.val}
                  onClick={() => onChangePrioridade(p.val)}
                  title={`Prioridade ${p.label}`}
                  className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${
                    prioridade === p.val 
                      ? `${p.color} text-white shadow-lg` 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!readOnly && (
          <div className="flex gap-2 mb-4">
            {constatadoList.length > 0 && executadoList.length === 0 && (
              <button
                onClick={() => {
                  const servicos = constatadoList.map(c => c.replace(/^- /, '')).join('\n- ');
                  onChangeExecutado(`- ${servicos}`);
                }}
                className="touch-button flex items-center gap-2 px-4 py-2.5 bg-status-success/10 text-status-success border border-status-success/30 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-status-success/20"
              >
                <CheckCircle2 className="w-4 h-4" /> Copiar do diagnóstico
              </button>
            )}
          </div>
        )}

        {executadoList.length > 0 ? (
          <div className="space-y-1.5">
            {executadoList.map((item, i) => (
              <div key={i} className="flex items-center gap-2 p-2.5 bg-secondary rounded-lg group border border-border/40">
                <span className="w-6 h-6 rounded-full bg-status-success/20 text-status-success text-xs font-black flex items-center justify-center flex-shrink-0">
                  ✓
                </span>
                <span className="text-sm font-bold text-foreground flex-1">{item.replace(/^- /, '')}</span>
                {!readOnly && (
                  <button onClick={() => removeExecutado(i)} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-3">Nenhum serviço definido ainda.</p>
        )}

        {!readOnly && (
          <textarea
            value={servicoExecutado}
            onChange={e => onChangeExecutado(e.target.value)}
            placeholder="Ou escreva livremente os serviços necessários..."
            rows={3}
            className="w-full mt-3 px-4 py-3 bg-secondary text-foreground rounded-xl border border-border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
          />
        )}
      </div>

      {/* ÁREA RESERVADA PARA GARANTIA / RETRABALHO (Etapa 4 do Planejamento) */}
      {(tipoOS === 'garantia' || tipoOS === 'retrabalho') && (
        <div className="bg-status-danger/5 border-2 border-status-danger/20 rounded-2xl p-6 space-y-4 animate-in slide-in-from-top-4">
           <div className="flex items-center gap-3">
              <div className="p-2 bg-status-danger text-white rounded-xl shadow-lg">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-foreground uppercase">Análise de {tipoOS === 'garantia' ? 'Garantia' : 'Retrabalho'}</h3>
                <p className="text-[10px] text-muted-foreground font-bold uppercase">Registro de falha técnica ou peça defeituosa</p>
              </div>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                 <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Motivo da Falha</label>
                 <textarea 
                   placeholder="Descreva detalhadamente por que este serviço retornou ou gerou garantia..."
                   className="w-full px-4 py-3 bg-card border border-border rounded-xl text-sm focus:ring-2 ring-status-danger/20 outline-none resize-none"
                   rows={3}
                 />
              </div>
              <div className="space-y-4">
                 <div className="p-4 bg-card border border-border rounded-xl">
                    <p className="text-[10px] font-black text-muted-foreground uppercase mb-2">Origem da Falha</p>
                    <div className="flex gap-2">
                       <button className="flex-1 py-2 bg-secondary rounded-lg text-[9px] font-black uppercase hover:bg-status-danger hover:text-white transition-all">Peça (Fornecedor)</button>
                       <button className="flex-1 py-2 bg-secondary rounded-lg text-[9px] font-black uppercase hover:bg-status-danger hover:text-white transition-all">Mão de Obra</button>
                       <button className="flex-1 py-2 bg-secondary rounded-lg text-[9px] font-black uppercase hover:bg-status-danger hover:text-white transition-all">Outro</button>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}