export type GoalType = 
  | 'money' 
  | 'conversion' 
  | 'loss' 
  | 'ticket_count' 
  | 'avg_ticket' 
  | 'sla_min'
  | 'producao_dia'
  | 'horas_produzidas';

export interface UserGoal {
  id: string;
  type: GoalType;
  label: string;
  target: number;
  unit: string;
  categoria?: 'vendas' | 'producao' | 'qualidade' | 'geral';
}

export interface OperationalGoal {
  id: string;
  label: string;
  completed: boolean;
  observacao?: string;
}

export interface LeadSale {
  id: string;
  value: number;
  owner: string;
  stage: string;
  wonAt?: string;
  createdAt: string;
}
