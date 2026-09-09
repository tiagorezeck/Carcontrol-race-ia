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

export interface ServiceLaborEstimateResult {
  serviceName: string;
  vehicle: string;
  tempoEstimadoHoras: number;
  minPrice: number;
  avgPrice: number;
  maxPrice: number;
  suggestedPrice: number;
  valorHoraUtilizado: number;
  notes: string;
}

/**
 * Estimativa inteligente de mão de obra e tempo de serviço pelo Carlos IA
 */
export async function estimateServiceLaborWithCarlos(
  serviceName: string,
  vehicleDesc: string,
  hourlyRate: number = 140
): Promise<ServiceLaborEstimateResult> {
  const normService = normalizeString(serviceName);
  const normVeh = normalizeString(vehicleDesc);

  let baseHoursMin = 1.0;
  let baseHoursAvg = 1.5;
  let baseHoursMax = 2.0;
  let notes = 'Tempo médio padrão de mão de obra mecânica.';

  if (normService.includes('correia') || normService.includes('dentada') || normService.includes('sincronismo')) {
    baseHoursMin = 2.5;
    baseHoursAvg = 3.2;
    baseHoursMax = 4.5;
    notes = 'Substituição de correia dentada e tensionadores (2.5h a 4h de mão de obra).';
  } else if (normService.includes('embreagem') || normService.includes('transmissao') || normService.includes('cambio')) {
    baseHoursMin = 4.0;
    baseHoursAvg = 5.0;
    baseHoursMax = 6.5;
    notes = 'Desmontagem de caixa de câmbio e troca de kit de embreagem (4h a 6h).';
  } else if (normService.includes('pastilha') || (normService.includes('freio') && !normService.includes('traseiro') && !normService.includes('tambor'))) {
    baseHoursMin = 0.8;
    baseHoursAvg = 1.2;
    baseHoursMax = 1.8;
    notes = 'Substituição de pastilhas/discos de freio e sangria (1h a 1.5h).';
  } else if (normService.includes('freio traseiro') || normService.includes('sapata') || normService.includes('tambor')) {
    baseHoursMin = 1.5;
    baseHoursAvg = 2.0;
    baseHoursMax = 2.5;
    notes = 'Revisão de freios traseiros, sapatas e cilindros de roda (1.5h a 2.5h).';
  } else if (normService.includes('amortecedor') || normService.includes('suspensao')) {
    baseHoursMin = 1.8;
    baseHoursAvg = 2.5;
    baseHoursMax = 3.5;
    notes = 'Troca de amortecedores, batentes, coifas e alinhamento de suspensão (2h a 3.5h).';
  } else if (normService.includes('oleo') || normService.includes('óleo') || normService.includes('lubrificante')) {
    baseHoursMin = 0.5;
    baseHoursAvg = 0.7;
    baseHoursMax = 1.0;
    notes = 'Troca de óleo de motor, bujão e filtros de lubrificação (30 a 45 min).';
  } else if (normService.includes('revisao') || normService.includes('revisão') || normService.includes('checkup')) {
    baseHoursMin = 2.0;
    baseHoursAvg = 3.0;
    baseHoursMax = 4.0;
    notes = 'Revisão preventiva completa com inspeção em mais de 50 itens e filtros (2.5h a 4h).';
  } else if (normService.includes('arrefecimento') || normService.includes('radiador') || normService.includes('bomba d\'agua') || normService.includes('bomba de agua')) {
    baseHoursMin = 1.8;
    baseHoursAvg = 2.5;
    baseHoursMax = 3.5;
    notes = 'Limpeza de sistema de arrefecimento, bomba e aditivação (2h a 3h).';
  } else if (normService.includes('bico') || normService.includes('injecao') || normService.includes('injeção') || normService.includes('tbi')) {
    baseHoursMin = 1.2;
    baseHoursAvg = 1.8;
    baseHoursMax = 2.5;
    notes = 'Limpeza de bicos injetores no ultrassom e equalização do corpo de borboleta (1.5h a 2.5h).';
  } else if (normService.includes('vela') || normService.includes('ignicao') || normService.includes('cabo de vela')) {
    baseHoursMin = 0.6;
    baseHoursAvg = 1.0;
    baseHoursMax = 1.5;
    notes = 'Substituição e calibração de velas e cabos de ignição (40 min a 1.2h).';
  } else if (normService.includes('alinhamento') || normService.includes('balanceamento') || normService.includes('geometria')) {
    baseHoursMin = 0.7;
    baseHoursAvg = 1.0;
    baseHoursMax = 1.3;
    notes = 'Alinhamento 3D computadorizado e balanceamento de 4 rodas (45 min a 1h).';
  } else if (normService.includes('direcao') || normService.includes('caixa de direcao') || normService.includes('setor')) {
    baseHoursMin = 3.0;
    baseHoursAvg = 4.0;
    baseHoursMax = 5.5;
    notes = 'Troca ou reparo de caixa/bomba de direção hidráulica/elétrica (3.5h a 5h).';
  }

  // Ajuste premium se for veículo importado/complexo
  let rateMultiplier = 1.0;
  if (normVeh.includes('bmw') || normVeh.includes('mercedes') || normVeh.includes('audi') || normVeh.includes('volvo') || normVeh.includes('land rover') || normVeh.includes('porsche')) {
    rateMultiplier = 1.6;
    baseHoursAvg *= 1.3;
    baseHoursMin *= 1.2;
    baseHoursMax *= 1.4;
    notes += ' Ajustado para veículo premium (maior complexidade e desmontagem).';
  }

  const effectiveRate = hourlyRate * rateMultiplier;
  const minPrice = Math.round(baseHoursMin * effectiveRate);
  const avgPrice = Math.round(baseHoursAvg * effectiveRate);
  const maxPrice = Math.round(baseHoursMax * effectiveRate);

  return {
    serviceName,
    vehicle: vehicleDesc || 'Veículo Padrão',
    tempoEstimadoHoras: Number(baseHoursAvg.toFixed(1)),
    minPrice,
    avgPrice,
    maxPrice,
    suggestedPrice: avgPrice,
    valorHoraUtilizado: Math.round(effectiveRate),
    notes
  };
}

