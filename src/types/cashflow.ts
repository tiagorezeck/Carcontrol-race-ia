export interface CashFlowRecord {
  id?: string;
  sourceType?: 'venda' | 'despesa' | 'movimentacao';
  DataParsed: Date;
  Valor: number; // Positivo = Entrada, Negativo = Saída
  Status?: string; // 'Realizado', 'Previsto', 'Quitado', 'Em aberto', etc.
  Situação?: string; // 'Quitado', 'Conciliado', 'Pendente', 'Cancelado', etc.
  Descrição?: string;
  Cliente?: string;
  Categoria?: string;
  SubCategoria?: string;
  FormaPagamento?: string;
  SaldoEmConta?: number;
  Conta?: string;
}

export interface CashFlowKPIsData {
  saldoAnterior: number;
  entradaTotal: number;
  saidaTotal: number;
  entradaRealizada: number;
  saidaRealizada: number;
  entradaPrevista: number;
  saidaPrevista: number;
  saldoAtual: number;
  saldoRealizado: number;
  entradaRealizadaCount: number;
  saidaRealizadaCount: number;
  entradaPrevistaCount: number;
  saidaPrevistaCount: number;
}

export interface DailyChartPoint {
  day: string; // Ex: '15/05'
  fullDate: string; // Ex: '15/05/2025'
  income: number;
  expense: number;
  dailyNetFlow: number;
  balance: number;
}
