import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { 
  Cotacao, 
  FornecedorCotacaoItem, 
  PrecoCotacao,
  CotacaoMetrics 
} from '@/types/quotation';
import type { ItemCotacao } from '@/types/mecanicaflow';

interface QuotationState {
  // Current quotation being worked on
  currentCotacao: Cotacao | null;
  
  // All quotations history
  cotacoes: Cotacao[];
  
  // Actions
  setCurrentCotacao: (cotacao: Cotacao | null) => void;
  createCotacao: (osId: string, itens: ItemCotacao[]) => Cotacao;
  addFornecedor: (fornecedor: Omit<FornecedorCotacaoItem, 'id' | 'precos'>) => void;
  updatePrecoFornecedor: (fornecedorId: string, itemId: string, preco: number, desconto?: number) => void;
  removeFornecedor: (fornecedorId: string) => void;
  
  // Comparison logic
  calcularMelhorPrecoPorItem: () => Record<string, { fornecedorId: string; valor: number }>;
  calcularMelhorFornecedorGeral: () => string | null;
  calcularEconomiaTotal: () => number;
  getMetrics: () => CotacaoMetrics;
  
  // Persistence
  saveCotacao: () => void;
  loadCotacoes: () => void;
  clearCurrent: () => void;
}

const generateId = () => crypto.randomUUID();

