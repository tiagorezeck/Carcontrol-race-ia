import type { MecanicaflowData, Servico, Produto, ServicoPecaPadrao, Carro, OrdemServico } from '@/types/mecanicaflow';
import { findHistoricalPrice } from './pricingEngine';
import { 
  enrichProductWithCarlosIA, 
  getAutomotivePartImageUrl, 
  matchAutomotiveTemplate 
} from './automotiveCatalogIntelligence';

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
  origem?: 'cadastro' | 'historico_os' | 'carlos_ia';
  detalhesOrigem?: string;
  cadastradoNoEstoque?: boolean;
  categoriaSugerida?: string;
  unidadeSugerida?: string;
  imageUrl?: string;
  sku?: string;
  grupoSugerido?: string;
  oemSugerido?: string;
}

/**
 * Normaliza string para comparação fonética/textual desconsiderando acentuação e caixa
 */
function normalizeString(str: string = ''): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Base de conhecimento automotivo do Carlos IA para serviços mecânicos
 */
export const CARLOS_AUTOMOTIVE_KITS: Record<string, Array<{ 
  nome: string; 
  quantidade: number; 
  categoria?: string; 
  unidade?: string;
  precoSugerido?: number;
  custoSugerido?: number;
}>> = {
  'correia': [
    { nome: 'Correia Dentada', quantidade: 1, categoria: 'Motor & Sincronismo', unidade: 'UN', precoSugerido: 160, custoSugerido: 95 },
    { nome: 'Tensor da Correia Dentada', quantidade: 1, categoria: 'Motor & Sincronismo', unidade: 'UN', precoSugerido: 140, custoSugerido: 80 },
    { nome: 'Polia Guia da Correia', quantidade: 1, categoria: 'Motor & Sincronismo', unidade: 'UN', precoSugerido: 110, custoSugerido: 65 },
    { nome: 'Bomba d\'Água', quantidade: 1, categoria: 'Arrefecimento', unidade: 'UN', precoSugerido: 220, custoSugerido: 135 }
  ],
  'oleo': [
    { nome: 'Óleo de Motor Sintético 5W30/5W40 (Litros)', quantidade: 4, categoria: 'Lubrificantes & Filtros', unidade: 'LT', precoSugerido: 55, custoSugerido: 34 },
    { nome: 'Filtro de Óleo do Motor', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 45, custoSugerido: 25 },
    { nome: 'Anel de Vedação do Bujão do Cárter', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 10, custoSugerido: 4 }
  ],
  'revisao': [
    { nome: 'Óleo de Motor Sintético (Litros)', quantidade: 4, categoria: 'Lubrificantes & Filtros', unidade: 'LT', precoSugerido: 55, custoSugerido: 34 },
    { nome: 'Filtro de Óleo do Motor', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 45, custoSugerido: 25 },
    { nome: 'Filtro de Ar do Motor', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 55, custoSugerido: 30 },
    { nome: 'Filtro de Combustível', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 50, custoSugerido: 28 },
    { nome: 'Filtro de Cabine (Ar Condicionado)', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 65, custoSugerido: 38 }
  ],
  'pastilha': [
    { nome: 'Jogo de Pastilhas de Freio Dianteiras', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'JG', precoSugerido: 160, custoSugerido: 95 },
    { nome: 'Fluido de Freio DOT 4 (500ml)', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'UN', precoSugerido: 45, custoSugerido: 26 }
  ],
  'freio dianteiro': [
    { nome: 'Jogo de Pastilhas de Freio Dianteiras', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'JG', precoSugerido: 160, custoSugerido: 95 },
    { nome: 'Par de Discos de Freio Dianteiros', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'PAR', precoSugerido: 340, custoSugerido: 210 },
    { nome: 'Fluido de Freio DOT 4 (500ml)', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'UN', precoSugerido: 45, custoSugerido: 26 }
  ],
  'freio traseiro': [
    { nome: 'Jogo de Sapatas de Freio Traseiras', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'JG', precoSugerido: 180, custoSugerido: 105 },
    { nome: 'Par de Tambores de Freio Traseiros', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'PAR', precoSugerido: 280, custoSugerido: 170 },
    { nome: 'Cilindro de Roda Traseiro', quantidade: 2, categoria: 'Sistema de Freios', unidade: 'UN', precoSugerido: 75, custoSugerido: 42 }
  ],
  'freio': [
    { nome: 'Jogo de Pastilhas de Freio Dianteiras', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'JG', precoSugerido: 160, custoSugerido: 95 },
    { nome: 'Par de Discos de Freio Dianteiros', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'PAR', precoSugerido: 340, custoSugerido: 210 },
    { nome: 'Fluido de Freio DOT 4 (500ml)', quantidade: 1, categoria: 'Sistema de Freios', unidade: 'UN', precoSugerido: 45, custoSugerido: 26 }
  ],
  'amortecedor': [
    { nome: 'Par de Amortecedores Dianteiros', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'PAR', precoSugerido: 780, custoSugerido: 480 },
    { nome: 'Kit Batente e Coifa do Amortecedor', quantidade: 2, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 85, custoSugerido: 48 },
    { nome: 'Coxim do Amortecedor com Rolamento', quantidade: 2, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 130, custoSugerido: 78 }
  ],
  'suspensao': [
    { nome: 'Par de Amortecedores Dianteiros', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'PAR', precoSugerido: 780, custoSugerido: 480 },
    { nome: 'Kit Batente e Coifa do Amortecedor', quantidade: 2, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 85, custoSugerido: 48 },
    { nome: 'Coxim do Amortecedor com Rolamento', quantidade: 2, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 130, custoSugerido: 78 },
    { nome: 'Par de Bieletas da Barra Estabilizadora', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'PAR', precoSugerido: 140, custoSugerido: 80 }
  ],
  'embreagem': [
    { nome: 'Kit de Embreagem (Platô + Disco + Rolamento)', quantidade: 1, categoria: 'Câmbio & Transmissão', unidade: 'UN', precoSugerido: 680, custoSugerido: 420 },
    { nome: 'Atuador Hidráulico de Embreagem', quantidade: 1, categoria: 'Câmbio & Transmissão', unidade: 'UN', precoSugerido: 220, custoSugerido: 130 }
  ],
  'arrefecimento': [
    { nome: 'Aditivo Concentrado para Radiador (Litros)', quantidade: 2, categoria: 'Arrefecimento', unidade: 'LT', precoSugerido: 45, custoSugerido: 26 },
    { nome: 'Água Desmineralizada (Litros)', quantidade: 3, categoria: 'Arrefecimento', unidade: 'LT', precoSugerido: 15, custoSugerido: 7 },
    { nome: 'Válvula Termostática', quantidade: 1, categoria: 'Arrefecimento', unidade: 'UN', precoSugerido: 160, custoSugerido: 95 }
  ],
  'bomba': [
    { nome: 'Bomba d\'Água com Vedação', quantidade: 1, categoria: 'Arrefecimento', unidade: 'UN', precoSugerido: 240, custoSugerido: 145 },
    { nome: 'Aditivo Concentrado para Radiador', quantidade: 2, categoria: 'Arrefecimento', unidade: 'LT', precoSugerido: 45, custoSugerido: 26 },
    { nome: 'Água Desmineralizada', quantidade: 3, categoria: 'Arrefecimento', unidade: 'LT', precoSugerido: 15, custoSugerido: 7 }
  ],
  'vela': [
    { nome: 'Jogo de Velas de Ignição', quantidade: 1, categoria: 'Injeção & Ignição', unidade: 'JG', precoSugerido: 160, custoSugerido: 95 },
    { nome: 'Jogo de Cabos de Vela', quantidade: 1, categoria: 'Injeção & Ignição', unidade: 'JG', precoSugerido: 150, custoSugerido: 90 }
  ],
  'bico': [
    { nome: 'Kit de O-Rings e Vedação dos Bicos Injetores', quantidade: 1, categoria: 'Injeção & Ignição', unidade: 'JG', precoSugerido: 60, custoSugerido: 30 },
    { nome: 'Filtro de Combustível', quantidade: 1, categoria: 'Lubrificantes & Filtros', unidade: 'UN', precoSugerido: 50, custoSugerido: 28 },
    { nome: 'Descarbonizante / Spray Limpa TBI', quantidade: 1, categoria: 'Insumos de Oficina', unidade: 'UN', precoSugerido: 38, custoSugerido: 20 }
  ],
  'alinhamento': [
    { nome: 'Contrapesos de Chumbo para Balanceamento', quantidade: 4, categoria: 'Pneus & Geometria', unidade: 'UN', precoSugerido: 12, custoSugerido: 5 },
    { nome: 'Bicos de Válvula de Ar (Rodas)', quantidade: 4, categoria: 'Pneus & Geometria', unidade: 'UN', precoSugerido: 10, custoSugerido: 4 }
  ],
  'direcao': [
    { nome: 'Fluido de Direção Hidráulica ATF (Litro)', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'LT', precoSugerido: 55, custoSugerido: 32 },
    { nome: 'Par de Coifas da Caixa de Direção', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'PAR', precoSugerido: 90, custoSugerido: 50 },
    { nome: 'Par de Terminais de Direção', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'PAR', precoSugerido: 160, custoSugerido: 95 }
  ],
  'bateria': [
    { nome: 'Bateria Automotiva Selada 60Ah', quantidade: 1, categoria: 'Elétrica & Baterias', unidade: 'UN', precoSugerido: 480, custoSugerido: 320 },
    { nome: 'Terminal de Bateria com Proteção', quantidade: 2, categoria: 'Elétrica & Baterias', unidade: 'UN', precoSugerido: 25, custoSugerido: 12 }
  ],
  'palheta': [
    { nome: 'Par de Palhetas do Limpador de Para-brisa (Silicone)', quantidade: 1, categoria: 'Acessórios & Visibilidade', unidade: 'PAR', precoSugerido: 110, custoSugerido: 60 },
    { nome: 'Aditivo Limpa Para-brisa Concentrado', quantidade: 1, categoria: 'Insumos de Oficina', unidade: 'UN', precoSugerido: 18, custoSugerido: 8 }
  ],
  'rolamento': [
    { nome: 'Rolamento de Roda com Sensor ABS', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 220, custoSugerido: 130 },
    { nome: 'Porca da Manga de Eixo', quantidade: 1, categoria: 'Suspensão & Direção', unidade: 'UN', precoSugerido: 25, custoSugerido: 12 }
  ],
  'homocinetica': [
    { nome: 'Kit Junta Homocinética com Coifa e Graxa', quantidade: 1, categoria: 'Câmbio & Transmissão', unidade: 'UN', precoSugerido: 280, custoSugerido: 170 },
    { nome: 'Abraçadeiras de Inox da Coifa', quantidade: 2, categoria: 'Câmbio & Transmissão', unidade: 'UN', precoSugerido: 15, custoSugerido: 6 }
  ],
  'coxim': [
    { nome: 'Coxim Dianteiro do Motor', quantidade: 1, categoria: 'Motor & Sincronismo', unidade: 'UN', precoSugerido: 240, custoSugerido: 145 },
    { nome: 'Coxim Traseiro / Limitador de Torque', quantidade: 1, categoria: 'Motor & Sincronismo', unidade: 'UN', precoSugerido: 190, custoSugerido: 115 },
    { nome: 'Coxim do Câmbio', quantidade: 1, categoria: 'Câmbio & Transmissão', unidade: 'UN', precoSugerido: 210, custoSugerido: 125 }
  ]
};

