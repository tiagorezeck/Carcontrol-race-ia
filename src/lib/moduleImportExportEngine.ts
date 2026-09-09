"use client";

import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import type { 
  MecanicaflowData, Servico, Produto, TemplateChecklist, 
  Cliente, Carro, Fornecedor, PlanoContaItem, ContaBancaria, 
  Lead, OrdemServico, Compromisso, Despesa
} from '@/types/mecanicaflow';
import {
  normalizePhone,
  normalizeCpfCnpj,
  normalizeCNPJ,
  normalizePlate,
  normalizeEmail
} from '@/utils/dataStandardizationEngine';

export type ModuleType = 
  | 'agenda'
  | 'agendaTarefas'
  | 'crm'
  | 'painelPatio'
  | 'servicos' 
  | 'produtos' 
  | 'clientes' 
  | 'carros' 
  | 'ordensServico'
  | 'fornecedores' 
  | 'planoContas' 
  | 'contasBancarias' 
  | 'despesas'
  | 'movimentacoesCaixa'
  | 'checklistTemplates';

export interface ModuleDefinition {
  id: ModuleType;
  title: string;
  fileLabel: string; // Nome limpo para o arquivo
  description: string;
  iconName: string;
  dataKey: keyof MecanicaflowData;
  headers: string[];
  templateRows: Record<string, string | number | boolean>[];
}

/**
 * Retorna a data no formato brasileiro DD-MM-YYYY (ex: 13-08-2026)
 */
export function getFormattedBrazilianDate(d: Date = new Date()): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Sanitiza o nome do arquivo para padrão sem acentos nem caracteres especiais
 */
