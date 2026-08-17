import { MecanicaflowData, OrdemServico, Carro, Cliente, Usuario } from '@/types/mecanicaflow';
import { CometVehicle, VehicleStage, CometMechanic } from '@/types/cometRace';

// Mapping between Comet Race Control stages and MecanicaFlow workflow status IDs
export const STAGE_TO_WORKFLOW_MAP: Record<string, string> = {
  entrada: 'wf_checkin',
  diagnostico: 'wf_diagnostico',
  orcamento: 'wf_orcamento',
  execucao: 'wf_execucao',
  standby: 'wf_execucao', // com bloqueio ativo
  finalizacao: 'wf_testes',
  podio: 'wf_finalizado',
  wf_agendamento: 'wf_agendamento',
  wf_checkin: 'wf_checkin',
  wf_diagnostico: 'wf_diagnostico',
  wf_orcamento: 'wf_orcamento',
  wf_liberado: 'wf_liberado',
  wf_execucao: 'wf_execucao',
  wf_testes: 'wf_testes',
  wf_finalizado: 'wf_finalizado'
};

export const WORKFLOW_TO_STAGE_MAP: Record<string, VehicleStage> = {
  wf_agendamento: 'wf_agendamento',
  wf_checkin: 'wf_checkin',
  wf_diagnostico: 'wf_diagnostico',
  wf_orcamento: 'wf_orcamento',
  wf_liberado: 'wf_liberado',
  wf_execucao: 'wf_execucao',
  wf_testes: 'wf_testes',
  wf_finalizado: 'wf_finalizado',
  st6: 'wf_finalizado',
  wf_cancelado: 'standby'
};

const CAR_COLORS = [
  '#ef4444', // Vermelho Ferrari
  '#3b82f6', // Azul Porsche
  '#06b6d4', // Cyan
  '#eab308', // Amarelo
  '#f97316', // Laranja McLaren
  '#10b981', // Verde
  '#8b5cf6', // Roxo
  '#ec4899'  // Rosa
];

export function parseCarColorToHex(colorName?: any, fallbackIndex: number = 0): string {
  if (!colorName || typeof colorName !== 'string') {
    return CAR_COLORS[fallbackIndex % CAR_COLORS.length];
  }
  
  const trimmed = colorName.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('rgb')) {
    return trimmed;
  }

  const normalized = trimmed.toLowerCase();
  
  if (normalized.includes('preto') || normalized.includes('preta') || normalized.includes('black') || normalized.includes('escuro')) {
    return '#27272a';
  }
  if (normalized.includes('branco') || normalized.includes('branca') || normalized.includes('white') || normalized.includes('perola') || normalized.includes('pérola')) {
    return '#f8fafc';
  }
  if (normalized.includes('vermelh') || normalized.includes('red') || normalized.includes('vinho') || normalized.includes('bordo')) {
    return '#dc2626';
  }
  if (normalized.includes('azul') || normalized.includes('blue') || normalized.includes('marinho')) {
    return '#2563eb';
  }
  if (normalized.includes('amarel') || normalized.includes('yellow') || normalized.includes('dourad') || normalized.includes('gold')) {
    return '#eab308';
  }
  if (normalized.includes('verd') || normalized.includes('green') || normalized.includes('lima')) {
    return '#16a34a';
  }
  if (normalized.includes('cinza') || normalized.includes('prata') || normalized.includes('silver') || normalized.includes('gray') || normalized.includes('grey') || normalized.includes('chumbo')) {
    return '#94a3b8';
  }
  if (normalized.includes('laranj') || normalized.includes('orange')) {
    return '#f97316';
  }
  if (normalized.includes('rox') || normalized.includes('purp') || normalized.includes('violet')) {
    return '#9333ea';
  }
  if (normalized.includes('ros') || normalized.includes('pink')) {
    return '#ec4899';
  }
  if (normalized.includes('marrom') || normalized.includes('brown') || normalized.includes('bege') || normalized.includes('bronze')) {
    return '#78350f';
  }

  return CAR_COLORS[fallbackIndex % CAR_COLORS.length];
}

export function getCarColor(index: number): string {
  return CAR_COLORS[index % CAR_COLORS.length];
}

/**
 * Converts real system data (MecanicaflowData) to CometVehicle[]
 */