/**
 * Procura se este serviço já foi executado no histórico de Ordens de Serviço da oficina
 * e resgata quais peças foram utilizadas naquela ocasião
 */
export function buscarPecasNoHistoricoOS(
  servicoNome: string,
  data: MecanicaflowData,
  carro?: Carro | null
): {
  pecas: Array<{
    nome: string;
    quantidade: number;
    precoVenda: number;
    precoCusto?: number;
  }>;
  osNumero?: number;
  veiculoDesc?: string;
} | null {
  if (!servicoNome || !servicoNome.trim()) return null;

  const normServico = normalizeString(servicoNome);
  const keywords = normServico.split(/\s+/).filter(w => w.length >= 3);
  if (keywords.length === 0) return null;

  const ordens = data.ordensServico || [];
  if (ordens.length === 0) return null;

  interface OSScore {
    os: OrdemServico;
    score: number;
    matchedServiceDesc: string;
    pecasItens: Array<{
      nome: string;
      quantidade: number;
      precoVenda: number;
      precoCusto?: number;
    }>;
  }

  const matches: OSScore[] = [];

  for (const os of ordens) {
    if (!os.itens || os.itens.length === 0) continue;

    const osCarro = (data.carros || []).find(c => c.id === os.carroId);
    const isSameCar = carro && osCarro && osCarro.id === carro.id;
    const isSameModel = carro && osCarro && normalizeString(osCarro.modelo || '').includes(normalizeString(carro.modelo || ''));

    // Localizar item de serviço que dê match com o serviço solicitado
    for (const item of os.itens) {
      if (item.desmarcado) continue;
      if (item.tipo !== 'mao_de_obra' && item.tipo !== 'servico_terceiro') continue;

      const normDesc = normalizeString(item.descricao || '');
      const isExact = normDesc === normServico;
      const matchedKws = keywords.filter(kw => normDesc.includes(kw)).length;
      const isMatch = isExact || (keywords.length >= 2 && matchedKws >= 2) || (keywords.length === 1 && matchedKws === 1);

      if (isMatch) {
        let score = isExact ? 100 : 50 + (matchedKws * 15);
        if (isSameCar) score += 200;
        else if (isSameModel) score += 80;

        // Pegar peças dessa OS
        const pecasItens: Array<{ nome: string; quantidade: number; precoVenda: number; precoCusto?: number }> = [];

        for (const pecaItem of os.itens) {
          if (pecaItem.tipo !== 'peca') continue;
          if (pecaItem.desmarcado) continue;

          // Se tiver vínculo direto com o serviço, dá preferência absoluta
          if (pecaItem.servicoVinculadoId && item.servicoVinculadoId && pecaItem.servicoVinculadoId === item.servicoVinculadoId) {
            score += 40;
          }

          pecasItens.push({
            nome: pecaItem.descricao,
            quantidade: pecaItem.quantidade || 1,
            precoVenda: pecaItem.valorUnitario || 100,
            precoCusto: pecaItem.valorCusto
          });
        }

        if (pecasItens.length > 0) {
          matches.push({
            os,
            score,
            matchedServiceDesc: item.descricao,
            pecasItens
          });
        }
      }
    }
  }

  if (matches.length === 0) return null;

  // Ordena por maior pontuação (mesmo veículo primeiro, match exato, OS mais recente)
  matches.sort((a, b) => b.score - a.score);
  const best = matches[0];

  const osCarro = (data.carros || []).find(c => c.id === best.os.carroId);
  const veiculoDesc = osCarro ? `${osCarro.marca || ''} ${osCarro.modelo || ''}`.trim() : undefined;

  return {
    pecas: best.pecasItens,
    osNumero: best.os.numero,
    veiculoDesc
  };
}