export function sanitizeFileNamePart(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Retorna o nome padronizado do arquivo: Carcontrol_"nome do módulo"_"data em brasileiro (DD-MM-YYYY)".xlsx
 */
export function getModuleFileName(
  modDef: ModuleDefinition, 
  format: 'xlsx' | 'csv', 
  isTemplate = false, 
  dateStr = getFormattedBrazilianDate()
): string {
  const baseName = modDef.fileLabel || sanitizeFileNamePart(modDef.title);
  const prefix = isTemplate ? `Carcontrol_MODELO_${baseName}` : `Carcontrol_${baseName}`;
  return `${prefix}_${dateStr}.${format}`;
}

export const MODULE_DEFINITIONS: Record<ModuleType, ModuleDefinition> = {
  agenda: {
    id: 'agenda',
    title: 'Agenda & Agendamentos',
    fileLabel: 'Agenda',
    description: 'Compromissos, agendamentos de serviços, revisões e datas com clientes e veículos.',
    iconName: 'Calendar',
    dataKey: 'compromissos',
    headers: ['id', 'titulo', 'dataHora', 'tipo', 'status', 'clienteId', 'clienteNome', 'carroId', 'placa', 'responsavel', 'descricao'],
    templateRows: [
      { id: 'comp_001', titulo: 'Revisão Preventiva 40.000km', dataHora: '2026-08-15T09:00:00', tipo: 'revisao', status: 'agendado', clienteId: 'cli_001', clienteNome: 'Carlos Eduardo Silva', carroId: 'car_001', placa: 'ABC-1234', responsavel: 'Mecânico Chefe', descricao: 'Troca de óleo, filtros e pastilhas' },
      { id: 'comp_002', titulo: 'Diagnóstico de Injeção Eletrônica', dataHora: '2026-08-15T14:30:00', tipo: 'diagnostico', status: 'agendado', clienteId: 'cli_002', clienteNome: 'Transportes Rápido LTDA', carroId: 'car_002', placa: 'XYZ-9876', responsavel: 'Eletricista Auto', descricao: 'Luz de injeção acesa no painel' }
    ]
  },
  agendaTarefas: {
    id: 'agendaTarefas',
    title: 'Agenda de Tarefas',
    fileLabel: 'Agenda_Tarefas',
    description: 'Tarefas operacionais de mecânicos, checklists de execução e etapas de serviço vinculadas a cada OS.',
    iconName: 'Clock',
    dataKey: 'ordensServico',
    headers: ['id', 'osNumero', 'placa', 'clienteNome', 'servicoDescricao', 'tarefaNome', 'mecanico', 'status', 'dataConclusao', 'tempoEstimadoMinutos'],
    templateRows: [
      { id: 'task_001', osNumero: 1001, placa: 'ABC-1234', clienteNome: 'Carlos Eduardo Silva', servicoDescricao: 'Revisão de Freios Dianteiros', tarefaNome: 'Sangria de fluido e medição de discos', mecanico: 'Carlos Mecânico', status: 'Em Andamento', dataConclusao: '', tempoEstimadoMinutos: 45 },
      { id: 'task_002', osNumero: 1001, placa: 'ABC-1234', clienteNome: 'Carlos Eduardo Silva', servicoDescricao: 'Alinhamento 3D', tarefaNome: 'Calibração dos sensores e geometria laser', mecanico: 'Roberto Alinhador', status: 'Pendente', dataConclusao: '', tempoEstimadoMinutos: 30 }
    ]
  },
  crm: {
    id: 'crm',
    title: 'CRM (Leads & Oportunidades)',
    fileLabel: 'CRM',
    description: 'Funil de vendas, oportunidades, leads prospectados, valor estimado e histórico de atendimento.',
    iconName: 'TrendingUp',
    dataKey: 'leads',
    headers: ['id', 'nome', 'telefone', 'email', 'origem', 'veiculoInteresse', 'statusId', 'vendedorResponsavel', 'valorEstimado', 'observacoes', 'dataCriacao', 'ultimaInteracao'],
    templateRows: [
      { id: 'lead_001', nome: 'Roberto Almeida', telefone: '+55 (24) 99123-4567', email: 'roberto@email.com', origem: 'WhatsApp / Google', veiculoInteresse: 'Corolla 2.0 Flex', statusId: 'novo', vendedorResponsavel: 'Atendente Comercial', valorEstimado: 850, observacoes: 'Pediu orçamento de revisão de 60 mil km', dataCriacao: '2026-08-10', ultimaInteracao: '2026-08-13' },
      { id: 'lead_002', nome: 'Mariana Souza', telefone: '+55 (24) 98877-6655', email: 'mariana@email.com', origem: 'Instagram', veiculoInteresse: 'HB20 1.0', statusId: 'proposta', vendedorResponsavel: 'Atendente Comercial', valorEstimado: 1200, observacoes: 'Troca de kit de embreagem', dataCriacao: '2026-08-11', ultimaInteracao: '2026-08-13' }
    ]
  },
  painelPatio: {
    id: 'painelPatio',
    title: 'Painel do Pátio & Boxes',
    fileLabel: 'Painel_Patio',
    description: 'Controle do pátio em tempo real: box alocado, veículo, status no fluxo, prioridade e tempo decorrido.',
    iconName: 'Car',
    dataKey: 'ordensServico',
    headers: ['osNumero', 'placa', 'veiculo', 'clienteNome', 'boxSlot', 'statusOficina', 'prioridade', 'mecanicoResponsavel', 'dataEntrada', 'previsaoEntrega', 'tempoDecorridoMinutos', 'valorTotal', 'observacoes'],
    templateRows: [
      { osNumero: 1001, placa: 'ABC1D23', veiculo: 'Volkswagen Gol 1.6 MSI', clienteNome: 'Carlos Eduardo Silva', boxSlot: 'Box 01 - Elevador Rápido', statusOficina: 'Em Execução', prioridade: 'normal', mecanicoResponsavel: 'Carlos Mecânico', dataEntrada: '2026-08-13 08:30', previsaoEntrega: '2026-08-13 17:00', tempoDecorridoMinutos: 145, valorTotal: 650.00, observacoes: 'Veículo em teste de rodagem' },
      { osNumero: 1002, placa: 'XYZ9K76', veiculo: 'Chevrolet Onix Plus 1.0', clienteNome: 'Transportes Rápido LTDA', boxSlot: 'Box 03 - Geometria 3D', statusOficina: 'Aguardando Peça', prioridade: 'alta', mecanicoResponsavel: 'Roberto Mecânico', dataEntrada: '2026-08-13 10:15', previsaoEntrega: '2026-08-14 12:00', tempoDecorridoMinutos: 60, valorTotal: 1280.00, observacoes: 'Aguardando chegada da bomba d água' }
    ]
  },
  servicos: {
    id: 'servicos',
    title: 'Cadastro de Serviços',
    fileLabel: 'Servicos',
    description: 'Serviços prestados, preço de custo, preço base (venda), tempo estimado de mão de obra e peças vinculadas.',
    iconName: 'Wrench',
    dataKey: 'servicos',
    headers: ['id', 'nome', 'categoria', 'precoCusto', 'precoBase', 'tempoEstimado', 'descricao', 'ativo', 'itensVinculados'],
    templateRows: [
      { id: 'srv_001', nome: 'Troca de Óleo e Filtro', categoria: 'Manutenção Preventiva', precoCusto: 40, precoBase: 120, tempoEstimado: 45, descricao: 'Substituição do óleo do motor e elemento filtrante', ativo: true, itensVinculados: 'Óleo Sintético 5W40 1L (x4); Filtro de Óleo (x1)' },
      { id: 'srv_002', nome: 'Alinhamento e Balanceamento 3D', categoria: 'Geometria', precoCusto: 50, precoBase: 180, tempoEstimado: 60, descricao: 'Alinhamento de direção a laser e balanceamento 4 rodas', ativo: true, itensVinculados: '' },
      { id: 'srv_003', nome: 'Revisão de Freios Dianteiros', categoria: 'Freios', precoCusto: 90, precoBase: 250, tempoEstimado: 90, descricao: 'Troca de pastilhas, sangria de fluido e medição de discos', ativo: true, itensVinculados: 'Pastilha de Freio Dianteira (x1); Fluido de Freio DOT4 (x1)' }
    ]
  },
  produtos: {
    id: 'produtos',
    title: 'Peças & Estoque (Produtos)',
    fileLabel: 'Produtos_Estoque',
    description: 'Catálogo de peças, preços de custo/venda, estoque atual e SKU/OEM.',
    iconName: 'Package',
    dataKey: 'produtos',
    headers: ['id', 'sku', 'codigo', 'oem', 'nome', 'categoria', 'unidade', 'estoque', 'estoqueMinimo', 'precoCusto', 'precoVenda', 'ativo'],
    templateRows: [
      { id: 'prod_001', sku: 'OL-15W40', codigo: '789123456001', oem: '5W40-SYN', nome: 'Óleo Sintético 5W40 1L', categoria: 'Lubrificantes', unidade: 'L', estoque: 45, estoqueMinimo: 10, precoCusto: 32.50, precoVenda: 58.00, ativo: true },
      { id: 'prod_002', sku: 'PA-2024', codigo: '789123456002', oem: '2101-PA', nome: 'Pastilha de Freio Dianteira Gol G6', categoria: 'Freios', unidade: 'JG', estoque: 12, estoqueMinimo: 4, precoCusto: 65.00, precoVenda: 129.90, ativo: true },
      { id: 'prod_003', sku: 'FI-AIR-01', codigo: '789123456003', oem: 'FA-1020', nome: 'Filtro de Ar do Motor Onix 1.0', categoria: 'Filtros', unidade: 'UN', estoque: 20, estoqueMinimo: 5, precoCusto: 18.00, precoVenda: 39.90, ativo: true }
    ]
  },
  clientes: {
    id: 'clientes',
    title: 'Cadastro de Clientes',
    fileLabel: 'Clientes',
    description: 'Base de contatos de proprietários e empresas contratantes.',
    iconName: 'Users',
    dataKey: 'clientes',
    headers: ['id', 'nome', 'telefone', 'email', 'cpfCnpj', 'endereco', 'cidade', 'observacoes'],
    templateRows: [
      { id: 'cli_001', nome: 'Carlos Eduardo Silva', telefone: '+55 (24) 99888-1122', email: 'carlos@email.com', cpfCnpj: '123.456.789-00', endereco: 'Rua das Flores, 100 - Barra Mansa/RJ', cidade: 'Barra Mansa', observacoes: 'Cliente preferencial da frota Gol' },
      { id: 'cli_002', nome: 'Transportes Rápido LTDA', telefone: '+55 (24) 3344-5566', email: 'contato@rapidoltda.com.br', cpfCnpj: '12.345.678/0001-90', endereco: 'Av. Industrial, 500 - Volta Redonda/RJ', cidade: 'Volta Redonda', observacoes: 'Pagamento faturado em 30 dias' }
    ]
  },
  carros: {
    id: 'carros',
    title: 'Veículos & Frota',
    fileLabel: 'Veiculos_Frota',
    description: 'Veículos cadastrados com placa, modelo, ano e vínculo com clientes.',
    iconName: 'Car',
    dataKey: 'carros',
    headers: ['id', 'clienteId', 'clienteNome', 'placa', 'marca', 'modelo', 'ano', 'cor', 'km'],
    templateRows: [
      { id: 'car_001', clienteId: 'cli_001', clienteNome: 'Carlos Eduardo Silva', placa: 'ABC1D23', marca: 'Volkswagen', modelo: 'Gol 1.6 MSI', ano: 2021, cor: 'Prata', km: 45200 },
      { id: 'car_002', clienteId: 'cli_002', clienteNome: 'Transportes Rápido LTDA', placa: 'XYZ9K76', marca: 'Chevrolet', modelo: 'Onix Plus 1.0 Turbo', ano: 2023, cor: 'Preto', km: 28000 }
    ]
  },
  ordensServico: {
    id: 'ordensServico',
    title: 'Ordens de Serviço',
    fileLabel: 'Ordens_de_Servico',
    description: 'Registros completos de OS com cliente, veículo, valores e observações.',
    iconName: 'FileText',
    dataKey: 'ordensServico',
    headers: ['id', 'numero', 'clienteId', 'clienteNome', 'carroId', 'placa', 'statusId', 'dataCriacao', 'previsaoEntrega', 'mecanicoId', 'valorTotal', 'observacoes'],
    templateRows: [
      { id: 'os_1001', numero: 1001, clienteId: 'cli_001', clienteNome: 'Carlos Eduardo Silva', carroId: 'car_001', placa: 'ABC1D23', statusId: 'em_andamento', dataCriacao: '2026-08-13', previsaoEntrega: '2026-08-13', mecanicoId: 'mec_1', valorTotal: 430.00, observacoes: 'Troca de pastilhas e alinhamento' }
    ]
  },
  fornecedores: {
    id: 'fornecedores',
    title: 'Fornecedores & Distribuidores',
    fileLabel: 'Fornecedores',
    description: 'Empresas parceiras para cotação e compra de peças/insumos.',
    iconName: 'Building',
    dataKey: 'fornecedores',
    headers: ['id', 'nome', 'cnpj', 'telefone', 'email', 'segmento', 'endereco', 'observacoes'],
    templateRows: [
      { id: 'forn_001', nome: 'Distribuidora AutoPeças Sul', cnpj: '98.765.432/0001-10', telefone: '+55 (24) 3322-1100', email: 'vendas@autopecessul.com.br', segmento: 'Peças em Geral', endereco: 'Rodovia Presidente Dutra, KM 270', observacoes: 'Entrega duas vezes ao dia' },
      { id: 'forn_002', nome: 'Nacional Lubrificantes', cnpj: '45.678.910/0001-20', telefone: '+55 (24) 99777-3344', email: 'atendimento@nacionallub.com.br', segmento: 'Óleos e Aditivos', endereco: 'Rua dos Postos, 45', observacoes: 'Desconto à vista no PIX' }
    ]
  },
  planoContas: {
    id: 'planoContas',
    title: 'Plano de Contas',
    fileLabel: 'Plano_de_Contas',
    description: 'Categorização contábil para DRE e controle de receitas e despesas.',
    iconName: 'FileSpreadsheet',
    dataKey: 'planoContas',
    headers: ['codigo', 'nome', 'tipo', 'grupo'],
    templateRows: [
      { codigo: '1.01.01', nome: 'Receita com Mão de Obra / Serviços', tipo: 'receita', grupo: 'Receitas Operacionais' },
      { codigo: '1.01.02', nome: 'Venda de Peças e Acessórios', tipo: 'receita', grupo: 'Receitas Operacionais' },
      { codigo: '2.01.01', nome: 'Aquisicão de Peças para Estoque', tipo: 'custo', grupo: 'Custos Diretos' },
      { codigo: '2.02.01', nome: 'Salários e Encargos da Equipe', tipo: 'despesa', grupo: 'Despesas com Pessoal' }
    ]
  },
  contasBancarias: {
    id: 'contasBancarias',
    title: 'Contas Bancárias e Caixas',
    fileLabel: 'Contas_Bancarias',
    description: 'Contas bancárias, caixa físico e chave PIX para lançamentos.',
    iconName: 'Wallet',
    dataKey: 'contasBancarias',
    headers: ['id', 'nome', 'banco', 'saldo', 'tipo', 'chavePix', 'ativo'],
    templateRows: [
      { id: 'conta_001', nome: 'Caixa Físico Oficina', banco: 'Interno', saldo: 1500, tipo: 'caixa', chavePix: '', ativo: true },
      { id: 'conta_002', nome: 'Itaú Conta PJ', banco: 'Itaú Unibanco', saldo: 24800, tipo: 'corrente', chavePix: '07.045.964/0001-03', ativo: true }
    ]
  },
  despesas: {
    id: 'despesas',
    title: 'Contas a Pagar (Saídas)',
    fileLabel: 'Contas_a_Pagar',
    description: 'Lançamentos de despesas e contas a pagar de fornecedores, serviços e operação.',
    iconName: 'ArrowDownCircle',
    dataKey: 'despesas',
    headers: ['id', 'descricao', 'valor', 'categoria', 'dataVencimento', 'dataPagamento', 'pago', 'formaPagamento', 'contaId', 'fornecedorId'],
    templateRows: [
      { id: 'desp_001', descricao: 'Aluguel do Galpão da Oficina', valor: 3500.00, categoria: 'Infraestrutura', dataVencimento: '2026-08-15', dataPagamento: '2026-08-15', pago: true, formaPagamento: 'pix', contaId: 'conta_002', fornecedorId: '' },
      { id: 'desp_002', descricao: 'Energia Elétrica Light', valor: 850.40, categoria: 'Serviços Públicos', dataVencimento: '2026-08-20', dataPagamento: '', pago: false, formaPagamento: 'boleto', contaId: 'conta_002', fornecedorId: '' },
      { id: 'desp_003', descricao: 'Compra Peças - AutoPeças Sul', valor: 1250.00, categoria: 'Fornecedores Peças', dataVencimento: '2026-08-25', dataPagamento: '', pago: false, formaPagamento: 'boleto', contaId: 'conta_002', fornecedorId: 'forn_001' }
    ]
  },
  movimentacoesCaixa: {
    id: 'movimentacoesCaixa',
    title: 'Fluxo de Caixa (Extrato)',
    fileLabel: 'Fluxo_de_Caixa',
    description: 'Todas as movimentações de entradas e saídas de caixa e bancos por período.',
    iconName: 'DollarSign',
    dataKey: 'movimentacoesCaixa',
    headers: ['id', 'data', 'tipo', 'status', 'descricao', 'valor', 'categoria', 'formaPagamento', 'banco', 'responsavel', 'referencia', 'contaId'],
    templateRows: [
      { id: 'mov_001', data: '2026-08-13', tipo: 'entrada', status: 'realizado', descricao: 'Recebimento OS #1001', valor: 450.00, categoria: 'Serviços', formaPagamento: 'pix', banco: 'Itaú Unibanco', responsavel: 'Atendimento', referencia: 'os_1001', contaId: 'conta_002' },
      { id: 'mov_002', data: '2026-08-13', tipo: 'saida', status: 'realizado', descricao: 'Pagamento Fornecedor Peças', valor: 320.00, categoria: 'Fornecedores', formaPagamento: 'pix', banco: 'Itaú Unibanco', responsavel: 'Financeiro', referencia: 'desp_003', contaId: 'conta_002' }
    ]
  },
  checklistTemplates: {
    id: 'checklistTemplates',
    title: 'Modelos de Checklist',
    fileLabel: 'Modelos_de_Checklist',
    description: 'Modelos padronizados de inspeção veicular digital e grupos de análise.',
    iconName: 'CheckSquare',
    dataKey: 'checklistTemplates',
    headers: ['id', 'nome', 'descricao', 'grupos', 'itens', 'ativo'],
    templateRows: [
      { id: 'tpl_geral', nome: 'Inspeção Preventiva Completa', descricao: 'Checklist geral de entrada e revisão de segurança', grupos: 'Luzes; Níveis de Fluido; Freios & Pneus; Suspensão; Motor', itens: 'Faróis e Lanternas; Fluido de Freio; Pastilhas Dianteiras; Amortecedores; Vazamentos de Óleo', ativo: true },
      { id: 'tpl_viagem', nome: 'Checklist Pré-Viagem', descricao: 'Inspeção rápida de itens essenciais para rodovia', grupos: 'Pneus; Iluminação; Arrefecimento', itens: 'Calibragem Estepe; Palhetas Limpador; Nível de Aditivo', ativo: true }
    ]
  }
};

/**
 * Extrai e enriquece os registros de qualquer módulo para exportação em planilha
 */
export function getEnrichedRowsForModule(
  modDef: ModuleDefinition, 
  data: MecanicaflowData,
  filterYear = 'todos',
  filterMonth = 'todos'
): Record<string, unknown>[] {
  switch (modDef.id) {
    case 'agenda': {
      const list = data.compromissos || [];
      return list.map(comp => {
        const cli = data.clientes?.find(c => c.id === comp.clienteId);
        const car = data.carros?.find(c => c.id === comp.carroId);
        return {
          id: comp.id,
          titulo: comp.titulo,
          dataHora: comp.dataHora,
          tipo: comp.tipo,
          status: comp.status,
          clienteId: comp.clienteId || '',
          clienteNome: cli?.nome || '',
          carroId: comp.carroId || '',
          placa: car?.placa || '',
          responsavel: comp.responsavel || '',
          descricao: comp.descricao || ''
        };
      });
    }

    case 'agendaTarefas': {
      const rows: Record<string, unknown>[] = [];
      const ordens = data.ordensServico || [];
      
      ordens.forEach(os => {
        const cli = data.clientes?.find(c => c.id === os.clienteId);
        const car = data.carros?.find(c => c.id === os.carroId);
        const mecPrincipal = data.usuarios?.find(u => u.id === os.mecanicoId)?.nome || os.mecanicoId || 'Geral';
        
        let hasTask = false;
        (os.itens || []).forEach(item => {
          if (Array.isArray(item.tasks) && item.tasks.length > 0) {
            item.tasks.forEach(t => {
              hasTask = true;
              rows.push({
                id: t.id || `${os.id}_task_${rows.length}`,
                osNumero: os.numero,
                placa: car?.placa || '',
                clienteNome: cli?.nome || '',
                servicoDescricao: item.descricao,
                tarefaNome: t.label,
                mecanico: item.mecanicoId ? (data.usuarios?.find(u => u.id === item.mecanicoId)?.nome || item.mecanicoId) : mecPrincipal,
                status: t.completed ? 'Concluída' : 'Pendente',
                dataConclusao: t.completedAt || '',
                tempoEstimadoMinutos: item.tipo === 'mao_de_obra' ? 60 : 30
              });
            });
          }
        });

        // Se a OS não tiver sub-tasks explícitas, lista os serviços como tarefas
        if (!hasTask && Array.isArray(os.itens) && os.itens.length > 0) {
          os.itens.forEach((item, idx) => {
            rows.push({
              id: `${os.id}_item_${idx}`,
              osNumero: os.numero,
              placa: car?.placa || '',
              clienteNome: cli?.nome || '',
              servicoDescricao: item.descricao,
              tarefaNome: item.descricao,
              mecanico: item.mecanicoId ? (data.usuarios?.find(u => u.id === item.mecanicoId)?.nome || item.mecanicoId) : mecPrincipal,
              status: os.statusId === 'finalizado' || os.statusId === 'entregue' ? 'Concluída' : 'Em Execução',
              dataConclusao: os.dataFinalizacao || '',
              tempoEstimadoMinutos: 60
            });
          });
        }
      });

      return rows;
    }

    case 'crm': {
      const list = data.leads || [];
      return list.map(lead => ({
        id: lead.id,
        nome: lead.nome,
        telefone: lead.telefone,
        email: lead.email || '',
        origem: lead.origem,
        veiculoInteresse: lead.veiculoInteresse || '',
        statusId: lead.statusId,
        vendedorResponsavel: lead.vendedorResponsavel || '',
        valorEstimado: lead.valorEstimado || 0,
        observacoes: lead.observacoes || '',
        dataCriacao: lead.dataCriacao || '',
        ultimaInteracao: lead.ultimaInteracao || ''
      }));
    }

    case 'painelPatio': {
      const ordens = data.ordensServico || [];
      return ordens.map(os => {
        const car = data.carros?.find(c => c.id === os.carroId);
        const cli = data.clientes?.find(c => c.id === os.clienteId);
        const mec = data.usuarios?.find(u => u.id === os.mecanicoId)?.nome || os.mecanicoId || 'Não atribuído';
        const total = (os.itens || []).reduce((acc, it) => acc + ((it.valorUnitario || 0) * (it.quantidade || 1)), 0);
        return {
          osNumero: os.numero,
          placa: car?.placa || '',
          veiculo: car ? `${car.marca} ${car.modelo}` : '',
          clienteNome: cli?.nome || '',
          boxSlot: os.boxSlot || 'Pátio Geral',
          statusOficina: os.statusId,
          prioridade: os.prioridade || 'normal',
          mecanicoResponsavel: mec,
          dataEntrada: os.dataCriacao || '',
          previsaoEntrega: os.previsaoEntrega || '',
          tempoDecorridoMinutos: os.tempoDecorrido || 0,
          valorTotal: total,
          observacoes: os.observacoes || ''
        };
      });
    }

    case 'carros': {
      const list = data.carros || [];
      return list.map(car => {
        const cli = data.clientes?.find(c => c.id === car.clienteId);
        return {
          id: car.id,
          clienteId: car.clienteId,
          clienteNome: cli?.nome || '',
          placa: car.placa,
          marca: car.marca,
          modelo: car.modelo,
          ano: car.ano,
          cor: car.cor,
          km: car.km
        };
      });
    }

    case 'ordensServico': {
      const list = data.ordensServico || [];
      return list.map(os => {
        const cli = data.clientes?.find(c => c.id === os.clienteId);
        const car = data.carros?.find(c => c.id === os.carroId);
        const total = (os.itens || []).reduce((acc, it) => acc + ((it.valorUnitario || 0) * (it.quantidade || 1)), 0);
        return {
          id: os.id,
          numero: os.numero,
          clienteId: os.clienteId,
          clienteNome: cli?.nome || '',
          carroId: os.carroId,
          placa: car?.placa || '',
          statusId: os.statusId,
          dataCriacao: os.dataCriacao,
          previsaoEntrega: os.previsaoEntrega || '',
          mecanicoId: os.mecanicoId || '',
          valorTotal: total,
          observacoes: os.observacoes || ''
        };
      });
    }

    case 'servicos': {
      const list = data.servicos || [];
      return list.map(srv => {
        let itensVinculados = '';
        if (Array.isArray(srv.pecasPadrao) && srv.pecasPadrao.length > 0) {
          itensVinculados = srv.pecasPadrao.map(p => {
            const prod = data.produtos?.find(prodItem => prodItem.id === p.produtoId);
            const prodNome = prod?.nome || p.produtoId;
            const unit = prod?.unidade ? ` ${prod.unidade}` : '';
            return `${prodNome} (x${p.quantidade}${unit})`;
          }).join('; ');
        }
        return {
          id: srv.id,
          nome: srv.nome,
          categoria: srv.categoria,
          precoCusto: srv.precoCusto || 0,
          precoBase: srv.precoBase,
          tempoEstimado: srv.tempoEstimado,
          descricao: srv.descricao || '',
          ativo: srv.ativo,
          itensVinculados
        };
      });
    }

    case 'movimentacoesCaixa': {
      const rawList = (data.movimentacoesCaixa || []) as unknown as Record<string, unknown>[];
      return rawList.filter(item => {
        const dateStr = String(item.data || '');
        if (!dateStr) return true;
        if (filterYear !== 'todos' && !dateStr.startsWith(filterYear)) {
          return false;
        }
        if (filterMonth !== 'todos') {
          const parts = dateStr.split('-');
          if (parts.length >= 2 && parts[1] !== filterMonth) return false;
        }
        return true;
      });
    }

    default: {
      const list = (data[modDef.dataKey] as unknown as Record<string, unknown>[]) || [];
      return list;
    }
  }
}

/**
 * Converte linhas para formato compatível com XLSX/CSV e ordena colunas conforme headers
 */
function prepareFormattedRows(
  rows: Record<string, unknown>[], 
  modDef: ModuleDefinition
): Record<string, unknown>[] {
  const sourceRows = rows.length > 0 ? rows : modDef.templateRows;
  
  return sourceRows.map(r => {
    const obj: Record<string, unknown> = {};
    modDef.headers.forEach(h => {
      let val = r[h];
      if (typeof val === 'object' && val !== null) {
        val = JSON.stringify(val);
      }
      obj[h] = val !== undefined ? val : '';
    });
    return obj;
  });
}

/**
 * Exporta um arquivo individual do módulo (XLSX ou CSV)
 * Padrão: Carcontrol_"nome do módulo"_"data em brasileiro (01-01-2026)"
 */
export function exportModuleFile(
  rows: Record<string, unknown>[], 
  moduleDef: ModuleDefinition, 
  format: 'xlsx' | 'csv', 
  isTemplate = false
) {
  const formattedRows = prepareFormattedRows(rows, moduleDef);
  const ws = XLSX.utils.json_to_sheet(formattedRows, { header: moduleDef.headers });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, moduleDef.title.slice(0, 30));

  const fileName = getModuleFileName(moduleDef, format, isTemplate);

  if (format === 'xlsx') {
    XLSX.writeFile(wb, fileName);
  } else {
    const csvContent = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

/**
 * Baixa uma pasta ZIP contendo todos os arquivos individuais em formato XLSX
 * Cada arquivo segue: Carcontrol_"nome do módulo"_"data em brasileiro (01-01-2026)".xlsx
 */
export async function exportAllModulesAsZip(
  data: MecanicaflowData,
  filterYear = 'todos',
  filterMonth = 'todos',
  onProgress?: (current: number, total: number, name: string) => void
): Promise<void> {
  const zip = new JSZip();
  const dateStr = getFormattedBrazilianDate();
  const moduleKeys = Object.keys(MODULE_DEFINITIONS) as ModuleType[];
  const total = moduleKeys.length;

  for (let i = 0; i < total; i++) {
    const mKey = moduleKeys[i];
    const modDef = MODULE_DEFINITIONS[mKey];
    
    if (onProgress) {
      onProgress(i + 1, total, modDef.title);
    }

    const rows = getEnrichedRowsForModule(modDef, data, filterYear, filterMonth);
    const formattedRows = prepareFormattedRows(rows, modDef);

    const ws = XLSX.utils.json_to_sheet(formattedRows, { header: modDef.headers });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, modDef.title.slice(0, 30));

    const xlsxBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const fileName = getModuleFileName(modDef, 'xlsx', false, dateStr);

    zip.file(fileName, xlsxBuffer);
  }

  const zipBlob = await zip.generateAsync({ 
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const zipFileName = `Carcontrol_Sistema_Completo_${dateStr}.zip`;
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', zipFileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Converte valor textual para número limpo
 */
function parseNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') return isNaN(val) ? fallback : val;
  if (!val) return fallback;
  const str = String(val).replace('R$', '').replace('r$', '').trim();
  const sanitized = str.replace(/\./g, '').replace(',', '.');
  const num = parseFloat(sanitized);
  return isNaN(num) ? fallback : num;
}

/**
 * Normaliza linhas importadas de CSV/XLSX para o tipo do módulo no Mecanicaflow
 */
export function normalizeImportedRows(moduleId: ModuleType, rawRows: Record<string, unknown>[]): unknown[] {
  return rawRows.map((row, idx) => {
    const id = String(row.id || row.ID || `${moduleId}_imp_${Date.now()}_${idx}`).trim();

    switch (moduleId) {
      case 'agenda': {
        const comp: Compromisso = {
          id,
          titulo: String(row.titulo || row.Titulo || row.Assunto || 'Agendamento').trim(),
          dataHora: String(row.dataHora || row.DataHora || row.Data || new Date().toISOString()).trim(),
          tipo: String(row.tipo || row.Tipo || 'revisao').trim(),
          status: (String(row.status || row.Status || 'agendado').toLowerCase() as Compromisso['status']),
          clienteId: String(row.clienteId || row.ClienteId || '').trim() || undefined,
          carroId: String(row.carroId || row.CarroId || '').trim() || undefined,
          responsavel: String(row.responsavel || row.Responsavel || '').trim() || undefined,
          descricao: String(row.descricao || row.Descricao || '').trim() || undefined
        };
        return comp;
      }

      case 'crm': {
        const lead: Lead = {
          id,
          nome: String(row.nome || row.Nome || row.Cliente || 'Lead CRM').trim(),
          telefone: (row.telefone || row.Telefone || row.Celular) ? normalizePhone(String(row.telefone || row.Telefone || row.Celular)) : '',
          email: (row.email || row.Email) ? normalizeEmail(String(row.email || row.Email)) : '',
          origem: String(row.origem || row.Origem || 'WhatsApp').trim(),
          veiculoInteresse: String(row.veiculoInteresse || row.Veiculo || '').trim(),
          statusId: String(row.statusId || row.Status || 'novo').trim(),
          noFunil: true,
          vendedorResponsavel: String(row.vendedorResponsavel || row.Vendedor || '').trim() || undefined,
          valorEstimado: parseNumber(row.valorEstimado || row.Valor || row.ValorEstimado, 0),
          observacoes: String(row.observacoes || row.Observacoes || '').trim(),
          dataCriacao: String(row.dataCriacao || new Date().toISOString().split('T')[0]),
          ultimaInteracao: String(row.ultimaInteracao || new Date().toISOString().split('T')[0])
        };
        return lead;
      }

      case 'painelPatio': {
        const num = parseNumber(row.osNumero || row.numero || row.OS, 1000 + idx);
        const osPatio: Partial<OrdemServico> = {
          id: `os_${num}`,
          numero: num,
          boxSlot: String(row.boxSlot || row.Box || 'Pátio').trim(),
          statusId: String(row.statusOficina || row.statusId || row.Status || 'em_andamento').trim(),
          prioridade: (String(row.prioridade || row.Prioridade || 'normal').toLowerCase() as OrdemServico['prioridade']),
          previsaoEntrega: String(row.previsaoEntrega || row.Previsao || '').trim() || undefined,
          mecanicoId: String(row.mecanicoResponsavel || row.mecanicoId || '').trim() || undefined,
          observacoes: String(row.observacoes || row.Observacoes || '').trim() || undefined
        };
        return osPatio;
      }

      case 'agendaTarefas': {
        return {
          id,
          osNumero: parseNumber(row.osNumero || row.OS, 1000),
          servicoDescricao: String(row.servicoDescricao || row.Servico || 'Serviço').trim(),
          tarefaNome: String(row.tarefaNome || row.Tarefa || 'Tarefa').trim(),
          mecanico: String(row.mecanico || row.Mecanico || '').trim(),
          status: String(row.status || row.Status || 'Pendente').trim(),
          dataConclusao: String(row.dataConclusao || '').trim()
        };
      }

      case 'servicos': {
        const servico: Servico = {
          id,
          nome: String(row.nome || row.Nome || row.Servico || row.SERVICO || 'Serviço Sem Nome').trim(),
          categoria: String(row.categoria || row.Categoria || 'Geral').trim(),
          precoCusto: parseNumber(row.precoCusto || row.preco_custo || row.PrecoCusto || row.Custo, 0),
          precoBase: parseNumber(row.precoBase || row.preco || row.Preco || row.PRECO, 100),
          tempoEstimado: parseNumber(row.tempoEstimado || row.tempo || row.Tempo, 60),
          descricao: String(row.descricao || row.Descricao || '').trim(),
          ativo: row.ativo !== undefined ? (Boolean(row.ativo) && String(row.ativo).toLowerCase() !== 'false') : true,
        };
        return servico;
      }

      case 'produtos': {
        const produto: Produto = {
          id,
          sku: String(row.sku || row.SKU || '').trim(),
          codigo: String(row.codigo || row.Codigo || row.EAN || '').trim(),
          oem: String(row.oem || row.OEM || '').trim(),
          nome: String(row.nome || row.Nome || row.Peca || row.Produto || 'Peça Sem Nome').trim(),
          categoria: String(row.categoria || row.Categoria || 'Geral').trim(),
          unidade: String(row.unidade || row.Unidade || 'UN').trim(),
          estoque: parseNumber(row.estoque || row.Estoque || row.Qtd || 0),
          estoqueMinimo: parseNumber(row.estoqueMinimo || row.EstoqueMinimo || 5),
          precoCusto: parseNumber(row.precoCusto || row.Custo || 0),
          precoVenda: parseNumber(row.precoVenda || row.Venda || row.Preco || 0),
          ativo: row.ativo !== undefined ? (Boolean(row.ativo) && String(row.ativo).toLowerCase() !== 'false') : true,
        };
        return produto;
      }

      case 'checklistTemplates': {
        const gruposStr = String(row.grupos || row.Grupos || 'Geral').trim();
        const grupos = gruposStr.split(/[;,|]/).map(g => g.trim()).filter(Boolean);

        const itensStr = String(row.itens || row.Itens || '').trim();
        const itensNomes = itensStr.split(/[;,|]/).map(i => i.trim()).filter(Boolean);

        const tpl: TemplateChecklist = {
          id,
          nome: String(row.nome || row.Nome || 'Modelo de Checklist').trim(),
          descricao: String(row.descricao || row.Descricao || '').trim(),
          ativo: row.ativo !== undefined ? Boolean(row.ativo) : true,
          grupos: grupos.length > 0 ? grupos : ['Inspeção Geral'],
          itens: itensNomes.map((nome, i) => ({
            id: `item_${id}_${i}`,
            nome,
            grupo: grupos[0] || 'Inspeção Geral',
            ordem: i + 1,
          }))
        };
        return tpl;
      }

      case 'clientes': {
        const rawPhone = String(row.telefone || row.Telefone || row.Celular || '').trim();
        const rawDoc = String(row.cpfCnpj || row.CPF || row.CNPJ || '').trim();
        const rawEmail = String(row.email || row.Email || '').trim();

        const cliente: Cliente = {
          id,
          nome: String(row.nome || row.Nome || row.Cliente || 'Cliente Sem Nome').trim(),
          telefone: rawPhone ? normalizePhone(rawPhone) : '',
          email: rawEmail ? normalizeEmail(rawEmail) : '',
          cpfCnpj: rawDoc ? normalizeCpfCnpj(rawDoc) : '',
          endereco: String(row.endereco || row.Endereco || '').trim(),
          cidade: String(row.cidade || row.Cidade || '').trim(),
          observacoes: String(row.observacoes || row.Observacoes || '').trim(),
          criadoEm: new Date().toISOString()
        };
        return cliente;
      }

      case 'carros': {
        const rawPlate = String(row.placa || row.Placa || '').trim();
        const carro: Carro = {
          id,
          clienteId: String(row.clienteId || row.ClienteId || '').trim(),
          placa: rawPlate ? normalizePlate(rawPlate) : 'ABC1D23',
          marca: String(row.marca || row.Marca || 'Outra').trim(),
          modelo: String(row.modelo || row.Modelo || 'Veículo').trim(),
          ano: parseNumber(row.ano || row.Ano, new Date().getFullYear()),
          cor: String(row.cor || row.Cor || 'Branco').trim(),
          km: parseNumber(row.km || row.KM || row.Km, 0)
        };
        return carro;
      }

      case 'fornecedores': {
        const rawCnpj = String(row.cnpj || row.CNPJ || '').trim();
        const rawPhone = String(row.telefone || row.Telefone || '').trim();
        const rawEmail = String(row.email || row.Email || '').trim();

        const forn: Fornecedor = {
          id,
          nome: String(row.nome || row.Nome || row.RazaoSocial || 'Fornecedor Sem Nome').trim(),
          cnpj: rawCnpj ? normalizeCNPJ(rawCnpj) : '',
          telefone: rawPhone ? normalizePhone(rawPhone) : '',
          email: rawEmail ? normalizeEmail(rawEmail) : '',
          segmento: String(row.segmento || row.Segmento || 'Geral').trim(),
          endereco: String(row.endereco || row.Endereco || '').trim(),
          observacoes: String(row.observacoes || row.Observacoes || '').trim()
        };
        return forn;
      }

      case 'planoContas': {
        const item: PlanoContaItem = {
          codigo: String(row.codigo || row.Codigo || `C_${idx + 1}`).trim(),
          nome: String(row.nome || row.Nome || 'Conta sem nome').trim(),
          tipo: (String(row.tipo || row.Tipo || 'despesa').toLowerCase() as PlanoContaItem['tipo']),
          grupo: String(row.grupo || row.Grupo || 'Operacional').trim()
        };
        return item;
      }

      case 'contasBancarias': {
        const conta: ContaBancaria = {
          id,
          nome: String(row.nome || row.Nome || 'Caixa/Banco').trim(),
          banco: String(row.banco || row.Banco || 'Interno').trim(),
          saldo: parseNumber(row.saldo || row.Saldo, 0),
          tipo: (String(row.tipo || row.Tipo || 'caixa').toLowerCase() as ContaBancaria['tipo']),
          chavePix: String(row.chavePix || row.ChavePix || '').trim(),
          ativo: row.ativo !== undefined ? Boolean(row.ativo) : true
        };
        return conta;
      }

      case 'ordensServico': {
        const os: OrdemServico = {
          id,
          numero: parseNumber(row.numero || row.Numero, 1000 + idx),
          checkInId: '',
          carroId: String(row.carroId || row.CarroId || '').trim(),
          clienteId: String(row.clienteId || row.ClienteId || '').trim(),
          statusId: String(row.statusId || row.Status || 'em_andamento').trim(),
          aprovadoPeloCliente: true,
          dataCriacao: String(row.dataCriacao || new Date().toISOString()),
          previsaoEntrega: String(row.previsaoEntrega || ''),
          mecanicoId: String(row.mecanicoId || ''),
          observacoes: String(row.observacoes || ''),
          itens: [],
          tempoDecorrido: 0,
          timerAtivo: false
        };
        return os;
      }

      case 'despesas': {
        const desp: Despesa = {
          id,
          descricao: String(row.descricao || row.Descricao || row.Historico || 'Despesa sem descrição').trim(),
          valor: parseNumber(row.valor || row.Valor || row.ValorTotal || 0),
          categoria: String(row.categoria || row.Categoria || 'Geral').trim(),
          dataVencimento: String(row.dataVencimento || row.Vencimento || new Date().toISOString().split('T')[0]).trim(),
          dataPagamento: String(row.dataPagamento || row.DataPagamento || '').trim() || undefined,
          pago: row.pago !== undefined ? (Boolean(row.pago) || String(row.pago).toLowerCase() === 'sim' || String(row.pago).toLowerCase() === 'true') : false,
          formaPagamento: (row.formaPagamento ? String(row.formaPagamento).toLowerCase() : undefined) as Despesa['formaPagamento'],
          contaId: String(row.contaId || row.ContaId || '').trim() || undefined
        };
        return desp;
      }

      case 'movimentacoesCaixa': {
        const mov = {
          id,
          data: String(row.data || row.Data || row.DataMovimentacao || new Date().toISOString().split('T')[0]).trim(),
          tipo: String(row.tipo || row.Tipo || 'entrada').toLowerCase(),
          status: String(row.status || row.Status || 'realizado').toLowerCase(),
          descricao: String(row.descricao || row.Descricao || row.Historico || 'Movimentação sem descrição').trim(),
          valor: parseNumber(row.valor || row.Valor, 0),
          categoria: String(row.categoria || row.Categoria || 'Geral').trim(),
          formaPagamento: row.formaPagamento ? String(row.formaPagamento).toLowerCase() : undefined,
          banco: String(row.banco || row.Banco || '').trim() || undefined,
          responsavel: String(row.responsavel || row.Responsavel || '').trim() || undefined,
          referencia: String(row.referencia || row.Referencia || '').trim() || undefined,
          contaId: String(row.contaId || row.ContaId || '').trim() || undefined
        };
        return mov;
      }

      default:
        return { id, ...row };
    }
  });
}
