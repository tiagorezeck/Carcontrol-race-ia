import { CometVehicle, CometBox, CometMechanic, CometMission, TelemetryEvent } from '@/types/cometRace';

export const INITIAL_VEHICLES: CometVehicle[] = [
  {
    id: 'v1',
    osNumber: '8841',
    placa: 'GT3-2026',
    modelo: 'Ferrari 296 GT3 EVO',
    categoria: 'SUPERCAR',
    cliente: 'Scuderia Modena',
    mecanicoId: 'm1',
    mecanicoNome: 'Carlos Silva',
    stage: 'execucao',
    boxSlot: 'box-01',
    progress: 75,
    tempoMinutos: 110,
    statusTexto: 'Montagem de Turbocompressor',
    corCarro: '#ef4444', // Vermelho Ferrari
    entrandoTimestamp: '14:10'
  },
  {
    id: 'v2',
    osNumber: '8842',
    placa: 'RCE-911',
    modelo: 'Porsche 911 GT3 R',
    categoria: 'GT3',
    cliente: 'Weissach Motorsport',
    mecanicoId: 'm2',
    mecanicoNome: 'Pedro Santos',
    stage: 'execucao',
    boxSlot: 'box-02',
    progress: 50,
    tempoMinutos: 85,
    statusTexto: 'Ajuste de Suspensão & Cambagem',
    corCarro: '#3b82f6', // Azul Porsche
    entrandoTimestamp: '14:25'
  },
  {
    id: 'v3',
    osNumber: '8843',
    placa: 'ABC-1234',
    modelo: 'Toyota Hilux GR-Sport',
    categoria: 'RALLY',
    cliente: 'Fazenda Santa Luzia',
    mecanicoId: 'm3',
    mecanicoNome: 'João Oliveira',
    stage: 'entrada',
    progress: 25,
    tempoMinutos: 15,
    statusTexto: 'Check-in e Triagem Inicial',
    corCarro: '#06b6d4', // Cyan
    entrandoTimestamp: '15:42'
  },
  {
    id: 'v4',
    osNumber: '8844',
    placa: 'BMW-330I',
    modelo: 'BMW 330i M Sport',
    categoria: 'SEDAN',
    cliente: 'Dr. Roberto Mendes',
    stage: 'orcamento',
    progress: 35,
    tempoMinutos: 40,
    statusTexto: 'Aguardando Aprovação do Cliente',
    corCarro: '#eab308', // Amarelo
    entrandoTimestamp: '15:10'
  },
  {
    id: 'v5',
    osNumber: '8845',
    placa: 'MCL-720S',
    modelo: 'McLaren 720S GT3 EVO',
    categoria: 'SUPERCAR',
    cliente: 'Woking Racing Club',
    stage: 'standby',
    progress: 40,
    tempoMinutos: 160,
    statusTexto: 'Esperando Peça de Reposição (Injeção)',
    corCarro: '#f97316', // Laranja McLaren
    entrandoTimestamp: '12:30'
  },
  {
    id: 'v6',
    osNumber: '8846',
    placa: 'AUD-8800',
    modelo: 'Audi R8 LMS GT4',
    categoria: 'GT3',
    cliente: 'Ingolstadt Team',
    mecanicoId: 'm3',
    mecanicoNome: 'João Oliveira',
    stage: 'finalizacao',
    progress: 88,
    tempoMinutos: 190,
    statusTexto: 'Lavagem Detalhada & Teste de Pista',
    corCarro: '#10b981', // Verde
    entrandoTimestamp: '11:45'
  },
  {
    id: 'v7',
    osNumber: '8848',
    placa: 'POD-0001',
    modelo: 'Chevrolet Camaro SS Track',
    categoria: 'SEDAN',
    cliente: 'Marcos Vinicius',
    mecanicoId: 'm1',
    mecanicoNome: 'Carlos Silva',
    stage: 'podio',
    progress: 100,
    tempoMinutos: 210,
    statusTexto: 'Entregue ao Cliente (Pódio 🏆)',
    corCarro: '#eab308',
    entrandoTimestamp: '09:15'
  }
];

export const INITIAL_BOXES: CometBox[] = [
  {
    id: 'box-01',
    nome: 'BOX 01 - Performance',
    especialidade: 'Motor & Remap GT3',
    mecanicoPadrao: 'Carlos Silva',
    mecanicoNivel: 'Especialista (Nv.18)',
    veiculoAtualId: 'v1'
  },
  {
    id: 'box-02',
    nome: 'BOX 02 - Suspensão',
    especialidade: 'Suspensão & Freios High-End',
    mecanicoPadrao: 'Pedro Santos',
    mecanicoNivel: 'Mecânico (Nv.14)',
    veiculoAtualId: 'v2'
  },
  {
    id: 'box-03',
    nome: 'BOX 03 - Diagnóstico',
    especialidade: 'Injeção & Telemetria',
    mecanicoPadrao: 'João Oliveira',
    mecanicoNivel: 'Auxiliar (Nv.9)',
    veiculoAtualId: undefined
  }
];

