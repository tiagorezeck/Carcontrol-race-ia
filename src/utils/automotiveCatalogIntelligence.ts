import type { MecanicaflowData, Produto, Carro } from '@/types/mecanicaflow';
import { findLatestStockPurchasePrice, findHistoricalPrice } from './pricingEngine';

/**
 * Inteligência de Catálogo Automotivo Carlos IA
 * Fornece dados enriquecidos, imagens confiáveis e parâmetros de mercado para peças automotivas.
 */

export interface AutomotivePartTemplate {
  keywords: string[];
  canonicalName: string;
  categoria: string;
  grupo: string; // Marca recomendada 1ª linha
  unidade: string;
  precoCustoMedio: number;
  precoVendaMedio: number;
  estoqueMinimo: number;
  estoqueMaximo: number;
  skuPrefix: string;
  oemPattern: string;
  imageUrl: string;
  temVencimento?: boolean;
}

// Imagens verificadas de alta disponibilidade para componentes automotivos (Unsplash CDN direto com filtros otimizados)
export const AUTOMOTIVE_IMAGES = {
  freio: "https://images.unsplash.com/photo-1600790142055-619df03207e6?w=500&auto=format&fit=crop&q=80", // Disco e pinça de freio
  oleo: "https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=500&auto=format&fit=crop&q=80", // Troca de óleo / Lubrificantes
  filtro: "https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=500&auto=format&fit=crop&q=80", // Filtros de motor
  suspensao: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=500&auto=format&fit=crop&q=80", // Amortecedores e molas
  correia: "https://images.unsplash.com/photo-1563720223185-11003d516935?w=500&auto=format&fit=crop&q=80", // Correia dentada e engrenagens
  ignicao: "https://images.unsplash.com/photo-1625047509168-a7026f36de04?w=500&auto=format&fit=crop&q=80", // Velas de ignição
  bateria: "https://images.unsplash.com/photo-1558441719-8efdd19b16be?w=500&auto=format&fit=crop&q=80", // Bateria e elétrica
  arrefecimento: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=500&auto=format&fit=crop&q=80", // Radiador e arrefecimento
  embreagem: "https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=500&auto=format&fit=crop&q=80", // Platô e disco de embreagem
  pneus: "https://images.unsplash.com/photo-1578844251758-2f71da64c96f?w=500&auto=format&fit=crop&q=80", // Rodas e pneus
  palhetas: "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?w=500&auto=format&fit=crop&q=80", // Palhetas limpador
  oficina: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=500&auto=format&fit=crop&q=80" // Peças mecânicas gerais
};