/**
 * Localiza produto no catálogo da oficina com match fonético/flexível
 */
export function localizarProdutoNoCatalogo(nomePeca: string, produtos: Produto[] = []): Produto | undefined {
  if (!nomePeca || !nomePeca.trim()) return undefined;
  const normPeca = normalizeString(nomePeca);

  // 1. Match exato
  const exact = produtos.find(p => normalizeString(p.nome) === normPeca);
  if (exact) return exact;

  // 2. Match por inclusão mútua
  const partial = produtos.find(p => {
    const normP = normalizeString(p.nome);
    return normP.includes(normPeca) || normPeca.includes(normP);
  });
  if (partial) return partial;

  // 3. Match por palavras-chave principais
  const keywords = normPeca.split(/\s+/).filter(w => w.length >= 3);
  if (keywords.length >= 2) {
    const matchKws = produtos.find(p => {
      const normP = normalizeString(p.nome);
      const matched = keywords.filter(kw => normP.includes(kw)).length;
      return matched >= Math.min(2, keywords.length);
    });
    if (matchKws) return matchKws;
  }

  return undefined;
}

/**
 * Obtém as peças associadas a um serviço, na seguinte ordem mandatória:
 * 1. Cadastro formal do serviço (`pecasPadrao`)
 * 2. Peças utilizadas historicamente naquele serviço nas Ordens de Serviço da oficina
 * 3. Recomendações inteligentes do Agente de IA Carlos (quando não houver cadastro nem histórico)
 * 
 * Para todas as opções, identifica se o item já existe ou não em `data.produtos`
 */