export const INITIAL_MECHANICS: CometMechanic[] = [
  {
    id: 'm1',
    nome: 'Carlos Silva',
    cargo: 'Especialista',
    nivel: 18,
    pontos: 2310,
    pontosGanhosHoje: 120,
    xpAtual: 4200,
    xpProximoNivel: 5000,
    posicaoRanking: 1,
    medalha: 'ouro',
    badgeTexto: 'Diagnóstico Ninja • Qualidade Máxima',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'
  },
  {
    id: 'm2',
    nome: 'Pedro Santos',
    cargo: 'Mecânico',
    nivel: 14,
    pontos: 2260,
    pontosGanhosHoje: 85,
    xpAtual: 2900,
    xpProximoNivel: 3500,
    posicaoRanking: 2,
    medalha: 'prata',
    badgeTexto: 'Mestre dos Boxes',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200'
  },
  {
    id: 'm3',
    nome: 'João Oliveira',
    cargo: 'Auxiliar',
    nivel: 9,
    pontos: 2190,
    pontosGanhosHoje: 50,
    xpAtual: 1800,
    xpProximoNivel: 2500,
    posicaoRanking: 3,
    medalha: 'bronze',
    badgeTexto: 'Velocista',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=200'
  }
];

export const INITIAL_MISSIONS: CometMission[] = [
  {
    id: 'm-1',
    titulo: 'Concluir 5 Diagnósticos Rápidos',
    tipo: 'Daily',
    recompensaXp: 150,
    recompensaPts: 200,
    progressoAtual: 3,
    progressoTotal: 5,
    concluida: false
  },
  {
    id: 'm-2',
    titulo: 'Realizar 8 Entregas sem Atraso',
    tipo: 'Daily',
    recompensaXp: 250,
    recompensaPts: 350,
    progressoAtual: 6,
    progressoTotal: 8,
    concluida: false
  },
  {
    id: 'm-3',
    titulo: 'Manter Zero Carros com Garantia',
    tipo: 'Daily',
    recompensaXp: 300,
    recompensaPts: 400,
    progressoAtual: 1,
    progressoTotal: 1,
    concluida: true
  },
  {
    id: 'm-4',
    titulo: 'Atribuir 3 Veículos ao Box 01',
    tipo: 'Daily',
    recompensaXp: 200,
    recompensaPts: 250,
    progressoAtual: 1,
    progressoTotal: 3,
    concluida: false
  },
  {
    id: 'm-5',
    titulo: 'Aprovar 4 Orçamentos no mesmo dia',
    tipo: 'Daily',
    recompensaXp: 180,
    recompensaPts: 220,
    progressoAtual: 2,
    progressoTotal: 4,
    concluida: false
  }
];

export const INITIAL_TELEMETRY: TelemetryEvent[] = [
  {
    id: 't-1',
    hora: '15:58',
    tipo: 'radio',
    titulo: 'RÁDIO DA CENTRAL DE CORRIDA (IA NARRATORA)',
    descricao: 'Rádio Pit Wall: Veículo [ABC-1234] deu entrada pelo portão. Triagem liberada.'
  },
  {
    id: 't-2',
    hora: '15:50',
    tipo: 'orcamento',
    titulo: 'Orçamento Enviado',
    descricao: 'BMW 330i [BMW-330I] aguardando autorização do cliente.',
    veiculoPlaca: 'BMW-330I'
  },
  {
    id: 't-3',
    hora: '15:45',
    tipo: 'box',
    titulo: 'Box Ocupado',
    descricao: 'Carlos Silva iniciou execução no BOX 01 com a Ferrari 296 GT3.',
    veiculoPlaca: 'GT3-2026'
  },
  {
    id: 't-4',
    hora: '15:42',
    tipo: 'checkin',
    titulo: 'Check-in Concluído',
    descricao: 'Toyota Hilux [ABC-1234] deu entrada no circuito.',
    veiculoPlaca: 'ABC-1234'
  }
];

// Sound Synthesizer via Web Audio API for Pit Wall sound effects
export function playPitWallBeep(soundEnabled: boolean = true) {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch (err) {
    console.warn('Audio play failed', err);
  }
}