export const AUTOMOTIVE_TEMPLATES: AutomotivePartTemplate[] = [
  // --- FREIOS ---
  {
    keywords: ['pastilha', 'pastilhas', 'freio dianteiro', 'freio traseiro'],
    canonicalName: 'Jogo de Pastilhas de Freio Dianteiras',
    categoria: 'Sistema de Freios',
    grupo: 'Bosch / Fras-le',
    unidade: 'JG',
    precoCustoMedio: 95,
    precoVendaMedio: 165,
    estoqueMinimo: 2,
    estoqueMaximo: 10,
    skuPrefix: 'PST',
    oemPattern: 'OEM-5Z0.698.151',
    imageUrl: AUTOMOTIVE_IMAGES.freio
  },
  {
    keywords: ['disco', 'discos', 'disco de freio', 'par de disco'],
    canonicalName: 'Par de Discos de Freio Dianteiros Ventilados',
    categoria: 'Sistema de Freios',
    grupo: 'Fremax / Hipper Freios',
    unidade: 'PAR',
    precoCustoMedio: 190,
    precoVendaMedio: 320,
    estoqueMinimo: 1,
    estoqueMaximo: 6,
    skuPrefix: 'DSC',
    oemPattern: 'OEM-1J0.615.301',
    imageUrl: AUTOMOTIVE_IMAGES.freio
  },
  {
    keywords: ['sapata', 'tambor', 'freio a tambor', 'lona de freio'],
    canonicalName: 'Jogo de Sapatas de Freio Traseiro',
    categoria: 'Sistema de Freios',
    grupo: 'Fras-le / Bosch',
    unidade: 'JG',
    precoCustoMedio: 110,
    precoVendaMedio: 185,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'SAP',
    oemPattern: 'OEM-6QE.698.525',
    imageUrl: AUTOMOTIVE_IMAGES.freio
  },
  {
    keywords: ['fluido de freio', 'oleo de freio', 'dot 4', 'dot 5.1'],
    canonicalName: 'Fluido de Freio DOT 4 Sintético (500ml)',
    categoria: 'Sistema de Freios',
    grupo: 'Varga / Bosch',
    unidade: 'UN',
    precoCustoMedio: 24,
    precoVendaMedio: 45,
    estoqueMinimo: 4,
    estoqueMaximo: 20,
    skuPrefix: 'FLF',
    oemPattern: 'DOT4-500ML',
    imageUrl: AUTOMOTIVE_IMAGES.freio,
    temVencimento: true
  },
  {
    keywords: ['cilindro de roda', 'cilindro freio', 'cilindro mestre'],
    canonicalName: 'Cilindro de Roda Traseiro',
    categoria: 'Sistema de Freios',
    grupo: 'Controil / Bosch',
    unidade: 'UN',
    precoCustoMedio: 42,
    precoVendaMedio: 78,
    estoqueMinimo: 2,
    estoqueMaximo: 6,
    skuPrefix: 'CLR',
    oemPattern: 'OEM-6Q0.611.053',
    imageUrl: AUTOMOTIVE_IMAGES.freio
  },

  // --- LUBRIFICANTES & FILTROS ---
  {
    keywords: ['oleo de motor', 'oleo 5w30', 'oleo 5w40', 'oleo 10w40', 'lubrificante', 'litros de oleo'],
    canonicalName: 'Óleo de Motor Sintético 5W30 / 5W40 API SP',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Castrol / Mobil / Shell',
    unidade: 'LT',
    precoCustoMedio: 34,
    precoVendaMedio: 58,
    estoqueMinimo: 12,
    estoqueMaximo: 48,
    skuPrefix: 'OLE',
    oemPattern: 'SAE-5W30-SYN',
    imageUrl: AUTOMOTIVE_IMAGES.oleo,
    temVencimento: true
  },
  {
    keywords: ['filtro de oleo', 'filtro oleo'],
    canonicalName: 'Filtro de Óleo Lubrificante do Motor',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Tecfil / Mann-Filter',
    unidade: 'UN',
    precoCustoMedio: 22,
    precoVendaMedio: 45,
    estoqueMinimo: 4,
    estoqueMaximo: 16,
    skuPrefix: 'FO',
    oemPattern: 'OEM-04E.115.561.H',
    imageUrl: AUTOMOTIVE_IMAGES.filtro
  },
  {
    keywords: ['filtro de ar', 'filtro ar motor'],
    canonicalName: 'Filtro de Ar do Motor',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Tecfil / Fram / Mann',
    unidade: 'UN',
    precoCustoMedio: 28,
    precoVendaMedio: 55,
    estoqueMinimo: 3,
    estoqueMaximo: 12,
    skuPrefix: 'FAR',
    oemPattern: 'OEM-04C.129.620.A',
    imageUrl: AUTOMOTIVE_IMAGES.filtro
  },
  {
    keywords: ['filtro de combustivel', 'filtro combustivel'],
    canonicalName: 'Filtro de Combustível Flex',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Tecfil / Bosch',
    unidade: 'UN',
    precoCustoMedio: 25,
    precoVendaMedio: 48,
    estoqueMinimo: 3,
    estoqueMaximo: 12,
    skuPrefix: 'FCO',
    oemPattern: 'OEM-6QE.201.511.C',
    imageUrl: AUTOMOTIVE_IMAGES.filtro
  },
  {
    keywords: ['filtro de cabine', 'filtro ar condicionado', 'filtro antipolen', 'filtro ar-condicionado'],
    canonicalName: 'Filtro de Cabine (Ar-Condicionado / Antipólen)',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Tecfil / MicronAir',
    unidade: 'UN',
    precoCustoMedio: 32,
    precoVendaMedio: 65,
    estoqueMinimo: 2,
    estoqueMaximo: 8,
    skuPrefix: 'FCB',
    oemPattern: 'OEM-6R0.820.367',
    imageUrl: AUTOMOTIVE_IMAGES.filtro
  },
  {
    keywords: ['anel de vedacao', 'anel bujao', 'bujão do carter', 'vedacao carter'],
    canonicalName: 'Anel de Vedação do Bujão do Cárter (Cobre/Alumínio)',
    categoria: 'Lubrificantes & Filtros',
    grupo: 'Sabó / Original',
    unidade: 'UN',
    precoCustoMedio: 3,
    precoVendaMedio: 10,
    estoqueMinimo: 10,
    estoqueMaximo: 50,
    skuPrefix: 'ANL',
    oemPattern: 'OEM-N01.381.57',
    imageUrl: AUTOMOTIVE_IMAGES.oleo
  },

  // --- MOTOR & SINCRONISMO ---
  {
    keywords: ['correia dentada', 'kit correia', 'correia de sincronismo'],
    canonicalName: 'Correia Dentada de Sincronismo',
    categoria: 'Motor & Sincronismo',
    grupo: 'Gates / Continental / Dayco',
    unidade: 'UN',
    precoCustoMedio: 95,
    precoVendaMedio: 165,
    estoqueMinimo: 1,
    estoqueMaximo: 6,
    skuPrefix: 'CRD',
    oemPattern: 'OEM-04E.109.119.C',
    imageUrl: AUTOMOTIVE_IMAGES.correia
  },
  {
    keywords: ['tensor da correia', 'tensor', 'esticador'],
    canonicalName: 'Tensor da Correia Dentada Automático',
    categoria: 'Motor & Sincronismo',
    grupo: 'INA / Gates',
    unidade: 'UN',
    precoCustoMedio: 85,
    precoVendaMedio: 145,
    estoqueMinimo: 1,
    estoqueMaximo: 6,
    skuPrefix: 'TNS',
    oemPattern: 'OEM-04E.109.479.A',
    imageUrl: AUTOMOTIVE_IMAGES.correia
  },
  {
    keywords: ['polia guia', 'polia', 'rolo guia'],
    canonicalName: 'Polia Guia da Correia',
    categoria: 'Motor & Sincronismo',
    grupo: 'INA / Gates',
    unidade: 'UN',
    precoCustoMedio: 65,
    precoVendaMedio: 115,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'POL',
    oemPattern: 'OEM-04E.109.244.B',
    imageUrl: AUTOMOTIVE_IMAGES.correia
  },
  {
    keywords: ['bomba d\'agua', 'bomba dagua', 'bomba de agua'],
    canonicalName: 'Bomba d\'Água com Carcaça e Vedação',
    categoria: 'Arrefecimento',
    grupo: 'Nakata / Schadek / Urba',
    unidade: 'UN',
    precoCustoMedio: 145,
    precoVendaMedio: 240,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'BMA',
    oemPattern: 'OEM-04E.121.600.AL',
    imageUrl: AUTOMOTIVE_IMAGES.arrefecimento
  },
  {
    keywords: ['coxim do motor', 'coxim dianteiro', 'coxim traseiro', 'limitador de torque', 'coxim cambio'],
    canonicalName: 'Coxim do Motor / Câmbio com Reforço Hidráulico',
    categoria: 'Motor & Sincronismo',
    grupo: 'Sampel / Axios',
    unidade: 'UN',
    precoCustoMedio: 135,
    precoVendaMedio: 225,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'CXM',
    oemPattern: 'OEM-6Q0.199.167',
    imageUrl: AUTOMOTIVE_IMAGES.oficina
  },

  // --- SUSPENSÃO & DIREÇÃO ---
  {
    keywords: ['amortecedor', 'amortecedores', 'par de amortecedor'],
    canonicalName: 'Par de Amortecedores Dianteiros Pressurizados',
    categoria: 'Suspensão & Direção',
    grupo: 'Cofap / Nakata / Monroe',
    unidade: 'PAR',
    precoCustoMedio: 480,
    precoVendaMedio: 790,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'AMT',
    oemPattern: 'OEM-5U0.413.031',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['kit batente', 'batente e coifa', 'coifa amortecedor'],
    canonicalName: 'Kit Batente e Coifa do Amortecedor',
    categoria: 'Suspensão & Direção',
    grupo: 'Sampel / Axios',
    unidade: 'UN',
    precoCustoMedio: 45,
    precoVendaMedio: 85,
    estoqueMinimo: 2,
    estoqueMaximo: 8,
    skuPrefix: 'KBT',
    oemPattern: 'OEM-6R0.412.303',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['coxim do amortecedor', 'coxim com rolamento'],
    canonicalName: 'Coxim Superior do Amortecedor com Rolamento',
    categoria: 'Suspensão & Direção',
    grupo: 'Sampel / Nakata',
    unidade: 'UN',
    precoCustoMedio: 75,
    precoVendaMedio: 135,
    estoqueMinimo: 2,
    estoqueMaximo: 6,
    skuPrefix: 'CXA',
    oemPattern: 'OEM-6R0.412.331',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['bieleta', 'bieletas', 'par de bieleta'],
    canonicalName: 'Par de Bieletas da Barra Estabilizadora',
    categoria: 'Suspensão & Direção',
    grupo: 'Nakata / Cofap',
    unidade: 'PAR',
    precoCustoMedio: 75,
    precoVendaMedio: 140,
    estoqueMinimo: 2,
    estoqueMaximo: 8,
    skuPrefix: 'BLT',
    oemPattern: 'OEM-6Q0.411.315',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['pivo', 'pivo de suspensao', 'pivô'],
    canonicalName: 'Pivô de Suspensão Inferior',
    categoria: 'Suspensão & Direção',
    grupo: 'Nakata / Viemar',
    unidade: 'UN',
    precoCustoMedio: 55,
    precoVendaMedio: 98,
    estoqueMinimo: 2,
    estoqueMaximo: 8,
    skuPrefix: 'PIV',
    oemPattern: 'OEM-6R0.407.365',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['terminal de direcao', 'terminal direcao', 'barra axial'],
    canonicalName: 'Par de Terminais de Direção',
    categoria: 'Suspensão & Direção',
    grupo: 'Nakata / TRW / Viemar',
    unidade: 'PAR',
    precoCustoMedio: 90,
    precoVendaMedio: 165,
    estoqueMinimo: 1,
    estoqueMaximo: 6,
    skuPrefix: 'TRM',
    oemPattern: 'OEM-6R0.423.811',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },
  {
    keywords: ['rolamento de roda', 'rolamento roda', 'cubo de roda'],
    canonicalName: 'Rolamento de Roda com Sensor Magnético ABS',
    categoria: 'Suspensão & Direção',
    grupo: 'SKF / INA / SNR',
    unidade: 'UN',
    precoCustoMedio: 135,
    precoVendaMedio: 235,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'ROL',
    oemPattern: 'OEM-6Q0.407.621',
    imageUrl: AUTOMOTIVE_IMAGES.suspensao
  },

  // --- CÂMBIO & TRANSMISSÃO ---
  {
    keywords: ['kit de embreagem', 'kit embreagem', 'plato e disco', 'embreagem'],
    canonicalName: 'Kit de Embreagem (Platô + Disco + Rolamento)',
    categoria: 'Câmbio & Transmissão',
    grupo: 'Luk / Sachs / Valeo',
    unidade: 'KIT',
    precoCustoMedio: 420,
    precoVendaMedio: 690,
    estoqueMinimo: 1,
    estoqueMaximo: 3,
    skuPrefix: 'EMB',
    oemPattern: 'OEM-030.141.025',
    imageUrl: AUTOMOTIVE_IMAGES.embreagem
  },
  {
    keywords: ['atuador de embreagem', 'atuador hidraulico embreagem'],
    canonicalName: 'Atuador Hidráulico de Embreagem',
    categoria: 'Câmbio & Transmissão',
    grupo: 'Luk / FTE',
    unidade: 'UN',
    precoCustoMedio: 130,
    precoVendaMedio: 220,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'ATU',
    oemPattern: 'OEM-02T.141.153',
    imageUrl: AUTOMOTIVE_IMAGES.embreagem
  },
  {
    keywords: ['junta homocinetica', 'homocinetica', 'coifa homocinetica'],
    canonicalName: 'Kit Junta Homocinética com Coifa, Graxa e Abraçadeiras',
    categoria: 'Câmbio & Transmissão',
    grupo: 'Spicer / Nakata / Cofap',
    unidade: 'UN',
    precoCustoMedio: 165,
    precoVendaMedio: 280,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'HOM',
    oemPattern: 'OEM-6Q0.498.099',
    imageUrl: AUTOMOTIVE_IMAGES.embreagem
  },

  // --- INJEÇÃO & IGNIÇÃO ---
  {
    keywords: ['vela de ignicao', 'velas de ignicao', 'jogo de vela'],
    canonicalName: 'Jogo de Velas de Ignição Green Plug / Iridium',
    categoria: 'Injeção & Ignição',
    grupo: 'NGK / Bosch',
    unidade: 'JG',
    precoCustoMedio: 95,
    precoVendaMedio: 165,
    estoqueMinimo: 3,
    estoqueMaximo: 12,
    skuPrefix: 'VEL',
    oemPattern: 'OEM-101.905.601.F',
    imageUrl: AUTOMOTIVE_IMAGES.ignicao
  },
  {
    keywords: ['cabos de vela', 'cabo de vela', 'jogo de cabos'],
    canonicalName: 'Jogo de Cabos de Ignição Resistivos',
    categoria: 'Injeção & Ignição',
    grupo: 'NGK / Bosch / Delphi',
    unidade: 'JG',
    precoCustoMedio: 88,
    precoVendaMedio: 155,
    estoqueMinimo: 2,
    estoqueMaximo: 6,
    skuPrefix: 'CBV',
    oemPattern: 'OEM-030.905.409.C',
    imageUrl: AUTOMOTIVE_IMAGES.ignicao
  },
  {
    keywords: ['bobina de ignicao', 'bobina'],
    canonicalName: 'Bobina de Ignição Eletrônica',
    categoria: 'Injeção & Ignição',
    grupo: 'Bosch / Delphi / Magneti Marelli',
    unidade: 'UN',
    precoCustoMedio: 160,
    precoVendaMedio: 275,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'BOB',
    oemPattern: 'OEM-036.905.715.F',
    imageUrl: AUTOMOTIVE_IMAGES.ignicao
  },

  // --- ARREFECIMENTO ---
  {
    keywords: ['aditivo de radiador', 'aditivo concentrado', 'aditivo arrefecimento'],
    canonicalName: 'Aditivo Concentrado Orgânico Long Life para Radiador',
    categoria: 'Arrefecimento',
    grupo: 'Paraflu / Radiex / Delphi',
    unidade: 'LT',
    precoCustoMedio: 26,
    precoVendaMedio: 48,
    estoqueMinimo: 6,
    estoqueMaximo: 24,
    skuPrefix: 'ADT',
    oemPattern: 'GLYSANTIN-G30',
    imageUrl: AUTOMOTIVE_IMAGES.arrefecimento,
    temVencimento: true
  },
  {
    keywords: ['agua desmineralizada'],
    canonicalName: 'Água Desmineralizada Bi-Destilada (Litro)',
    categoria: 'Arrefecimento',
    grupo: 'Paraflu / Radiex',
    unidade: 'LT',
    precoCustoMedio: 6,
    precoVendaMedio: 15,
    estoqueMinimo: 10,
    estoqueMaximo: 40,
    skuPrefix: 'AGD',
    oemPattern: 'H2O-DESMIN-1L',
    imageUrl: AUTOMOTIVE_IMAGES.arrefecimento
  },
  {
    keywords: ['valvula termostatica', 'termostatica'],
    canonicalName: 'Válvula Termostática com Carcaça e Sensor',
    categoria: 'Arrefecimento',
    grupo: 'Wahler / MTE-Thomson / Magneti Marelli',
    unidade: 'UN',
    precoCustoMedio: 95,
    precoVendaMedio: 165,
    estoqueMinimo: 1,
    estoqueMaximo: 4,
    skuPrefix: 'VLV',
    oemPattern: 'OEM-032.121.111.CF',
    imageUrl: AUTOMOTIVE_IMAGES.arrefecimento
  },

  // --- ELÉTRICA & BATERIAS ---
  {
    keywords: ['bateria', 'bateria 60ah', 'bateria 50ah', 'bateria automotiva'],
    canonicalName: 'Bateria Automotiva Selada Livre de Manutenção 60Ah',
    categoria: 'Elétrica & Baterias',
    grupo: 'Moura / Heliar',
    unidade: 'UN',
    precoCustoMedio: 320,
    precoVendaMedio: 495,
    estoqueMinimo: 2,
    estoqueMaximo: 6,
    skuPrefix: 'BAT',
    oemPattern: 'M60GD-12V-60AH',
    imageUrl: AUTOMOTIVE_IMAGES.bateria,
    temVencimento: true
  },

  // --- ACESSÓRIOS & VISIBILIDADE ---
  {
    keywords: ['palheta', 'palhetas', 'limpador de para-brisa', 'palheta de silicone'],
    canonicalName: 'Par de Palhetas do Limpador de Para-brisa Flat Blade (Silicone)',
    categoria: 'Acessórios & Visibilidade',
    grupo: 'Bosch Aerotwin / Dyna',
    unidade: 'PAR',
    precoCustoMedio: 58,
    precoVendaMedio: 110,
    estoqueMinimo: 2,
    estoqueMaximo: 8,
    skuPrefix: 'PLH',
    oemPattern: 'AEROTWIN-24-16',
    imageUrl: AUTOMOTIVE_IMAGES.palhetas
  }
];

