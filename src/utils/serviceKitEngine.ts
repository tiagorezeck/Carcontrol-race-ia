import type { MecanicaflowData, Servico, Produto, ServicoPecaPadrao, Carro } from '@/types/mecanicaflow';
import { findHistoricalPrice } from './pricingEngine';

export interface KitPecaItem {
  id: string;
  nome: string;
  produtoId?: string;
  quantidade: number;
  precoUnitarioEstimado: number;
  precoCustoEstimado?: number;
  selecionado: boolean;
  isCustom?: boolean;
  isParDividido?: boolean;
  precoOriginalPar?: number;
}

/**
 * Kits inteligentes padrão da indústria automotiva caso o serviço ainda não tenha peças cadastradas
 */
const DEFAULT_SERVICE_KITS: Record<string, Array<{ nome: string; quantidade: number }>> = {
  'correia': [
    { nome: 'Correia Dentada', quantidade: 1 },
    { nome: 'Tensor / Esticador da Correia', quantidade: 1 }
  ],
  'oleo': [
    { nome: 'Óleo de Motor Sintético (Litros)', quantidade: 4 },
    { nome: 'Filtro de Óleo do Motor', quantidade: 1 },
    { nome: 'Anel do Bujão do Cárter', quantidade: 1 }
  ],
  'revisao': [
    { nome: 'Óleo de Motor Sintético (Litros)', quantidade: 4 },
    { nome: 'Filtro de Óleo', quantidade: 1 },
    { nome: 'Filtro de Ar do Motor', quantidade: 1 },
    { nome: 'Filtro de Combustível', quantidade: 1 },
    { nome: 'Filtro de Ar Condicionado (Cabine)', quantidade: 1 }
  ],
  'freio': [
    { nome: 'Jogo de Pastilhas de Freio Dianteiras', quantidade: 1 },
    { nome: 'Par de Discos de Freio Dianteiros', quantidade: 1 },
    { nome: 'Fluido de Freio DOT 4 (500ml)', quantidade: 1 }
  ],
  'pastilha': [
    { nome: 'Jogo de Pastilhas de Freio Dianteiras', quantidade: 1 }
  ],
  'suspensao': [
    { nome: 'Par de Amortecedores Dianteiros', quantidade: 1 },
    { nome: 'Kit Batente e Coifa do Amortecedor', quantidade: 2 },
    { nome: 'Coxim do Amortecedor com Rolamento', quantidade: 2 }
  ],
  'amortecedor': [
    { nome: 'Par de Amortecedores', quantidade: 1 },
    { nome: 'Kit Batente e Coifa', quantidade: 2 }
  ],
  'embreagem': [
    { nome: 'Kit de Embreagem (Platô + Disco + Rolamento)', quantidade: 1 }
  ],
  'arrefecimento': [
    { nome: 'Aditivo Concentrado para Radiador (Litros)', quantidade: 2 },
    { nome: 'Água Desmineralizada (Litros)', quantidade: 3 },
    { nome: 'Válvula Termostática', quantidade: 1 }
  ],
  'vela': [
    { nome: 'Jogo de Velas de Ignição', quantidade: 1 },
    { nome: 'Jogo de Cabos de Vela', quantidade: 1 }
  ]
};

/**
 * Obtém as peças associadas a um serviço, usando:
 * 1. O cadastro formal do serviço (`pecasPadrao`)
 * 2. Kits inteligentes padrão da indústria
 * 3. Preços estimados calculados automaticamente pelo histórico do veículo
 */
