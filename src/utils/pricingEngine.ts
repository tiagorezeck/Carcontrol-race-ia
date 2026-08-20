import type { MecanicaflowData, Carro, Cliente } from '@/types/mecanicaflow';

export interface HistoricalPriceResult {
  hasHistoricalData: boolean;
  matchType: 'exact_car' | 'same_model' | 'same_brand' | 'catalog' | 'none';
  matchLabel: string;
  lastSalePrice: number;
  lastCostPrice?: number;
  averagePrice: number;
  minPrice: number;
  maxPrice: number;
  lastDateFormatted?: string;
  lastOSNumero?: number;
  lastClientName?: string;
  lastSupplierName?: string;
  historyCount: number;
  summaryText: string;
}

export interface MarketEstimateResult {
  itemName: string;
  vehicle: string;
  minCost: number;
  avgCost: number;
  maxCost: number;
  suggestedSalePrice: number;
  targetMarginPct: number;
  brands: string[];
  notes: string;
}

/**
 * Normaliza o texto removendo acentos e caracteres especiais para comparação flexível
 */
function normalizeString(str: string = ''): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Extrai palavras-chave principais do modelo e motorização do veículo
 */
export function extractVehicleKeywords(carro?: Carro | null): {
  brand: string;
  model: string;
  engine: string;
  year?: number;
} {
  if (!carro) {
    return { brand: '', model: '', engine: '', year: undefined };
  }

  const modeloRaw = (carro.modelo || '').toLowerCase();
  const marcaRaw = (carro.marca || '').toLowerCase();

  // Detecção de motorização comum (1.0, 1.4, 1.6, 1.8, 2.0, 12V, 16V, 8V, TSI, Turbo, Flex)
  const engineMatch = modeloRaw.match(/\b(1\.[0234568]|2\.[02458]|3\.[05]|12v|16v|8v|tsi|turbo|flex|diesel|v6|v8)\b/gi);
  const engine = engineMatch ? engineMatch.join(' ').toUpperCase() : '';

  // Modelo limpo (remove marca e ano se estiverem dentro do modelo)
  let cleanModel = modeloRaw
    .replace(marcaRaw, '')
    .replace(/\b(1\.[0234568]|2\.[02458]|3\.[05]|12v|16v|8v|tsi|turbo|flex|diesel|v6|v8)\b/gi, '')
    .replace(/\b\d{4}\b/g, '')
    .trim();

  if (!cleanModel && modeloRaw) cleanModel = modeloRaw;

  return {
    brand: marcaRaw,
    model: cleanModel,
    engine,
    year: carro.ano
  };
}

/**
 * Localiza de forma silenciosa e instantânea os preços praticados historicamente
 * para o mesmo item e veículo/modelo na oficina
 */