/**
 * Normaliza termos textuais removendo acentos, pontuação e espaços extras
 */
function cleanText(text: string = ''): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detecta o template automotivo ideal a partir do nome da peça
 */
export function matchAutomotiveTemplate(nomePeca: string): AutomotivePartTemplate | null {
  const normalized = cleanText(nomePeca);
  if (!normalized) return null;

  // 1. Match por palavras-chave exatas
  for (const t of AUTOMOTIVE_TEMPLATES) {
    for (const kw of t.keywords) {
      const cleanKw = cleanText(kw);
      if (normalized.includes(cleanKw) || cleanKw.includes(normalized)) {
        return t;
      }
    }
  }

  // 2. Match por tokens individuais significativos
  const tokens = normalized.split(' ').filter(t => t.length >= 4);
  for (const t of AUTOMOTIVE_TEMPLATES) {
    for (const kw of t.keywords) {
      const kwTokens = cleanText(kw).split(' ');
      const match = tokens.some(tok => kwTokens.includes(tok));
      if (match) {
        return t;
      }
    }
  }

  return null;
}

/**
 * Retorna a melhor imagem automotiva garantida para qualquer peça ou insumo
 */
export function getAutomotivePartImageUrl(nomePeca: string, categoria?: string): string {
  const template = matchAutomotiveTemplate(nomePeca);
  if (template?.imageUrl) {
    return template.imageUrl;
  }

  const catClean = cleanText(categoria || '');
  const nomeClean = cleanText(nomePeca);

  if (catClean.includes('freio') || nomeClean.includes('freio') || nomeClean.includes('disco') || nomeClean.includes('pastilha')) {
    return AUTOMOTIVE_IMAGES.freio;
  }
  if (catClean.includes('oleo') || catClean.includes('lubrificante') || nomeClean.includes('oleo') || nomeClean.includes('lubrificante')) {
    return AUTOMOTIVE_IMAGES.oleo;
  }
  if (catClean.includes('filtro') || nomeClean.includes('filtro')) {
    return AUTOMOTIVE_IMAGES.filtro;
  }
  if (catClean.includes('suspensao') || nomeClean.includes('suspensao') || nomeClean.includes('amortecedor') || nomeClean.includes('mola')) {
    return AUTOMOTIVE_IMAGES.suspensao;
  }
  if (catClean.includes('motor') || catClean.includes('sincronismo') || nomeClean.includes('correia') || nomeClean.includes('tensor')) {
    return AUTOMOTIVE_IMAGES.correia;
  }
  if (catClean.includes('ignicao') || catClean.includes('injecao') || nomeClean.includes('vela') || nomeClean.includes('bobina')) {
    return AUTOMOTIVE_IMAGES.ignicao;
  }
  if (catClean.includes('eletrica') || catClean.includes('bateria') || nomeClean.includes('bateria')) {
    return AUTOMOTIVE_IMAGES.bateria;
  }
  if (catClean.includes('arrefecimento') || nomeClean.includes('radiador') || nomeClean.includes('aditivo')) {
    return AUTOMOTIVE_IMAGES.arrefecimento;
  }
  if (catClean.includes('cambio') || catClean.includes('transmissao') || catClean.includes('embreagem') || nomeClean.includes('embreagem')) {
    return AUTOMOTIVE_IMAGES.embreagem;
  }
  if (catClean.includes('pneu') || nomeClean.includes('pneu') || nomeClean.includes('roda')) {
    return AUTOMOTIVE_IMAGES.pneus;
  }
  if (catClean.includes('palheta') || nomeClean.includes('limpador') || nomeClean.includes('palheta')) {
    return AUTOMOTIVE_IMAGES.palhetas;
  }

  return AUTOMOTIVE_IMAGES.oficina;
}

