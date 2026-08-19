import type { CampanhaMarketing, AcaoCalendarioMarketing, LinkWhatsAppRastreavel, SugestaoIAMarketing } from '@/types/marketing';

// Dados iniciais limpos para testes reais
export const DEFAULT_CAMPANHAS_MARKETING: CampanhaMarketing[] = [];

export const DEFAULT_LINKS_MARKETING: LinkWhatsAppRastreavel[] = [];

export const DEFAULT_SUGESTOES_IA_MARKETING: SugestaoIAMarketing[] = [];

// Calendário Estratégico Anual para Oficinas Mecânicas (Guia de Sazonalidade)
export const CALENDARIO_MARKETING_ANUAL: AcaoCalendarioMarketing[] = [
  {
    id: 'cal-1',
    mes: 1,
    titulo: 'Pós-Férias & Volta às Aulas',
    descricao: 'Revisão pós-viagem de férias: pneus, alinhamento após estradas esburacadas e revisão de vans/carros para volta às aulas.',
    servicosFoco: ['Alinhamento 3D', 'Balanceamento', 'Suspensão', 'Freios'],
    publico: 'Famílias que viajaram e motoristas escolares',
    dicaEstrategica: 'Ofereça checagem gratuita de suspensão para atrair o cliente para o elevador.',
    status: 'concluido'
  },
  {
    id: 'cal-2',
    mes: 2,
    titulo: 'Operação Carnaval Seguro',
    descricao: 'Check-up expresso para quem vai pegar estrada no feriado de Carnaval: freios, correias, arrefecimento e palhetas.',
    servicosFoco: ['Freios e Fluidos', 'Sistema de Arrefecimento', 'Bateria e Alternador', 'Lâmpadas'],
    publico: 'Motoristas que vão viajar no feriado prolongado',
    dicaEstrategica: 'Dispare WhatsApp 10 dias antes do feriado com urgência de revisão preventiva.',
    status: 'concluido'
  },
  {
    id: 'cal-3',
    mes: 3,
    titulo: 'Mês da Mulher no Trânsito',
    descricao: 'Campanha de empoderamento e transparência técnica sem jargões para o público feminino, com foco em segurança.',
    servicosFoco: ['Check-up Geral Transparente', 'Troca de Óleo', 'Freios', 'Ar Condicionado'],
    publico: 'Mulheres motoristas e gestoras da família',
    dicaEstrategica: 'Destaque atendimento respeitoso, explicações claras e ambiente acolhedor.',
    status: 'concluido'
  },
  {
    id: 'cal-4',
    mes: 4,
    titulo: 'Outono & Troca de Óleo Preventiva',
    descricao: 'Mudança de estação e preparação para temperaturas mais baixas: verificação de partida a frio, óleo e bateria.',
    servicosFoco: ['Troca de Óleo e Filtros', 'Sistema de Injeção Eletrônica', 'Velas e Cabos'],
    publico: 'Clientes da base sem visita há mais de 4 meses',
    dicaEstrategica: 'Faça reativação ativa via WhatsApp com cupom de mão de obra para troca de filtros.',
    status: 'concluido'
  },
  {
    id: 'cal-5',
    mes: 5,
    titulo: 'Mês das Mães & Maio Amarelo',
    descricao: 'Mês da segurança no trânsito (Maio Amarelo) e carinho com o carro da família no Dia das Mães.',
    servicosFoco: ['Itens de Segurança Ativa (Freios, Pneus, Suspensão)', 'Cintos e Iluminação'],
    publico: 'Mães e famílias que priorizam segurança dos filhos',
    dicaEstrategica: 'Associe sua oficina ao movimento oficial de prevenção de acidentes.',
    status: 'concluido'
  },
  {
    id: 'cal-6',
    mes: 6,
    titulo: 'Pré-Férias de Inverno',
    descricao: 'Aquecimento para as viagens de julho: revisão completa de motor, arrefecimento e suspensão para serras e rodovias.',
    servicosFoco: ['Suspensão Completa', 'Aditivo de Radiador', 'Geometria e Pneus'],
    publico: 'Famílias com viagens programadas para julho',
    dicaEstrategica: 'Crie pacote "Viagem Sem Imprevistos" com brinde de check-up de 30 itens.',
    status: 'concluido'
  },
  {
    id: 'cal-7',
    mes: 7,
    titulo: 'Mega Revisão de Férias de Julho',
    descricao: 'Pico de procura para viagens de inverno. Foco em atendimento ágil para manutenções de última hora.',
    servicosFoco: ['Freios Urgentes', 'Troca de Correia Dentada', 'Arrefecimento e Aquecimento'],
    publico: 'Viajantes de lazer e frotistas regionais',
    dicaEstrategica: 'Anuncie no Meta Ads com botão direto no WhatsApp: "Sua viagem começa na revisão".',
    status: 'concluido'
  },
  {
    id: 'cal-8',
    mes: 8,
    titulo: 'Mês dos Pais & Carro em Dia',
    descricao: 'Homenagem aos pais com pacotes de cuidado automotivo: combo de alinhamento, balanceamento e estética mecânica.',
    servicosFoco: ['Combo 3D (Alinhamento + Balanceamento)', 'Higienização de Motor', 'Revisão Geral'],
    publico: 'Filhos presenteando pais e homens apaixonados por carros',
    dicaEstrategica: 'Crie um "Voucher Presente para o Carro do Pai" para comprar online ou na recepção.',
    status: 'em_andamento'
  },
  {
    id: 'cal-9',
    mes: 9,
    titulo: 'Primavera & Climatização Automotiva',
    descricao: 'Com a subida dos termômetros, antecipe a campanha de ar condicionado antes da alta estação.',
    servicosFoco: ['Higienização de Ar Condicionado (Ozônio)', 'Recarga de Gás R134a', 'Filtro de Cabine'],
    publico: 'Motoristas urbanos, frotas e aplicativos',
    dicaEstrategica: 'Mostre fotos do filtro de cabine sujo para conscientizar sobre saúde respiratória.',
    status: 'sugerido'
  },
  {
    id: 'cal-10',
    mes: 10,
    titulo: 'Outubro Rosa & Semana do Saco Cheio',
    descricao: 'Campanha de apoio à saúde da mulher e preparação veicular para feriados prolongados de outubro.',
    servicosFoco: ['Check-up Geral', 'Troca de Óleo', 'Freios e Pneus'],
    publico: 'Público geral e condutoras',
    dicaEstrategica: 'Ofereça 10% de desconto na mão de obra com parte revertida para campanhas locais.',
    status: 'sugerido'
  },
  {
    id: 'cal-11',
    mes: 11,
    titulo: 'Black Friday Automotiva & Black November',
    descricao: 'Mês de grandes compras: ofertas reais em pacotes de manutenção, pneus e serviços preventivos.',
    servicosFoco: ['Combos de Troca de Óleo + Filtros', 'Alinhamento 3D + Balanceamento', 'Amortecedores'],
    publico: 'Clientes que buscam economia planejada para o fim de ano',
    dicaEstrategica: 'Crie ofertas relâmpago de terça a quinta-feira para preencher dias de menor movimento.',
    status: 'sugerido'
  },
  {
    id: 'cal-12',
    mes: 12,
    titulo: 'Operação Fim de Ano & Verão Seguro',
    descricao: 'O maior movimento do ano: revisão geral de fim de ano, Natal e Réveillon. Agenda 100% cheia.',
    servicosFoco: ['Revisão Geral de Viagem', 'Arrefecimento', 'Freios', 'Ar Condicionado', 'Suspensão'],
    publico: 'Todos os clientes da base para viagens de praia e interior',
    dicaEstrategica: 'Abra agenda antecipada em novembro com incentivo para não deixar para a última semana.',
    status: 'sugerido'
  }
];