export function getKitPecasParaServico(
  servicoNome: string,
  servicoCadastrado: Servico | undefined,
  data: MecanicaflowData,
  carro?: Carro | null
): KitPecaItem[] {
  const result: KitPecaItem[] = [];
  if (!servicoNome || !servicoNome.trim()) return result;

  const lowerNome = normalizeString(servicoNome);

  // 1. Verificar se o serviço cadastrado já possui peças vinculadas formalmente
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
      const template = matchAutomotiveTemplate(nomePeca);

      result.push({
        id: item.produtoId || crypto.randomUUID(),
        nome: nomePeca,
        produtoId: prod?.id,
        quantidade: item.quantidade || 1,
        precoUnitarioEstimado: precoVenda,
        precoCustoEstimado: precoCusto,
        selecionado: true,
        origem: 'cadastro',
        detalhesOrigem: 'Cadastrado nas peças padrão do serviço',
        cadastradoNoEstoque: !!prod,
        categoriaSugerida: prod?.categoria || template?.categoria || 'Peças & Insumos',
        unidadeSugerida: prod?.unidade || template?.unidade || 'UN',
        imageUrl: prod?.imageUrl || getAutomotivePartImageUrl(nomePeca, prod?.categoria),
        sku: prod?.sku || prod?.codigo || template?.skuPrefix,
        grupoSugerido: prod?.grupo || template?.grupo,
        oemSugerido: prod?.oem || template?.oemPattern
      });
    });

    if (result.length > 0) {
      return result;
    }
  }

  // 2. Verificar se este serviço possui histórico de peças em Ordens de Serviço anteriores
  const historicoOS = buscarPecasNoHistoricoOS(servicoNome, data, carro);
  if (historicoOS && historicoOS.pecas.length > 0) {
    historicoOS.pecas.forEach(p => {
      const prod = localizarProdutoNoCatalogo(p.nome, data.produtos || []);
      const histPrice = findHistoricalPrice(data, {
        itemName: p.nome,
        tipo: 'peca',
        carro
      });

      const precoVenda = histPrice.hasHistoricalData 
        ? histPrice.lastSalePrice 
        : (prod?.precoVenda || p.precoVenda || 100);

      const precoCusto = histPrice.hasHistoricalData 
        ? histPrice.lastCostPrice 
        : (prod?.precoCusto || p.precoCusto || precoVenda * 0.65);

      const template = matchAutomotiveTemplate(p.nome);

      result.push({
        id: prod?.id || crypto.randomUUID(),
        nome: p.nome,
        produtoId: prod?.id,
        quantidade: p.quantidade || 1,
        precoUnitarioEstimado: precoVenda,
        precoCustoEstimado: precoCusto,
        selecionado: true,
        origem: 'historico_os',
        detalhesOrigem: `Recuperado do histórico da OS #${historicoOS.osNumero || 'anterior'}${historicoOS.veiculoDesc ? ` (${historicoOS.veiculoDesc})` : ''}`,
        cadastradoNoEstoque: !!prod,
        categoriaSugerida: prod?.categoria || template?.categoria || 'Peças & Insumos',
        unidadeSugerida: prod?.unidade || template?.unidade || 'UN',
        imageUrl: prod?.imageUrl || getAutomotivePartImageUrl(p.nome, prod?.categoria),
        sku: prod?.sku || prod?.codigo || template?.skuPrefix,
        grupoSugerido: prod?.grupo || template?.grupo,
        oemSugerido: prod?.oem || template?.oemPattern
      });
    });

    if (result.length > 0) {
      return result;
    }
  }

  // 3. Quando NÃO tiver cadastro apresentado no histórico: o Agente de IA Carlos analisa e recomenda
  let kitCarlosEncontrado: Array<{
    nome: string;
    quantidade: number;
    categoria?: string;
    unidade?: string;
    precoSugerido?: number;
    custoSugerido?: number;
  }> | null = null;

  for (const [key, items] of Object.entries(CARLOS_AUTOMOTIVE_KITS)) {
    if (lowerNome.includes(key)) {
      kitCarlosEncontrado = items;
      break;
    }
  }

  // Se não bater com nenhuma chave clássica, Carlos IA gera um kit sob medida
  if (!kitCarlosEncontrado) {
    let nomePecaGenerica = `Componente de Reparo / Insumo para ${servicoNome.trim()}`;
    if (lowerNome.includes('troca de') || lowerNome.includes('substituicao de')) {
      nomePecaGenerica = servicoNome.replace(/troca de|substituicao de/gi, '').trim();
      nomePecaGenerica = nomePecaGenerica.charAt(0).toUpperCase() + nomePecaGenerica.slice(1);
    }

    kitCarlosEncontrado = [
      {
        nome: nomePecaGenerica,
        quantidade: 1,
        categoria: 'Peças & Insumos',
        unidade: 'UN',
        precoSugerido: 150,
        custoSugerido: 95
      }
    ];
  }

  // Processar itens sugeridos pelo Carlos IA
  kitCarlosEncontrado.forEach(item => {
    const prodSimilar = localizarProdutoNoCatalogo(item.nome, data.produtos || []);
    const hist = findHistoricalPrice(data, {
      itemName: item.nome,
      tipo: 'peca',
      carro
    });

    const precoVenda = hist.hasHistoricalData 
      ? hist.lastSalePrice 
      : (prodSimilar?.precoVenda || item.precoSugerido || 120);

    const precoCusto = hist.hasHistoricalData 
      ? hist.lastCostPrice 
      : (prodSimilar?.precoCusto || item.custoSugerido || (precoVenda * 0.65));

    const template = matchAutomotiveTemplate(item.nome);

    result.push({
      id: prodSimilar?.id || crypto.randomUUID(),
      nome: item.nome,
      produtoId: prodSimilar?.id,
      quantidade: item.quantidade,
      precoUnitarioEstimado: precoVenda,
      precoCustoEstimado: precoCusto,
      selecionado: true,
      origem: 'carlos_ia',
      detalhesOrigem: 'Recomendação técnica do Carlos IA (Sem histórico prévio na oficina)',
      cadastradoNoEstoque: !!prodSimilar,
      categoriaSugerida: prodSimilar?.categoria || item.categoria || template?.categoria || 'Peças & Insumos',
      unidadeSugerida: prodSimilar?.unidade || item.unidade || template?.unidade || 'UN',
      imageUrl: prodSimilar?.imageUrl || getAutomotivePartImageUrl(item.nome, item.categoria),
      sku: prodSimilar?.sku || prodSimilar?.codigo || template?.skuPrefix,
      grupoSugerido: prodSimilar?.grupo || template?.grupo,
      oemSugerido: prodSimilar?.oem || template?.oemPattern
    });
  });

  return result;
}