export function getKitPecasParaServico(
  servicoNome: string,
  servicoCadastrado: Servico | undefined,
  data: MecanicaflowData,
  carro?: Carro | null
): KitPecaItem[] {
  const result: KitPecaItem[] = [];
  const lowerNome = servicoNome.toLowerCase();

  // 1. Verificar se o serviço cadastrado já possui peças vinculadas
  if (servicoCadastrado && servicoCadastrado.pecasPadrao && servicoCadastrado.pecasPadrao.length > 0) {
    servicoCadastrado.pecasPadrao.forEach((item: ServicoPecaPadrao) => {
      const prod = (data.produtos || []).find((p: Produto) => p.id === item.produtoId);
      const nomePeca = prod?.nome || 'Peça Vinculada';
      const hist = findHistoricalPrice(data, {
        itemName: nomePeca,
        tipo: 'peca',
        carro
      });

      const precoVenda = hist.hasHistoricalData ? hist.lastSalePrice : (prod?.precoVenda || 100);
      const precoCusto = hist.hasHistoricalData ? hist.lastCostPrice : (prod?.precoCusto || 65);

      result.push({
        id: item.produtoId || crypto.randomUUID(),
        nome: nomePeca,
        produtoId: item.produtoId,
        quantidade: item.quantidade || 1,
        precoUnitarioEstimado: precoVenda,
        precoCustoEstimado: precoCusto,
        selecionado: true
      });
    });

    return result;
  }

  // 2. Se não tem no cadastro, procurar nos Kits Padrão Inteligentes
  for (const [key, items] of Object.entries(DEFAULT_SERVICE_KITS)) {
    if (lowerNome.includes(key)) {
      items.forEach(item => {
        // Tenta achar produto cadastrado similar
        const prodSimilar = (data.produtos || []).find(p => 
          p.nome.toLowerCase().includes(item.nome.toLowerCase()) || 
          item.nome.toLowerCase().includes(p.nome.toLowerCase())
        );

        const hist = findHistoricalPrice(data, {
          itemName: item.nome,
          tipo: 'peca',
          carro
        });

        const precoVenda = hist.hasHistoricalData 
          ? hist.lastSalePrice 
          : (prodSimilar?.precoVenda || (key === 'oleo' ? 55 : key === 'freio' ? 140 : 180));
        
        const precoCusto = hist.hasHistoricalData 
          ? hist.lastCostPrice 
          : (prodSimilar?.precoCusto || (precoVenda * 0.65));

        result.push({
          id: prodSimilar?.id || crypto.randomUUID(),
          nome: item.nome,
          produtoId: prodSimilar?.id,
          quantidade: item.quantidade,
          precoUnitarioEstimado: precoVenda,
          precoCustoEstimado: precoCusto,
          selecionado: true
        });
      });
      break;
    }
  }

  return result;
}

/**
 * Salva a lista de peças como kit padrão de um serviço no banco de dados
 */
export function vincularPecasAoServico(
  servicoIdOuNome: string,
  pecas: Array<{ nome: string; quantidade: number; precoVenda?: number; precoCusto?: number }>,
  data: MecanicaflowData,
  setData: (updater: (prev: MecanicaflowData) => MecanicaflowData) => void
) {
  setData(prev => {
    const servicos = [...(prev.servicos || [])];
    const produtos = [...(prev.produtos || [])];

    // Localizar ou criar o serviço
    let targetServico = servicos.find(s => s.id === servicoIdOuNome || s.nome.toLowerCase() === servicoIdOuNome.toLowerCase());
    
    if (!targetServico) {
      targetServico = {
        id: crypto.randomUUID(),
        nome: servicoIdOuNome,
        categoria: 'Mão de Obra',
        precoBase: 120,
        tempoEstimado: 60,
        ativo: true,
        pecasPadrao: []
      };
      servicos.push(targetServico);
    }

    const novasPecasPadrao: ServicoPecaPadrao[] = [...(targetServico.pecasPadrao || [])];

    pecas.forEach(p => {
      // Localiza ou cria o produto
      let prod = produtos.find(prodItem => prodItem.nome.toLowerCase() === p.nome.toLowerCase());
      if (!prod) {
        prod = {
          id: crypto.randomUUID(),
          nome: p.nome,
          categoria: 'Peças & Insumos',
          precoCusto: p.precoCusto || (p.precoVenda ? p.precoVenda * 0.65 : 65),
          precoVenda: p.precoVenda || 100,
          estoque: 0,
          estoqueMinimo: 1,
          unidade: 'UN',
          ativo: true
        };
        produtos.push(prod);
      }

      // Adiciona ao serviço se não estiver presente
      if (!novasPecasPadrao.some(np => np.produtoId === prod!.id)) {
        novasPecasPadrao.push({
          produtoId: prod.id,
          quantidade: p.quantidade || 1
        });
      }
    });

    targetServico.pecasPadrao = novasPecasPadrao;

    return {
      ...prev,
      servicos,
      produtos
    };
  });
}