export function convertAppOSToCometVehicles(data: MecanicaflowData): CometVehicle[] {
  if (!data || !data.ordensServico) return [];

  return data.ordensServico.map((os, idx) => {
    const carro = (data.carros || []).find(c => c.id === os.carroId);
    const cliente = (data.clientes || []).find(cl => cl.id === os.clienteId);
    const mecanico = (data.usuarios || []).find(u => u.id === os.mecanicoId);

    // Stage determination
    let stage: VehicleStage = os.statusId || 'wf_checkin';
    const hasUnresolvedBlock = os.bloqueios && os.bloqueios.some(b => !b.resolvido);
    if (hasUnresolvedBlock) {
      stage = 'standby';
    }

    // Calculate progress
    let progress = 10;
    if (stage === 'wf_agendamento') progress = 10;
    else if (stage === 'wf_checkin' || stage === 'entrada') progress = 20;
    else if (stage === 'wf_diagnostico' || stage === 'diagnostico') progress = 35;
    else if (stage === 'wf_orcamento' || stage === 'orcamento') progress = 50;
    else if (stage === 'wf_liberado') progress = 65;
    else if (stage === 'wf_execucao' || stage === 'execucao') progress = 80;
    else if (stage === 'standby') progress = 40;
    else if (stage === 'wf_testes' || stage === 'finalizacao') progress = 90;
    else if (stage === 'wf_finalizado' || stage === 'podio') progress = 100;

    // Calculate percentage if items have tasks
    if (os.itens && os.itens.length > 0) {
      let totalTasks = 0;
      let completedTasks = 0;
      os.itens.forEach(item => {
        if (item.tasks) {
          totalTasks += item.tasks.length;
          completedTasks += item.tasks.filter(t => t.completed).length;
        }
      });
      if (totalTasks > 0) {
        progress = Math.round((completedTasks / totalTasks) * 100);
      }
    }

    const placa = carro?.placa || `OS-${String(os.numero).padStart(4, '0')}`;
    const modelo = carro ? `${carro.marca} ${carro.modelo}`.trim() : 'Veículo em Manutenção';
    const clienteNome = cliente?.nome || 'Cliente Cadastrado';
    const osNumber = String(os.numero).padStart(4, '0');
    const statusTexto = os.descricaoDiagnostico || (os.itens && os.itens[0]?.descricao) || 'Em andamento na oficina';

    const assignedBox = os.boxSlot as ('box-01' | 'box-02' | 'box-03') | undefined;
    const fallbackBox = (idx % 3 === 0) ? 'box-01' : (idx % 3 === 1) ? 'box-02' : 'box-03';
    const boxSlot = assignedBox || fallbackBox;

    // Farol (Semáforo) rule:
    // In Proposta (wf_diagnostico, wf_orcamento, wf_liberado):
    // wf_liberado or aprovadoPeloCliente = GREEN 🟢
    // wf_diagnostico / wf_orcamento = RED 🔴
    const isLiberado = stage === 'wf_liberado' || stage === 'wf_execucao' || stage === 'wf_testes' || stage === 'wf_finalizado' || Boolean(os.aprovadoPeloCliente);
    const semaphoro: 'red' | 'green' = isLiberado ? 'green' : 'red';

    // Extract time from description or generate formatted appointment time
    let entrandoTimestamp = '09:00';
    let dataHora = '';
    
    if (os.dataAgendamento) {
      const d = new Date(os.dataAgendamento);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        dataHora = `${dia}/${mes} ${hora}`;
        entrandoTimestamp = hora;
      }
    }
    
    if (!dataHora && os.dataCriacao) {
      const d = new Date(os.dataCriacao);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        dataHora = `${dia}/${mes} ${hora}`;
        entrandoTimestamp = hora;
      }
    }

    if (!dataHora) {
      if (os.descricaoDiagnostico && os.descricaoDiagnostico.includes('Agendado para ')) {
        const match = os.descricaoDiagnostico.match(/\d{2}:\d{2}/);
        if (match) entrandoTimestamp = match[0];
      }
      const today = new Date();
      const dia = String(today.getDate()).padStart(2, '0');
      const mes = String(today.getMonth() + 1).padStart(2, '0');
      dataHora = `${dia}/${mes} ${entrandoTimestamp}`;
    }

    const createdTime = os.dataCriacao ? new Date(os.dataCriacao).getTime() : 0;
    const elapsedMinutes = (createdTime > 0 && !isNaN(createdTime))
      ? Math.max(10, Math.floor((Date.now() - createdTime) / (1000 * 60)))
      : ((idx * 19 + 25) % 110 + 20);
    const tempoMinutos = (os.tempoDecorrido && os.tempoDecorrido > 0) ? os.tempoDecorrido : elapsedMinutes;

    return {
      id: os.id,
      osNumber,
      placa,
      modelo,
      categoria: carro?.ano ? (carro.ano >= 2022 ? 'HIGH-END' : 'GT3') : 'PERFORMANCE',
      cliente: clienteNome,
      mecanicoId: os.mecanicoId,
      mecanicoNome: mecanico?.nome || 'Não atribuído',
      stage,
      boxSlot: stage === 'execucao' || stage === 'wf_execucao' ? boxSlot : undefined,
      progress,
      tempoMinutos,
      statusTexto,
      corCarro: parseCarColorToHex(carro?.cor, idx),
      entrandoTimestamp,
      dataHora,
      dataAgendamentoFormatada: dataHora,
      isLiberado,
      semaphoro
    };
  });
}