/**
 * Agente Carlos IA cadastra automaticamente as peças nos produtos da oficina
 * quando autorizado pelo usuário ("dar um ok")
 * Completa TODOS os dados faltantes de forma profissional:
 * - Foto / Imagem automotiva correspondente
 * - Preço de Custo (Histórico real de compras/OS ou Média de mercado)
 * - Preço de Venda (Histórico real de OS ou Margem de oficina sobre custo)
 * - Categoria técnica precisa
 * - Marca 1ª Linha recomendada (grupo)
 * - Código SKU e Código OEM
 * - Unidade de medida (UN, LT, JG, PAR, KIT)
 * - Estoque mínimo e máximo recomendados
 * - Fornecedor parceiro vinculado
 * - Data de validade para fluidos/químicos
 */
export function cadastrarPecasComCarlosIA(
  pecasParaCadastrar: Array<{
    nome: string;
    quantidade?: number;
    precoVenda?: number;
    precoCusto?: number;
    categoria?: string;
    unidade?: string;
    imageUrl?: string;
    sku?: string;
    codigo?: string;
    oem?: string;
    grupo?: string;
    fornecedorId?: string;
  }>,
  servicoIdOuNome: string | undefined,
  data: MecanicaflowData,
  setData: (updater: (prev: MecanicaflowData) => MecanicaflowData) => void,
  carro?: Carro | null
): Produto[] {
  const produtosNovos: Produto[] = [];

  setData(prev => {
    const servicos = [...(prev.servicos || [])];
    const produtos = [...(prev.produtos || [])];

    // Localizar ou criar o serviço se nome foi informado
    let targetServico: Servico | undefined;
    if (servicoIdOuNome && servicoIdOuNome.trim()) {
      targetServico = servicos.find(s => 
        s.id === servicoIdOuNome || 
        normalizeString(s.nome) === normalizeString(servicoIdOuNome)
      );

      if (!targetServico) {
        targetServico = {
          id: crypto.randomUUID(),
          nome: servicoIdOuNome.trim(),
          categoria: 'Mão de Obra',
          precoBase: 120,
          tempoEstimado: 60,
          ativo: true,
          pecasPadrao: []
        };
        servicos.push(targetServico);
      }
    }

    const novasPecasPadrao: ServicoPecaPadrao[] = targetServico ? [...(targetServico.pecasPadrao || [])] : [];

    pecasParaCadastrar.forEach(p => {
      // Verifica se o produto já existe no catálogo
      let prod = localizarProdutoNoCatalogo(p.nome, produtos);

      if (!prod) {
        // Enriquecimento completo Carlos IA com histórico ou média e imagem
        prod = enrichProductWithCarlosIA(
          {
            nome: p.nome,
            precoCusto: p.precoCusto,
            precoVenda: p.precoVenda,
            categoria: p.categoria,
            unidade: p.unidade,
            grupo: p.grupo,
            sku: p.sku,
            codigo: p.codigo,
            oem: p.oem,
            imageUrl: p.imageUrl,
            fornecedorId: p.fornecedorId
          },
          prev,
          carro
        );

        produtos.push(prod);
        produtosNovos.push(prod);
      }

      // Se há um serviço alvo, vincula o produto a ele nas peças padrão
      if (targetServico && prod) {
        const jaVinculado = novasPecasPadrao.some(np => np.produtoId === prod!.id);
        if (!jaVinculado) {
          novasPecasPadrao.push({
            produtoId: prod.id,
            quantidade: p.quantidade || 1
          });
        }
      }
    });

    if (targetServico) {
      targetServico.pecasPadrao = novasPecasPadrao;
    }

    return {
      ...prev,
      servicos,
      produtos
    };
  });

  return produtosNovos;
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
  return cadastrarPecasComCarlosIA(
    pecas.map(p => ({
      ...p,
      categoria: 'Peças & Insumos',
      unidade: 'UN'
    })),
    servicoIdOuNome,
    data,
    setData
  );
}

