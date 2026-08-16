import { Wrench, Package, AlertTriangle, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';
import type { RecomendacaoTecnica, ItemOS, OrdemServico } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface OSChecklistRecommendationsProps {
  recomendacoes: RecomendacaoTecnica[];
  os: OrdemServico;
  onUpdateOS: (id: string, updates: Partial<OrdemServico>) => void;
  onNavigateToCotacao: () => void;
}

export function OSChecklistRecommendations({
  recomendacoes,
  os,
  onUpdateOS,
  onNavigateToCotacao
}: OSChecklistRecommendationsProps) {
  if (!recomendacoes || recomendacoes.length === 0) {
    return null;
  }

  const fazerAgora = recomendacoes.filter(r => r.prioridade === 'fazer_agora');
  const programar = recomendacoes.filter(r => r.prioridade === 'programar');
  const acompanhar = recomendacoes.filter(r => r.prioridade === 'acompanhar');

  const handleImportAllToCotacao = () => {
    const novosItens: ItemOS[] = [];
    const descricoesDiag: string[] = [];

    recomendacoes.forEach(rec => {
      // Evita duplicados na OS se já houver item idêntico
      const jaExisteServico = os.itens.some(i => i.descricao.toLowerCase() === rec.servicoNome.toLowerCase());
      if (!jaExisteServico) {
        novosItens.push({
          id: crypto.randomUUID(),
          descricao: rec.servicoNome,
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: Math.round(rec.tempoEstimadoHoras * 120), // Valor estimado M.O. base R$120/h
          desmarcado: false
        });
      }

      if (rec.pecaNome) {
        const jaExistePeca = os.itens.some(i => i.descricao.toLowerCase() === rec.pecaNome?.toLowerCase());
        if (!jaExistePeca) {
          novosItens.push({
            id: crypto.randomUUID(),
            descricao: rec.pecaNome,
            tipo: 'peca',
            quantidade: 1,
            valorCusto: 80,
            margemLucro: 35,
            valorUnitario: 108,
            qualidade: 'primeira_linha',
            desmarcado: false,
            statusPeca: 'a_comprar'
          });
        }
      }

      descricoesDiag.push(`- [${rec.grupoNome.toUpperCase()}] ${rec.itemNome}: ${rec.servicoNome} (${rec.classificacao.toUpperCase()})`);
    });

    if (novosItens.length === 0) {
      toast.info('As recomendações do checklist já foram importadas para a cotação!');
      onNavigateToCotacao();
      return;
    }

    const novoDiagnosticoText = os.descricaoDiagnostico 
      ? `${os.descricaoDiagnostico}\n\nRecomendações do Checklist:\n${descricoesDiag.join('\n')}`
      : `Recomendações do Checklist:\n${descricoesDiag.join('\n')}`;

    onUpdateOS(os.id, {
      itens: [...os.itens, ...novosItens],
      descricaoDiagnostico: novoDiagnosticoText
    });

    toast.success(`✨ ${novosItens.length} itens do checklist (serviços e peças) foram importados para a cotação!`);
    onNavigateToCotacao();
  };

  return (
    <div className="bg-card border border-primary/20 rounded-2xl p-6 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
              Recomendações Técnicas Geradas pelo Checklist
            </h3>
            <p className="text-xs text-muted-foreground">
              {recomendacoes.length} item(ns) identificados exigem atenção ou manutenção preventiva/corretiva.
            </p>
          </div>
        </div>

        <button
          onClick={handleImportAllToCotacao}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 shrink-0"
        >
          <CheckCircle2 className="w-4 h-4" />
          Gerar / Importar para Cotação da OS
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Bloco 1: Fazer Agora */}
        <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-rose-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Fazer Agora ({fazerAgora.length})
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-700">Crítico</span>
          </div>
          {fazerAgora.length > 0 ? (
            <div className="space-y-2">
              {fazerAgora.map(rec => (
                <div key={rec.id} className="p-2.5 bg-card border border-rose-500/10 rounded-lg text-xs space-y-1">
                  <p className="font-bold text-foreground">{rec.itemNome} <span className="text-[10px] text-muted-foreground">({rec.grupoNome})</span></p>
                  <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1">
                    <Wrench className="w-3 h-3" /> {rec.servicoNome}
                  </p>
                  {rec.pecaNome && (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Package className="w-3 h-3" /> {rec.pecaNome}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-2">Nenhum item crítico urgente.</p>
          )}
        </div>

        {/* Bloco 2: Programar */}
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-amber-600 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" /> Programar ({programar.length})
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700">Preventiva</span>
          </div>
          {programar.length > 0 ? (
            <div className="space-y-2">
              {programar.map(rec => (
                <div key={rec.id} className="p-2.5 bg-card border border-amber-500/10 rounded-lg text-xs space-y-1">
                  <p className="font-bold text-foreground">{rec.itemNome} <span className="text-[10px] text-muted-foreground">({rec.grupoNome})</span></p>
                  <p className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                    <Wrench className="w-3 h-3" /> {rec.servicoNome}
                  </p>
                  {rec.pecaNome && (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Package className="w-3 h-3" /> {rec.pecaNome}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-2">Nenhum item para programar.</p>
          )}
        </div>

        {/* Bloco 3: Acompanhar */}
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-blue-600 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Acompanhar ({acompanhar.length})
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-700">Observação</span>
          </div>
          {acompanhar.length > 0 ? (
            <div className="space-y-2">
              {acompanhar.map(rec => (
                <div key={rec.id} className="p-2.5 bg-card border border-blue-500/10 rounded-lg text-xs space-y-1">
                  <p className="font-bold text-foreground">{rec.itemNome} <span className="text-[10px] text-muted-foreground">({rec.grupoNome})</span></p>
                  <p className="text-[11px] text-blue-600 font-medium flex items-center gap-1">
                    <Wrench className="w-3 h-3" /> {rec.servicoNome}
                  </p>
                  {rec.pecaNome && (
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Package className="w-3 h-3" /> {rec.pecaNome}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic py-2">Nenhum item sob acompanhamento.</p>
          )}
        </div>
      </div>
    </div>
  );
}