export interface InfoUltimoValorCompraEstoque {
  valorCompra: number;
  fornecedorId?: string;
  fornecedorNome?: string;
  dataCompra?: string;
  origem: 'compra_estoque' | 'pedido_compra' | 'cadastro_produto' | 'historico_peca' | 'historico_os';
  produtoNome?: string;
  detalhe?: string;
}

/**
 * Analisa o estoque e históricos de compras da oficina para identificar
 * qual foi o último valor de compra real de um produto/peça.
 */
export function findLatestStockPurchasePrice(
  data: MecanicaflowData,
  itemDescricao: string,
  produtoId?: string
): InfoUltimoValorCompraEstoque | null {
  if (!itemDescricao && !produtoId) return null;

  const normItemDesc = normalizeString(itemDescricao || '');
  const keywords = normItemDesc.split(/\s+/).filter(w => w.length >= 3);

  // 1. Procurar produto no catálogo de estoque
  const produtos = data.produtos || [];
  let matchingProd = produtoId ? produtos.find(p => p.id === produtoId) : null;
  if (!matchingProd && normItemDesc) {
    matchingProd = produtos.find(p => {
      const normNome = normalizeString(p.nome || '');
      if (normNome === normItemDesc) return true;
      if (p.codigo && normItemDesc.includes(p.codigo.toLowerCase())) return true;
      if (p.sku && normItemDesc.includes(p.sku.toLowerCase())) return true;
      return false;
    });
  }
  if (!matchingProd && keywords.length >= 2) {
    matchingProd = produtos.find(p => {
      const normNome = normalizeString(p.nome || '');
      const matches = keywords.filter(kw => normNome.includes(kw)).length;
      return matches >= Math.min(2, keywords.length);
    });
  }

  // 2. Verificar Compras registradas no Estoque (data.compras)
  const compras = data.compras || [];
  if (matchingProd) {
    const comprasDoProduto: Array<{ custo: number; dataCompra: string; fornecedorId?: string }> = [];
    compras.forEach(c => {
      const it = (c.itens || []).find(item => item.produtoId === matchingProd!.id);
      if (it && it.custo > 0) {
        comprasDoProduto.push({
          custo: it.custo,
          dataCompra: c.dataCompra,
          fornecedorId: c.fornecedorId,
        });
      }
    });

    if (comprasDoProduto.length > 0) {
      comprasDoProduto.sort((a, b) => new Date(b.dataCompra).getTime() - new Date(a.dataCompra).getTime());
      const lastCompra = comprasDoProduto[0];
      const forn = (data.fornecedores || []).find(f => f.id === lastCompra.fornecedorId);
      return {
        valorCompra: lastCompra.custo,
        fornecedorId: lastCompra.fornecedorId,
        fornecedorNome: forn?.nome,
        dataCompra: lastCompra.dataCompra,
        origem: 'compra_estoque',
        produtoNome: matchingProd.nome,
        detalhe: `Última compra de estoque em ${new Date(lastCompra.dataCompra).toLocaleDateString('pt-BR')}`
      };
    }
  }

  // 3. Verificar Pedidos de Compra (data.pedidosCompra)
  const pedidos = data.pedidosCompra || [];
  const pedidosComItem: Array<{ custo: number; dataPedido: string; fornecedorId?: string }> = [];
  pedidos.forEach(p => {
    (p.itens || []).forEach(it => {
      const isMatch = (matchingProd && it.produtoId === matchingProd.id) ||
        (normItemDesc && normalizeString(it.descricao || '') === normItemDesc);
      if (isMatch && it.valorCusto > 0) {
        pedidosComItem.push({
          custo: it.valorCusto,
          dataPedido: p.dataPedido,
          fornecedorId: p.fornecedorId,
        });
      }
    });
  });

  if (pedidosComItem.length > 0) {
    pedidosComItem.sort((a, b) => new Date(b.dataPedido).getTime() - new Date(a.dataPedido).getTime());
    const lastPed = pedidosComItem[0];
    const forn = (data.fornecedores || []).find(f => f.id === lastPed.fornecedorId);
    return {
      valorCompra: lastPed.custo,
      fornecedorId: lastPed.fornecedorId,
      fornecedorNome: forn?.nome,
      dataCompra: lastPed.dataPedido,
      origem: 'pedido_compra',
      produtoNome: matchingProd?.nome || itemDescricao,
      detalhe: `Último pedido de compra em ${new Date(lastPed.dataPedido).toLocaleDateString('pt-BR')}`
    };
  }

  // 4. Se encontrou no cadastro de produtos e tem precoCusto > 0
  if (matchingProd && matchingProd.precoCusto && matchingProd.precoCusto > 0) {
    const forn = (data.fornecedores || []).find(f => f.id === matchingProd!.fornecedorId);
    return {
      valorCompra: matchingProd.precoCusto,
      fornecedorId: matchingProd.fornecedorId,
      fornecedorNome: forn?.nome,
      origem: 'cadastro_produto',
      produtoNome: matchingProd.nome,
      detalhe: 'Custo de compra no cadastro de produtos'
    };
  }

  // 5. Verificar data.historicoPrecosPecas (cotações e compras anteriores de fornecedores)
  const historicoPecas = data.historicoPrecosPecas || [];
  const matchesHist: Array<{ custo: number; data: string; fornecedorId?: string }> = [];
  historicoPecas.forEach(h => {
    const normH = normalizeString(h.descricao || '');
    if ((normH === normItemDesc || (normH && normItemDesc.includes(normH))) && h.valorCusto > 0) {
      matchesHist.push({
        custo: h.valorCusto,
        data: h.data,
        fornecedorId: h.fornecedorId,
      });
    }
  });

  if (matchesHist.length > 0) {
    matchesHist.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
    const lastH = matchesHist[0];
    const forn = (data.fornecedores || []).find(f => f.id === lastH.fornecedorId);
    return {
      valorCompra: lastH.custo,
      fornecedorId: lastH.fornecedorId,
      fornecedorNome: forn?.nome,
      dataCompra: lastH.data,
      origem: 'historico_peca',
      produtoNome: itemDescricao,
      detalhe: `Histórico de compra anterior (${new Date(lastH.data).toLocaleDateString('pt-BR')})`
    };
  }

  // 6. Verificar Ordens de Serviço Anteriores (onde a peça teve custo registrado)
  const anterioresOS: Array<{ custo: number; data: string }> = [];
  (data.ordensServico || []).forEach(os => {
    (os.itens || []).forEach(it => {
      if (it.tipo === 'peca' && !it.desmarcado && it.valorCusto && it.valorCusto > 0) {
        const normDesc = normalizeString(it.descricao || '');
        if (normDesc === normItemDesc) {
          anterioresOS.push({
            custo: it.valorCusto,
            data: os.dataAbertura || os.dataEntrada || '',
          });
        }
      }
    });
  });

  if (anterioresOS.length > 0) {
    anterioresOS.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
    const lastOS = anterioresOS[0];
    return {
      valorCompra: lastOS.custo,
      dataCompra: lastOS.data,
      origem: 'historico_os',
      produtoNome: itemDescricao,
      detalhe: 'Custo da última OS com esta peça'
    };
  }

  return null;
}


