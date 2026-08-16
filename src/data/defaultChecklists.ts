import type { TemplateChecklist } from '@/types/mecanicaflow';

export const DEFAULT_CHECKLIST_TEMPLATES: TemplateChecklist[] = [
  {
    id: 'tpl_revisao_geral',
    nome: 'Revisão Geral Completa',
    descricao: 'Inspeção multiponto de 32 itens para manutenção geral e preventiva.',
    ativo: true,
    grupos: ['Suspensão', 'Freios', 'Direção', 'Rodas e Pneus', 'Motor', 'Arrefecimento', 'Elétrica e Iluminação', 'Fluídos'],
    itens: [
      // Suspensão
      { id: 'item_1', nome: 'Amortecedores Dianteiros', grupo: 'Suspensão', ordem: 1, servicoNome: 'Substituição de Amortecedores Dianteiros', pecaAssociadaNome: 'Par de Amortecedores Dianteiros', tempoPadrao: 2.0 },
      { id: 'item_2', nome: 'Amortecedores Traseiros', grupo: 'Suspensão', ordem: 2, servicoNome: 'Substituição de Amortecedores Traseiros', pecaAssociadaNome: 'Par de Amortecedores Traseiros', tempoPadrao: 1.5 },
      { id: 'item_3', nome: 'Bandejas e Buchas', grupo: 'Suspensão', ordem: 3, servicoNome: 'Substituição de Bandejas/Buchas', pecaAssociadaNome: 'Kit de Buchas de Suspensão', tempoPadrao: 1.5 },
      { id: 'item_4', nome: 'Pivôs de Suspensão', grupo: 'Suspensão', ordem: 4, servicoNome: 'Substituição de Pivô de Suspensão', pecaAssociadaNome: 'Pivô de Suspensão', tempoPadrao: 1.0 },
      { id: 'item_5', nome: 'Bieletas', grupo: 'Suspensão', ordem: 5, servicoNome: 'Substituição de Bieletas', pecaAssociadaNome: 'Par de Bieletas', tempoPadrao: 0.8 },
      { id: 'item_6', nome: 'Molas', grupo: 'Suspensão', ordem: 6, servicoNome: 'Substituição de Molas Dianteiras/Traseiras', pecaAssociadaNome: 'Jogo de Molas', tempoPadrao: 2.0 },

      // Freios
      { id: 'item_7', nome: 'Pastilhas de Freio Dianteiras', grupo: 'Freios', ordem: 7, servicoNome: 'Troca de Pastilhas de Freio Dianteiras', pecaAssociadaNome: 'Jogo de Pastilhas Dianteiras', tempoPadrao: 1.0 },
      { id: 'item_8', nome: 'Discos de Freio Dianteiros', grupo: 'Freios', ordem: 8, servicoNome: 'Substituição de Discos de Freio Dianteiros', pecaAssociadaNome: 'Par de Discos de Freio Dianteiros', tempoPadrao: 1.2 },
      { id: 'item_9', nome: 'Pastilhas/Lonas Traseiras', grupo: 'Freios', ordem: 9, servicoNome: 'Troca de Pastilhas/Lonas Traseiras', pecaAssociadaNome: 'Jogo de Pastilhas/Lonas Traseiras', tempoPadrao: 1.2 },
      { id: 'item_10', nome: 'Fluido de Freio (Contaminação)', grupo: 'Freios', ordem: 10, servicoNome: 'Sangria e Troca de Fluido de Freio', pecaAssociadaNome: 'Fluido de Freio DOT4', tempoPadrao: 0.8 },
      { id: 'item_11', nome: 'Flexíveis de Freio', grupo: 'Freios', ordem: 11, servicoNome: 'Substituição de Flexíveis de Freio', pecaAssociadaNome: 'Jogo de Flexíveis de Freio', tempoPadrao: 1.0 },

      // Direção
      { id: 'item_12', nome: 'Terminais de Direção', grupo: 'Direção', ordem: 12, servicoNome: 'Substituição de Terminais de Direção', pecaAssociadaNome: 'Par de Terminais de Direção', tempoPadrao: 1.0 },
      { id: 'item_13', nome: 'Barras Axiais', grupo: 'Direção', ordem: 13, servicoNome: 'Substituição de Barras Axiais', pecaAssociadaNome: 'Par de Axiais de Direção', tempoPadrao: 1.2 },
      { id: 'item_14', nome: 'Caixa e Coifas de Direção', grupo: 'Direção', ordem: 14, servicoNome: 'Troca de Coifas da Caixa de Direção', pecaAssociadaNome: 'Kit de Coifas da Caixa', tempoPadrao: 1.5 },

      // Rodas e Pneus
      { id: 'item_15', nome: 'Pneus Dianteiros (Desgaste/TWI)', grupo: 'Rodas e Pneus', ordem: 15, servicoNome: 'Substituição e Montagem de Pneus Dianteiros', pecaAssociadaNome: 'Par de Pneus Dianteiros', tempoPadrao: 1.0 },
      { id: 'item_16', nome: 'Pneus Traseiros (Desgaste/TWI)', grupo: 'Rodas e Pneus', ordem: 16, servicoNome: 'Substituição e Montagem de Pneus Traseiros', pecaAssociadaNome: 'Par de Pneus Traseiros', tempoPadrao: 1.0 },
      { id: 'item_17', nome: 'Pneu Estepe e Kit de Emergência', grupo: 'Rodas e Pneus', ordem: 17, servicoNome: 'Reparo / Calibragem de Estepe', pecaAssociadaNome: 'Pneu Estepe / Válvula', tempoPadrao: 0.5 },

      // Motor
      { id: 'item_18', nome: 'Óleo do Motor (Nível e Cor)', grupo: 'Motor', ordem: 18, servicoNome: 'Troca de Óleo do Motor e Filtro', pecaAssociadaNome: 'Óleo Sintético 5W30 + Filtro', tempoPadrao: 0.8 },
      { id: 'item_19', nome: 'Filtro de Ar do Motor', grupo: 'Motor', ordem: 19, servicoNome: 'Substituição do Filtro de Ar do Motor', pecaAssociadaNome: 'Filtro de Ar do Motor', tempoPadrao: 0.3 },
      { id: 'item_20', nome: 'Filtro de Combustível', grupo: 'Motor', ordem: 20, servicoNome: 'Substituição do Filtro de Combustível', pecaAssociadaNome: 'Filtro de Combustível', tempoPadrao: 0.4 },
      { id: 'item_21', nome: 'Velas de Ignição e Cabos', grupo: 'Motor', ordem: 21, servicoNome: 'Troca de Velas e Cabos de Ignição', pecaAssociadaNome: 'Jogo de Velas de Ignição', tempoPadrao: 0.8 },
      { id: 'item_22', nome: 'Correia Dentada / De Acessórios', grupo: 'Motor', ordem: 22, servicoNome: 'Troca do Kit de Correia Dentada e Tensores', pecaAssociadaNome: 'Kit Correia Dentada + Tensionador', tempoPadrao: 2.5 },

      // Arrefecimento
      { id: 'item_23', nome: 'Nível e Qualidade do Aditivo', grupo: 'Arrefecimento', ordem: 23, servicoNome: 'Limpeza do Sistema de Arrefecimento e Aditivo', pecaAssociadaNome: 'Aditivo para Radiador Orgânico', tempoPadrao: 1.2 },
      { id: 'item_24', nome: 'Radiador e Mangueiras', grupo: 'Arrefecimento', ordem: 24, servicoNome: 'Substituição de Mangueiras / Radiador', pecaAssociadaNome: 'Jogo de Mangueiras do Radiador', tempoPadrao: 1.5 },
      { id: 'item_25', nome: 'Bomba d’Água (Vazamentos)', grupo: 'Arrefecimento', ordem: 25, servicoNome: 'Substituição da Bomba d’Água', pecaAssociadaNome: 'Bomba d’Água', tempoPadrao: 2.0 },

      // Elétrica e Iluminação
      { id: 'item_26', nome: 'Bateria e Alternador (Teste Carga)', grupo: 'Elétrica e Iluminação', ordem: 26, servicoNome: 'Substituição de Bateria Automotiva', pecaAssociadaNome: 'Bateria 60Ah Selada', tempoPadrao: 0.5 },
      { id: 'item_27', nome: 'Faróis Alto / Baixo / Milha', grupo: 'Elétrica e Iluminação', ordem: 27, servicoNome: 'Troca de Lâmpadas dos Faróis', pecaAssociadaNome: 'Lâmpada H7 / H4 Super Branca', tempoPadrao: 0.4 },
      { id: 'item_28', nome: 'Luzes de Freio / Ré / Setas', grupo: 'Elétrica e Iluminação', ordem: 28, servicoNome: 'Troca de Lâmpadas de Sinalização', pecaAssociadaNome: 'Kit de Lâmpadas de Sinalização', tempoPadrao: 0.3 },
      { id: 'item_29', nome: 'Palhetas do Limpador de Pára-brisa', grupo: 'Elétrica e Iluminação', ordem: 29, servicoNome: 'Troca de Palhetas do Limpador', pecaAssociadaNome: 'Par de Palhetas Silicone', tempoPadrao: 0.2 },

      // Fluídos
      { id: 'item_30', nome: 'Fluido de Direção Hidráulica', grupo: 'Fluídos', ordem: 30, servicoNome: 'Troca de Fluido de Direção Hidráulica', pecaAssociadaNome: 'Fluido ATF / Direção', tempoPadrao: 0.6 },
      { id: 'item_31', nome: 'Óleo da Transmissão / Câmbio', grupo: 'Fluídos', ordem: 31, servicoNome: 'Troca de Óleo da Transmissão', pecaAssociadaNome: 'Óleo de Câmbio / Transmissão', tempoPadrao: 1.5 },
      { id: 'item_32', nome: 'Filtro de Cabine / Ar Condicionado', grupo: 'Fluídos', ordem: 32, servicoNome: 'Higienização e Troca do Filtro de Cabine', pecaAssociadaNome: 'Filtro de Ar Condicionado', tempoPadrao: 0.5 },
    ]
  },
  {
    id: 'tpl_freios_suspensao',
    nome: 'Inspeção Rápida de Freios & Suspensão',
    descricao: 'Inspeção focada no sistema de rodagem, amortecimento e frenagem.',
    ativo: true,
    grupos: ['Suspensão', 'Freios', 'Rodas e Pneus'],
    itens: [
      { id: 'f_1', nome: 'Pastilhas de Freio Dianteiras', grupo: 'Freios', ordem: 1 },
      { id: 'f_2', nome: 'Discos de Freio Dianteiros', grupo: 'Freios', ordem: 2 },
      { id: 'f_3', nome: 'Fluido de Freio (Ponto de Ebulição)', grupo: 'Freios', ordem: 3 },
      { id: 's_1', nome: 'Amortecedores e Batentes', grupo: 'Suspensão', ordem: 4 },
      { id: 's_2', nome: 'Bandejas, Buchas e Pivôs', grupo: 'Suspensão', ordem: 5 },
      { id: 's_3', nome: 'Bieletas e Barra Estabilizadora', grupo: 'Suspensão', ordem: 6 },
      { id: 'r_1', nome: 'Estado dos Pneus e Alinhamento', grupo: 'Rodas e Pneus', ordem: 7 },
    ]
  },
  {
    id: 'tpl_manutencao_preventiva',
    nome: 'Manutenção Preventiva de Troca de Óleo e Filtros',
    descricao: 'Verificação rápida de níveis, vazamentos e filtros principais.',
    ativo: true,
    grupos: ['Motor', 'Fluídos', 'Arrefecimento'],
    itens: [
      { id: 'p_1', nome: 'Nível e Estado do Óleo do Motor', grupo: 'Motor', ordem: 1 },
      { id: 'p_2', nome: 'Filtro de Óleo do Motor', grupo: 'Motor', ordem: 2 },
      { id: 'p_3', nome: 'Filtro de Ar do Motor', grupo: 'Motor', ordem: 3 },
      { id: 'p_4', nome: 'Filtro de Ar Condicionado (Cabine)', grupo: 'Fluídos', ordem: 4 },
      { id: 'p_5', nome: 'Nível do Fluido do Arrefecimento', grupo: 'Arrefecimento', ordem: 5 },
      { id: 'p_6', nome: 'Palhetas e Água do Pára-brisa', grupo: 'Fluídos', ordem: 6 },
    ]
  }
];