/**
 * Converts system usuarios to CometMechanic[]
 */
export function convertAppUsuariosToMechanics(usuarios: Usuario[]): CometMechanic[] {
  const mecs = usuarios.filter(u => u.perfil === 'mecanico' || u.perfil === 'admin' || u.perfil === 'gerente');
  
  if (mecs.length === 0) {
    return [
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
  }

  return mecs.map((m, idx) => ({
    id: m.id,
    nome: m.nome,
    cargo: m.especialidade || (m.perfil === 'admin' ? 'Chefe de Equipe' : 'Mecânico'),
    nivel: 10 + (idx * 3),
    pontos: 2000 + (idx * 150),
    pontosGanhosHoje: 50 + (idx * 20),
    xpAtual: 2500 + (idx * 500),
    xpProximoNivel: 3500 + (idx * 500),
    posicaoRanking: idx + 1,
    medalha: idx === 0 ? 'ouro' : idx === 1 ? 'prata' : idx === 2 ? 'bronze' : undefined,
    badgeTexto: m.especialidade || 'Mecânico de Performance',
    avatarUrl: m.fotoUrl || `https://images.unsplash.com/photo-${1534528741775 + idx * 1000}?auto=format&fit=crop&q=80&w=200`
  }));
}

/**
 * Seed initial sample OS data if data.ordensServico is currently empty
 */
export function seedSampleDataIfEmpty(data: MecanicaflowData): MecanicaflowData {
  if (data.ordensServico && data.ordensServico.length > 0) {
    return data;
  }

  const sampleClientes: Cliente[] = [
    { id: 'cli-1', nome: 'Scuderia Modena', telefone: '(24) 99881-2233', criadoEm: new Date().toISOString() },
    { id: 'cli-2', nome: 'Weissach Motorsport', telefone: '(24) 99772-3344', criadoEm: new Date().toISOString() },
    { id: 'cli-3', nome: 'Fazenda Santa Luzia', telefone: '(24) 99663-4455', criadoEm: new Date().toISOString() },
    { id: 'cli-4', nome: 'Dr. Roberto Mendes', telefone: '(24) 99554-5566', criadoEm: new Date().toISOString() },
    { id: 'cli-5', nome: 'Woking Racing Club', telefone: '(24) 99445-6677', criadoEm: new Date().toISOString() },
    { id: 'cli-6', nome: 'Ingolstadt Team', telefone: '(24) 99336-7788', criadoEm: new Date().toISOString() },
    { id: 'cli-7', nome: 'Marcos Vinicius', telefone: '(24) 99227-8899', criadoEm: new Date().toISOString() }
  ];

  const sampleCarros: Carro[] = [
    { id: 'car-1', clienteId: 'cli-1', placa: 'GT3-2026', marca: 'Ferrari', modelo: '296 GT3 EVO', ano: 2024, cor: 'Vermelho', km: 12500 },
    { id: 'car-2', clienteId: 'cli-2', placa: 'RCE-911', marca: 'Porsche', modelo: '911 GT3 R', ano: 2023, cor: 'Azul', km: 24000 },
    { id: 'car-3', clienteId: 'cli-3', placa: 'ABC-1234', marca: 'Toyota', modelo: 'Hilux GR-Sport', ano: 2022, cor: 'Branco', km: 45000 },
    { id: 'car-4', clienteId: 'cli-4', placa: 'BMW-330I', marca: 'BMW', modelo: '330i M Sport', ano: 2021, cor: 'Preto', km: 58000 },
    { id: 'car-5', clienteId: 'cli-5', placa: 'MCL-720S', marca: 'McLaren', modelo: '720S GT3 EVO', ano: 2023, cor: 'Laranja', km: 18000 },
    { id: 'car-6', clienteId: 'cli-6', placa: 'AUD-8800', marca: 'Audi', modelo: 'R8 LMS GT4', ano: 2022, cor: 'Cinza', km: 31000 },
    { id: 'car-7', clienteId: 'cli-7', placa: 'POD-0001', marca: 'Chevrolet', modelo: 'Camaro SS Track', ano: 2020, cor: 'Amarelo', km: 67000 }
  ];

  const now = new Date().toISOString();

  const sampleOSs: OrdemServico[] = [
    {
      id: 'os-8839',
      numero: 8839,
      checkInId: 'chk-0a',
      carroId: 'car-2',
      clienteId: 'cli-2',
      statusId: 'wf_agendamento',
      aprovadoPeloCliente: false,
      dataCriacao: now,
      tempoDecorrido: 0,
      timerAtivo: false,
      descricaoDiagnostico: 'Agendado para 09:30 - Troca de Pastilhas Carbono-Cerâmica',
      itens: [
        {
          id: 'it-0a',
          descricao: 'Revisão Sistemática Agendada',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 890
        }
      ]
    },
    {
      id: 'os-8840',
      numero: 8840,
      checkInId: 'chk-0b',
      carroId: 'car-5',
      clienteId: 'cli-5',
      statusId: 'wf_agendamento',
      aprovadoPeloCliente: false,
      dataCriacao: now,
      tempoDecorrido: 0,
      timerAtivo: false,
      descricaoDiagnostico: 'Agendado para 14:00 - Calibração de Mapa Telemetria',
      itens: [
        {
          id: 'it-0b',
          descricao: 'Mapeamento de Injeção Eletrônica',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 1200
        }
      ]
    },
    {
      id: 'os-8841',
      numero: 8841,
      checkInId: 'chk-1',
      carroId: 'car-1',
      clienteId: 'cli-1',
      statusId: 'wf_execucao',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 110,
      timerAtivo: true,
      descricaoDiagnostico: 'Montagem de Turbocompressor e Calibração de Injeção',
      itens: [
        {
          id: 'it-1',
          descricao: 'Instalação Kit Turbocompressor',
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: 3500,
          tasks: [
            { id: 'tk-1', label: 'Desmontagem coletor original', completed: true },
            { id: 'tk-2', label: 'Fixação da turbina GT3', completed: true },
            { id: 'tk-3', label: 'Passagem do scanner de injeção', completed: false }
          ]
        }
      ]
    },
    {
      id: 'os-8842',
      numero: 8842,
      checkInId: 'chk-2',
      carroId: 'car-2',
      clienteId: 'cli-2',
      statusId: 'wf_execucao',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 85,
      timerAtivo: true,
      descricaoDiagnostico: 'Ajuste de Suspensão & Cambagem Eletrônica',
      itens: [
        {
          id: 'it-2',
          descricao: 'Alinhamento 3D e Cambagem Esportiva',
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: 1200,
          tasks: [
            { id: 'tk-4', label: 'Inspeção de buchas e pivôs', completed: true },
            { id: 'tk-5', label: 'Regulagem da altura dos amortecedores', completed: false }
          ]
        }
      ]
    },
    {
      id: 'os-8843',
      numero: 8843,
      checkInId: 'chk-3',
      carroId: 'car-3',
      clienteId: 'cli-3',
      statusId: 'wf_checkin',
      aprovadoPeloCliente: false,
      dataCriacao: now,
      tempoDecorrido: 15,
      timerAtivo: false,
      descricaoDiagnostico: 'Check-in e Triagem Inicial na Recepção',
      itens: [
        {
          id: 'it-3',
          descricao: 'Troca de Óleo e Filtro de Combustível',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 650
        }
      ]
    },
    {
      id: 'os-8844',
      numero: 8844,
      checkInId: 'chk-4',
      carroId: 'car-4',
      clienteId: 'cli-4',
      statusId: 'wf_orcamento',
      aprovadoPeloCliente: false,
      dataCriacao: now,
      tempoDecorrido: 40,
      timerAtivo: false,
      descricaoDiagnostico: 'Aguardando Aprovação do Cliente (Orçamento enviado por WhatsApp)',
      itens: [
        {
          id: 'it-4',
          descricao: 'Revisão do Sistema de Freios Brembo',
          tipo: 'peca',
          quantidade: 2,
          valorUnitario: 2800
        }
      ]
    },
    {
      id: 'os-8845',
      numero: 8845,
      checkInId: 'chk-5',
      carroId: 'car-5',
      clienteId: 'cli-5',
      statusId: 'wf_execucao',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 160,
      timerAtivo: false,
      descricaoDiagnostico: 'Esperando Peça de Reposição (Bicos Injetores)',
      bloqueios: [
        {
          id: 'bl-1',
          categoria: 'falta_peca',
          descricao: 'Aguardando entrega de Bico Injetor de Alta Pressão',
          dataInicio: now,
          resolvido: false
        }
      ],
      itens: [
        {
          id: 'it-5',
          descricao: 'Substituição de Bicos Injetores High-Flow',
          tipo: 'peca',
          quantidade: 4,
          valorUnitario: 1800
        }
      ]
    },
    {
      id: 'os-8846',
      numero: 8846,
      checkInId: 'chk-6',
      carroId: 'car-6',
      clienteId: 'cli-6',
      statusId: 'wf_testes',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 190,
      timerAtivo: false,
      descricaoDiagnostico: 'Lavagem Detalhada & Teste Dinâmico de Pista',
      itens: [
        {
          id: 'it-6',
          descricao: 'Higienização e Teste de Pista',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 450
        }
      ]
    },
    {
      id: 'os-8848',
      numero: 8848,
      checkInId: 'chk-7',
      carroId: 'car-7',
      clienteId: 'cli-7',
      mecanicoId: 'usr-1',
      statusId: 'wf_finalizado',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 45,
      timerAtivo: false,
      descricaoDiagnostico: 'Serviço concluído com velocidade recorde e sem retrabalhos! (Ouro 🥇)',
      itens: [
        {
          id: 'it-7',
          descricao: 'Troca de Pastilhas e Fluido de Freio Motul',
          tipo: 'servico_terceiro',
          quantidade: 1,
          valorUnitario: 950
        }
      ]
    },
    {
      id: 'os-8849',
      numero: 8849,
      checkInId: 'chk-8',
      carroId: 'car-2',
      clienteId: 'cli-2',
      mecanicoId: 'usr-2',
      statusId: 'wf_finalizado',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 95,
      timerAtivo: false,
      descricaoDiagnostico: 'Ajuste de Câmbio GT3 e Óleo de Transmissão com pequeno imprevisto de junta. (Prata 🥈)',
      itens: [
        {
          id: 'it-8',
          descricao: 'Revisão de Transmissão Sequencial',
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: 1800
        }
      ]
    },
    {
      id: 'os-8850',
      numero: 8850,
      checkInId: 'chk-9',
      carroId: 'car-4',
      clienteId: 'cli-4',
      mecanicoId: 'usr-3',
      statusId: 'wf_finalizado',
      aprovadoPeloCliente: true,
      dataCriacao: now,
      tempoDecorrido: 220,
      timerAtivo: false,
      descricaoDiagnostico: 'Carro problemático: retido no Stand By por falta de Chicote Eletrônico ECU. (Bronze 🥉)',
      hasRetrabalho: true,
      itens: [
        {
          id: 'it-9',
          descricao: 'Substituição de Chicote e Programação ECU',
          tipo: 'mao_de_obra',
          quantidade: 1,
          valorUnitario: 3200
        }
      ]
    }
  ];

  const todayStr = new Date().toISOString().split('T')[0];

  const sampleCompromissos = [
    {
      id: 'cmp-1',
      titulo: 'Revisão Pré-Pista - Porsche 911 GT3',
      descricao: 'Cliente trará o veículo às 15:30 para alinhamento e troca de pastilhas',
      dataHora: `${todayStr}T15:30:00`,
      tipo: 'revisao',
      status: 'agendado',
      clienteId: 'cli-2',
      carroId: 'car-2'
    },
    {
      id: 'cmp-2',
      titulo: 'Instalação de Kit Telemetria',
      descricao: 'Agendado para o horário das 16:00',
      dataHora: `${todayStr}T16:00:00`,
      tipo: 'instalacao',
      status: 'agendado'
    },
    {
      id: 'cmp-3',
      titulo: 'Manutenção Preventiva de Freios Brembo',
      descricao: 'Agendamento confirmado via WhatsApp',
      dataHora: `${todayStr}T17:00:00`,
      tipo: 'manutencao',
      status: 'agendado'
    }
  ];

  return {
    ...data,
    clientes: [...data.clientes, ...sampleClientes],
    carros: [...data.carros, ...sampleCarros],
    ordensServico: [...data.ordensServico, ...sampleOSs],
    compromissos: data.compromissos && data.compromissos.length > 0 ? data.compromissos : sampleCompromissos
  };
}