export function findHistoricalPrice(
  data: MecanicaflowData,
  query: {
    itemName: string;
    tipo: 'peca' | 'mao_de_obra' | 'servico_terceiro';
    carro?: Carro | null;
    cliente?: Cliente | null;
  }
): HistoricalPriceResult {
  const emptyResult: HistoricalPriceResult = {
    hasHistoricalData: false,
    matchType: 'none',
    matchLabel: 'Sem histórico',
    lastSalePrice: 0,
    averagePrice: 0,
    minPrice: 0,
    maxPrice: 0,
    historyCount: 0,
    summaryText: 'Nenhum histórico anterior encontrado para este item.'
  };

  if (!query.itemName || !query.itemName.trim()) {
    return emptyResult;
  }

  const normQueryItem = normalizeString(query.itemName);
  const keywords = normQueryItem.split(/\s+/).filter(w => w.length >= 3);

  const vehicleInfo = extractVehicleKeywords(query.carro);
  const normModel = normalizeString(vehicleInfo.model);
  const normBrand = normalizeString(vehicleInfo.brand);

  interface HistoryMatch {
    salePrice: number;
    costPrice?: number;
    date: string;
    osNumero?: number;
    clientName?: string;
    supplierName?: string;
    vehicleModel?: string;
    score: number; // Maior = melhor correspondência
    matchCategory: 'exact_car' | 'same_model' | 'same_brand' | 'catalog';
  }

  const matches: HistoryMatch[] = [];

  // 1. Varrer Ordens de Serviço Anteriores
  (data.ordensServico || []).forEach(os => {
    const osCarro = (data.carros || []).find(c => c.id === os.carroId);
    const osCliente = (data.clientes || []).find(c => c.id === os.clienteId);
    const osCarroModel = normalizeString(osCarro?.modelo || '');
    const osCarroBrand = normalizeString(osCarro?.marca || '');
    const isSameCar = query.carro && osCarro && osCarro.id === query.carro.id;
    const isSameModel = normModel && osCarroModel.includes(normModel);
    const isSameBrand = normBrand && osCarroBrand.includes(normBrand);

    (os.itens || []).forEach(item => {
      if (item.desmarcado) return;
      if (query.tipo === 'peca' && item.tipo !== 'peca') return;
      if (query.tipo !== 'peca' && item.tipo === 'peca') return;

      const normDesc = normalizeString(item.descricao || '');
      
      // Match de texto
      const isExactDesc = normDesc === normQueryItem;
      const matchedKeywords = keywords.filter(kw => normDesc.includes(kw)).length;
      const isPartialDesc = keywords.length > 0 && matchedKeywords >= Math.min(2, keywords.length);

      if (isExactDesc || isPartialDesc) {
        let score = isExactDesc ? 100 : 50 + (matchedKeywords * 10);
        let matchCat: 'exact_car' | 'same_model' | 'same_brand' | 'catalog' = 'catalog';

        if (isSameCar) {
          score += 200;
          matchCat = 'exact_car';
        } else if (isSameModel) {
          score += 120;
          matchCat = 'same_model';
        } else if (isSameBrand) {
          score += 40;
          matchCat = 'same_brand';
        }

        matches.push({
          salePrice: item.valorUnitario || 0,
          costPrice: item.valorCusto,
          date: os.dataAbertura || os.dataEntrada || '',
          osNumero: os.numero,
          clientName: osCliente?.nome,
          vehicleModel: osCarro?.modelo,
          score,
          matchCategory: matchCat
        });
      }
    });
  });

  // 2. Varrer Histórico de Cotações de Peças de Fornecedores
  (data.historicoPrecosPecas || []).forEach(h => {
    if (query.tipo !== 'peca') return;
    const normDesc = normalizeString(h.descricao || '');
    const isExact = normDesc === normQueryItem;
    const matchedKws = keywords.filter(kw => normDesc.includes(kw)).length;

    if (isExact || matchedKws >= Math.min(2, keywords.length)) {
      const forn = (data.fornecedores || []).find(f => f.id === h.fornecedorId);
      matches.push({
        salePrice: h.valorCusto * 1.35, // Margem padrão estimada
        costPrice: h.valorCusto,
        date: h.data,
        supplierName: forn?.nome,
        score: isExact ? 80 : 40,
        matchCategory: 'catalog'
      });
    }
  });

  // 3. Varrer Catálogo de Produtos e Serviços Cadastrados
  if (query.tipo === 'peca') {
    (data.produtos || []).forEach(p => {
      const normDesc = normalizeString(p.nome || '');
      if (normDesc === normQueryItem || normDesc.includes(normQueryItem) || normQueryItem.includes(normDesc)) {
        matches.push({
          salePrice: p.precoVenda || 0,
          costPrice: p.precoCusto,
          date: new Date().toISOString(),
          score: 60,
          matchCategory: 'catalog'
        });
      }
    });
  } else {
    (data.servicos || []).forEach(s => {
      const normDesc = normalizeString(s.nome || '');
      if (normDesc === normQueryItem || normDesc.includes(normQueryItem) || normQueryItem.includes(normDesc)) {
        matches.push({
          salePrice: s.precoBase || 0,
          costPrice: s.precoCusto,
          date: new Date().toISOString(),
          score: 60,
          matchCategory: 'catalog'
        });
      }
    });
  }

  if (matches.length === 0) {
    return emptyResult;
  }

  // Ordena pelo maior score (veículo exato -> mesmo modelo -> mais recente)
  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  const bestMatch = matches[0];
  const validSalePrices = matches.map(m => m.salePrice).filter(p => p > 0);
  const avgPrice = validSalePrices.length > 0 
    ? validSalePrices.reduce((a, b) => a + b, 0) / validSalePrices.length 
    : bestMatch.salePrice;
  const minPrice = validSalePrices.length > 0 ? Math.min(...validSalePrices) : bestMatch.salePrice;
  const maxPrice = validSalePrices.length > 0 ? Math.max(...validSalePrices) : bestMatch.salePrice;

  let matchLabel = 'Histórico Geral';
  if (bestMatch.matchCategory === 'exact_car') {
    matchLabel = 'Este Veículo';
  } else if (bestMatch.matchCategory === 'same_model') {
    matchLabel = `Modelo ${vehicleInfo.model || 'Similar'}`;
  } else if (bestMatch.matchCategory === 'same_brand') {
    matchLabel = `Marca ${vehicleInfo.brand || 'Similar'}`;
  }

  let formattedDate = '';
  if (bestMatch.date) {
    try {
      const d = new Date(bestMatch.date);
      formattedDate = d.toLocaleDateString('pt-BR');
    } catch {
      formattedDate = bestMatch.date;
    }
  }

  let summaryText = `💡 Último preço: R$ ${bestMatch.salePrice.toFixed(2)}`;
  if (bestMatch.osNumero) {
    summaryText += ` (OS #${bestMatch.osNumero}${formattedDate ? ` em ${formattedDate}` : ''})`;
  } else if (formattedDate) {
    summaryText += ` (${formattedDate})`;
  }
  if (bestMatch.costPrice && bestMatch.costPrice > 0) {
    summaryText += ` • Custo: R$ ${bestMatch.costPrice.toFixed(2)}`;
  }

  return {
    hasHistoricalData: true,
    matchType: bestMatch.matchCategory,
    matchLabel,
    lastSalePrice: bestMatch.salePrice,
    lastCostPrice: bestMatch.costPrice,
    averagePrice: Number(avgPrice.toFixed(2)),
    minPrice: Number(minPrice.toFixed(2)),
    maxPrice: Number(maxPrice.toFixed(2)),
    lastDateFormatted: formattedDate,
    lastOSNumero: bestMatch.osNumero,
    lastClientName: bestMatch.clientName,
    lastSupplierName: bestMatch.supplierName,
    historyCount: matches.length,
    summaryText
  };
}