export const useQuotationStore = create<QuotationState>()(
  persist(
    (set, get) => ({
      currentCotacao: null,
      cotacoes: [],

      setCurrentCotacao: (cotacao) => set({ currentCotacao: cotacao }),

      createCotacao: (osId, itens) => {
        const novaCotacao: Cotacao = {
          id: generateId(),
          os_id: osId,
          status: 'aberta',
          data_criacao: new Date().toISOString(),
          itensCotacao: itens,
          cotacoesFornecedores: [],
        };
        set({ currentCotacao: novaCotacao });
        return novaCotacao;
      },

      addFornecedor: (fornecedorData) => {
        const { currentCotacao } = get();
        if (!currentCotacao) return;

        const novoFornecedor: FornecedorCotacaoItem = {
          id: generateId(),
          ...fornecedorData,
          precos: currentCotacao.itensCotacao.map(item => ({
            id: generateId(),
            item_id: item.id,
            preco_unitario: 0,
            desconto: 0,
            valor_total: 0,
          })),
        };

        set({
          currentCotacao: {
            ...currentCotacao,
            cotacoesFornecedores: [...currentCotacao.cotacoesFornecedores, novoFornecedor],
          },
        });
      },

      updatePrecoFornecedor: (fornecedorId, itemId, preco, desconto = 0) => {
        const { currentCotacao } = get();
        if (!currentCotacao) return;

        const item = currentCotacao.itensCotacao.find(i => i.id === itemId);
        if (!item) return;

        const quantidade = item.quantidade;
        const valorTotal = (preco - desconto) * quantidade;

        set({
          currentCotacao: {
            ...currentCotacao,
            cotacoesFornecedores: currentCotacao.cotacoesFornecedores.map(f => {
              if (f.fornecedorId !== fornecedorId && f.id !== fornecedorId) return f;
              
              const precosAtualizados = f.precos.map(p => {
                if (p.item_id !== itemId) return p;
                return {
                  ...p,
                  preco_unitario: preco,
                  desconto,
                  valor_total: valorTotal,
                };
              });

              const valorTotalForn = precosAtualizados.reduce((s, p) => s + p.valor_total, 0);

              return {
                ...f,
                precos: precosAtualizados,
                valorTotal: valorTotalForn,
                respondido_em: new Date().toISOString(),
              };
            }),
          },
        });
      },

      removeFornecedor: (fornecedorId) => {
        const { currentCotacao } = get();
        if (!currentCotacao) return;

        set({
          currentCotacao: {
            ...currentCotacao,
            cotacoesFornecedores: currentCotacao.cotacoesFornecedores.filter(
              f => f.fornecedorId !== fornecedorId && f.id !== fornecedorId
            ),
          },
        });
      },

      // Comparison logic
      calcularMelhorPrecoPorItem: () => {
        const { currentCotacao } = get();
        if (!currentCotacao) return {};

        const resultado: Record<string, { fornecedorId: string; valor: number }> = {};

        currentCotacao.itensCotacao.forEach(item => {
          let melhorPreco = Infinity;
          let melhorFornecedorId = '';

          currentCotacao.cotacoesFornecedores.forEach(f => {
            const precoItem = f.precos.find(p => p.item_id === item.id);
            if (precoItem && precoItem.valor_total > 0 && precoItem.valor_total < melhorPreco) {
              melhorPreco = precoItem.valor_total;
              melhorFornecedorId = f.fornecedorId;
            }
          });

          if (melhorFornecedorId) {
            resultado[item.id] = {
              fornecedorId: melhorFornecedorId,
              valor: melhorPreco,
            };
          }
        });

        return resultado;
      },

      calcularMelhorFornecedorGeral: () => {
        const { currentCotacao } = get();
        if (!currentCotacao || currentCotacao.cotacoesFornecedores.length === 0) return null;

        const fornecedoresComResposta = currentCotacao.cotacoesFornecedores.filter(
          f => f.precos.some(p => p.valor_total > 0)
        );

        if (fornecedoresComResposta.length === 0) return null;

        let melhor = fornecedoresComResposta[0];
        for (const f of fornecedoresComResposta) {
          if (f.valorTotal < melhor.valorTotal) {
            melhor = f;
          }
        }

        return melhor.fornecedorId;
      },

      calcularEconomiaTotal: () => {
        const { currentCotacao } = get();
        if (!currentCotacao) return 0;

        const melhorPorItem = get().calcularMelhorPrecoPorItem();
        const somaMelhores = Object.values(melhorPorItem).reduce((s, v) => s + v.valor, 0);

        const fornecedoresComResposta = currentCotacao.cotacoesFornecedores.filter(
          f => f.precos.some(p => p.valor_total > 0)
        );

        if (fornecedoresComResposta.length === 0) return 0;

        const menorTotal = Math.min(...fornecedoresComResposta.map(f => f.valorTotal));
        
        return menorTotal - somaMelhores;
      },

      getMetrics: (): CotacaoMetrics => {
        const { currentCotacao } = get();
        if (!currentCotacao) {
          return {
            melhorPrecoPorItem: {},
            melhorFornecedorGeral: '',
            economiaTotal: 0,
            participantes: 0,
            pecasSemResposta: 0,
            melhorPrazo: '',
          };
        }

        const melhorPrecoPorItem = get().calcularMelhorPrecoPorItem();
        const melhorFornecedorGeral = get().calcularMelhorFornecedorGeral() || '';
        const economiaTotal = get().calcularEconomiaTotal();
        const participantes = currentCotacao.cotacoesFornecedores.filter(f => f.precos.some(p => p.valor_total > 0)).length;
        
        const totalItens = currentCotacao.itensCotacao.length;
        const itensComResposta = Object.keys(melhorPrecoPorItem).length;
        const pecasSemResposta = totalItens - itensComResposta;

        const fornecedoresRespondidos = currentCotacao.cotacoesFornecedores.filter(f => f.precos.some(p => p.valor_total > 0));
        const melhorPrazo = fornecedoresRespondidos
          .sort((a, b) => (a.prazoEntrega || '').localeCompare(b.prazoEntrega || ''))[0]?.prazoEntrega || '';

        return {
          melhorPrecoPorItem,
          melhorFornecedorGeral,
          economiaTotal,
          participantes,
          pecasSemResposta,
          melhorPrazo,
        };
      },

      saveCotacao: () => {
        const { currentCotacao, cotacoes } = get();
        if (!currentCotacao) return;

        set({
          cotacoes: [...cotacoes.filter(c => c.id !== currentCotacao.id), currentCotacao],
        });
      },

      loadCotacoes: () => {},

      clearCurrent: () => set({ currentCotacao: null }),
    }),
    {
      name: 'quotation-storage',
      partialize: (state) => ({ cotacoes: state.cotacoes }),
    }
  )
);