/**
 * Carlos IA Preenchimento Completo & Inteligente de Peças:
 * Gera ou completa TODOS os campos que faltam de forma profissional:
 * - Imagem de alta fidelidade
 * - SKU estruturado
 * - Código interno da peça
 * - Código OEM
 * - Categoria técnica precisa
 * - Grupo / Marca de 1ª Linha recomendada
 * - Unidade de medida automotiva correta (UN, LT, JG, PAR, KIT)
 * - Estoque mínimo e máximo recomendados
 * - Preço de Custo (Histórico real de compras/OS ou Média de mercado)
 * - Preço de Venda (Histórico real de OS ou Margem de oficina sobre custo)
 * - Fornecedor parceiro vinculado
 * - Controle de validade e vencimento
 */
export function enrichProductWithCarlosIA(
  input: {
    nome: string;
    precoCusto?: number;
    precoVenda?: number;
    categoria?: string;
    unidade?: string;
    grupo?: string;
    sku?: string;
    codigo?: string;
    oem?: string;
    imageUrl?: string;
    fornecedorId?: string;
  },
  data: MecanicaflowData,
  carro?: Carro | null
): Produto {
  const nomeLimpo = input.nome.trim();
  const template = matchAutomotiveTemplate(nomeLimpo);

  // 1. ANÁLISE HISTÓRICA PROFUNDA:
  // Verifica compras no estoque, pedidos de compra e ordens de serviço anteriores
  const histCompra = findLatestStockPurchasePrice(data, nomeLimpo);
  const histOS = findHistoricalPrice(data, {
    itemName: nomeLimpo,
    tipo: 'peca',
    carro
  });

  // Preço de Custo Inteligente:
  // 1º: Valor informado pelo usuário/cotação
  // 2º: Última compra real realizada no estoque
  // 3º: Custo registrado no histórico de OS da oficina
  // 4º: Custo médio de mercado Carlos IA para a peça
  // 5º: Fallback proporcional (65% do valor de venda)
  let precoCustoFinal = 0;
  if (input.precoCusto && input.precoCusto > 0) {
    precoCustoFinal = input.precoCusto;
  } else if (histCompra.hasPurchase && histCompra.valorCompra > 0) {
    precoCustoFinal = histCompra.valorCompra;
  } else if (histOS.hasHistoricalData && histOS.lastCostPrice && histOS.lastCostPrice > 0) {
    precoCustoFinal = histOS.lastCostPrice;
  } else if (template?.precoCustoMedio) {
    precoCustoFinal = template.precoCustoMedio;
  } else if (input.precoVenda && input.precoVenda > 0) {
    precoCustoFinal = Math.round(input.precoVenda * 0.65);
  } else {
    precoCustoFinal = 65;
  }

  // Preço de Venda Inteligente:
  // 1º: Valor de venda informado
  // 2º: Preço de venda praticado no histórico de OS
  // 3º: Preço médio de mercado do template
  // 4º: Margem padrão de autopeças da oficina (+55% sobre o custo)
  let precoVendaFinal = 0;
  if (input.precoVenda && input.precoVenda > 0) {
    precoVendaFinal = input.precoVenda;
  } else if (histOS.hasHistoricalData && histOS.lastSalePrice > 0) {
    precoVendaFinal = histOS.lastSalePrice;
  } else if (template?.precoVendaMedio) {
    precoVendaFinal = template.precoVendaMedio;
  } else {
    precoVendaFinal = Math.round(precoCustoFinal * 1.55);
  }

  // Categoria, Grupo (Marca) e Unidade
  const categoriaFinal = input.categoria || template?.categoria || 'Peças & Insumos';
  const grupoFinal = input.grupo || template?.grupo || '1ª Linha / Original OEM';
  
  let unidadeFinal = input.unidade || template?.unidade;
  if (!unidadeFinal) {
    const nLower = nomeLimpo.toLowerCase();
    if (nLower.includes('par')) unidadeFinal = 'PAR';
    else if (nLower.includes('jogo') || nLower.includes('jg')) unidadeFinal = 'JG';
    else if (nLower.includes('litro') || nLower.includes('oleo') || nLower.includes('aditivo') || nLower.includes('fluido')) unidadeFinal = 'LT';
    else if (nLower.includes('kit')) unidadeFinal = 'KIT';
    else unidadeFinal = 'UN';
  }

  // Imagem do Produto
  const imageFinal = input.imageUrl || getAutomotivePartImageUrl(nomeLimpo, categoriaFinal);

  // Geração de SKU, Código e OEM estruturados
  const hashNum = Math.floor(1000 + Math.random() * 9000);
  const prefix = template?.skuPrefix || 'PEC';
  const skuFinal = input.sku || `${prefix}-${hashNum}`;
  const codigoFinal = input.codigo || `${prefix.substring(0, 2)}${hashNum}`;
  const oemFinal = input.oem || template?.oemPattern || `OEM-${prefix}-${hashNum}`;

  // Fornecedor: Busca histórico de compra ou seleciona primeiro fornecedor de autopeças
  let fornecedorIdFinal = input.fornecedorId;
  if (!fornecedorIdFinal && histCompra.hasPurchase && histCompra.fornecedorId) {
    fornecedorIdFinal = histCompra.fornecedorId;
  }
  if (!fornecedorIdFinal && data.fornecedores && data.fornecedores.length > 0) {
    const fornAuto = data.fornecedores.find(f => f.segmento?.toLowerCase().includes('auto'));
    fornecedorIdFinal = fornAuto ? fornAuto.id : data.fornecedores[0].id;
  }

  // Validade
  const temVencimentoFinal = template?.temVencimento || (
    nomeLimpo.toLowerCase().includes('oleo') || 
    nomeLimpo.toLowerCase().includes('fluido') || 
    nomeLimpo.toLowerCase().includes('aditivo')
  );

  let dataVencimentoFinal: string | undefined = undefined;
  if (temVencimentoFinal) {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 3);
    dataVencimentoFinal = futureDate.toISOString().split('T')[0];
  }

  const estoqueMinimoFinal = template?.estoqueMinimo || (unidadeFinal === 'LT' ? 4 : (unidadeFinal === 'PAR' ? 1 : 2));
  const estoqueMaximoFinal = template?.estoqueMaximo || (unidadeFinal === 'LT' ? 24 : 10);

  return {
    id: crypto.randomUUID(),
    nome: nomeLimpo,
    sku: skuFinal,
    codigo: codigoFinal,
    oem: oemFinal,
    grupo: grupoFinal,
    categoria: categoriaFinal,
    unidade: unidadeFinal,
    estoque: 0,
    estoqueMinimo: estoqueMinimoFinal,
    estoqueMaximo: estoqueMaximoFinal,
    precoCusto: Number(precoCustoFinal.toFixed(2)),
    precoVenda: Number(precoVendaFinal.toFixed(2)),
    imageUrl: imageFinal,
    fornecedorId: fornecedorIdFinal,
    temVencimento: temVencimentoFinal,
    dataVencimento: dataVencimentoFinal,
    ativo: true
  };
}