/**
 * Estimador Inteligente de Mercado com Inteligência Artificial / Heurística de Autopeças (1ª Linha)
 */
export async function estimateMarketPriceWithCarlos(
  itemName: string,
  vehicleDesc: string,
  workshopMarginPct: number = 35
): Promise<MarketEstimateResult> {
  const normItem = normalizeString(itemName);

  // Estimativa base inteligente por tipo de componente automotivo no Brasil
  let baseMinCost = 80;
  let baseAvgCost = 150;
  let baseMaxCost = 280;
  let brands = ['Bosch', 'Nakata', 'Cofap', 'Gates', 'SKF', 'Continental'];
  let notes = 'Faixa estimada para autopeças de 1ª linha / OEM no mercado nacional.';

  if (normItem.includes('correia') && normItem.includes('dentada')) {
    baseMinCost = 90;
    baseAvgCost = 160;
    baseMaxCost = 290;
    brands = ['Gates', 'Continental Contitech', 'Dayco'];
    notes = 'Kit de correia dentada reforçada de 1ª linha.';
  } else if (normItem.includes('pastilha') || (normItem.includes('freio') && !normItem.includes('disco'))) {
    baseMinCost = 80;
    baseAvgCost = 140;
    baseMaxCost = 220;
    brands = ['Fras-le', 'Cobreq', 'Bosch', 'Ferodo'];
    notes = 'Jogo de pastilhas de freio dianteiras cerâmica/semi-metálica.';
  } else if (normItem.includes('disco') && normItem.includes('freio')) {
    baseMinCost = 140;
    baseAvgCost = 220;
    baseMaxCost = 360;
    brands = ['Fremax', 'Hipper Freios', 'TRW / Varga', 'Bosch'];
    notes = 'Par de discos de freio ventilados / sólidos de 1ª linha.';
  } else if (normItem.includes('amortecedor')) {
    baseMinCost = 220;
    baseAvgCost = 340;
    baseMaxCost = 550;
    brands = ['Cofap', 'Monroe', 'Nakata', 'Kayaba (KYB)'];
    notes = 'Amortecedor pressurizado a gás turbogás.';
  } else if (normItem.includes('filtro') && (normItem.includes('oleo') || normItem.includes('óleo'))) {
    baseMinCost = 25;
    baseAvgCost = 45;
    baseMaxCost = 75;
    brands = ['Mann-Filter', 'Fram', 'Mahle / Metal Leve', 'Tecfil'];
    notes = 'Filtro de óleo blindado de alta retenção.';
  } else if (normItem.includes('filtro') && (normItem.includes('ar') || normItem.includes('combustivel'))) {
    baseMinCost = 30;
    baseAvgCost = 55;
    baseMaxCost = 90;
    brands = ['Mann-Filter', 'Mahle', 'Tecfil', 'Fram'];
    notes = 'Filtro de ar / combustível padrão OEM.';
  } else if (normItem.includes('oleo') || normItem.includes('óleo')) {
    baseMinCost = 35;
    baseAvgCost = 55;
    baseMaxCost = 85;
    brands = ['Motul', 'Castrol', 'Mobil', 'Shell Helix', 'Petronas'];
    notes = 'Preço unitário do litro de óleo 100% sintético homologado.';
  } else if (normItem.includes('bateria')) {
    baseMinCost = 320;
    baseAvgCost = 480;
    baseMaxCost = 720;
    brands = ['Moura', 'Heliar', 'Bosch', 'Cral'];
    notes = 'Bateria selada livre de manutenção com 18 a 24 meses de garantia.';
  } else if (normItem.includes('vela') || normItem.includes('ignicao') || normItem.includes('ignição')) {
    baseMinCost = 70;
    baseAvgCost = 140;
    baseMaxCost = 260;
    brands = ['NGK / NTK', 'Bosch', 'Denso', 'Magneti Marelli'];
    notes = 'Jogo de velas de ignição Green / Iridium.';
  } else if (normItem.includes('embreagem') || normItem.includes('kit de embreagem')) {
    baseMinCost = 380;
    baseAvgCost = 620;
    baseMaxCost = 980;
    brands = ['LuK', 'Sachs', 'Valeo'];
    notes = 'Kit plato, disco e rolamento de embreagem de alta durabilidade.';
  } else if (normItem.includes('bomba') && (normItem.includes('agua') || normItem.includes('água'))) {
    baseMinCost = 110;
    baseAvgCost = 190;
    baseMaxCost = 320;
    brands = ['Urba', 'Indisa', 'Schadek', 'Gates'];
    notes = 'Bomba d\'água com rotor usinado e vedação de silicone.';
  }

  // Ajuste fino se for veículo premium (BMW, Mercedes, Audi, Volvo, Land Rover, Porsche)
  const normVeh = normalizeString(vehicleDesc);
  if (normVeh.includes('bmw') || normVeh.includes('mercedes') || normVeh.includes('audi') || normVeh.includes('volvo') || normVeh.includes('land rover') || normVeh.includes('porsche')) {
    baseMinCost = Math.round(baseMinCost * 2.2);
    baseAvgCost = Math.round(baseAvgCost * 2.2);
    baseMaxCost = Math.round(baseMaxCost * 2.4);
    notes += ' Ajustado para padrão importado/premium.';
  }

  const marginMultiplier = 1 + (workshopMarginPct / 100);
  const suggestedSale = Math.round(baseAvgCost * marginMultiplier);

  return {
    itemName,
    vehicle: vehicleDesc || 'Veículo Padrão',
    minCost: baseMinCost,
    avgCost: baseAvgCost,
    maxCost: baseMaxCost,
    suggestedSalePrice: suggestedSale,
    targetMarginPct: workshopMarginPct,
    brands,
    notes
  };
}
