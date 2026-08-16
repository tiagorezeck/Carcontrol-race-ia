export interface BankStatementTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // Positivo para entrada, Negativo para saída
  description: string;
  type: 'CREDIT' | 'DEBIT' | 'OTHER';
  memo?: string;
  checkNum?: string;
  fitId?: string;
  suggestedCategory?: string;
}

export interface BankStatement {
  bankId?: string;
  accountId?: string;
  startDate?: string;
  endDate?: string;
  transactions: BankStatementTransaction[];
  totalCredits: number;
  totalDebits: number;
  netTotal: number;
}

/**
 * Parser de arquivos OFX (Open Financial Exchange) padrão brasileiro.
 * Suporta formatos do Nubank, Itaú, Bradesco, Santander, BB, Inter, Stone, etc.
 */
export function parseOFX(ofxContent: string): BankStatement {
  const transactions: BankStatementTransaction[] = [];
  
  // Extrai blocos <STMTTRN>...</STMTTRN>
  const stmtTrnRegex = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>)|$)/gi;
  let match: RegExpExecArray | null;

  while ((match = stmtTrnRegex.exec(ofxContent)) !== null) {
    const block = match[1];

    const trnTypeMatch = block.match(/<TRNTYPE>([^\r\n<]+)/i);
    const dtPostedMatch = block.match(/<DTPOSTED>([^\r\n<]+)/i);
    const trnAmtMatch = block.match(/<TRNAMT>([^\r\n<]+)/i);
    const fitIdMatch = block.match(/<FITID>([^\r\n<]+)/i);
    const checkNumMatch = block.match(/<CHECKNUM>([^\r\n<]+)/i);
    const memoMatch = block.match(/<MEMO>([^\r\n<]+)/i);
    const nameMatch = block.match(/<NAME>([^\r\n<]+)/i);

    const rawType = trnTypeMatch ? trnTypeMatch[1].trim().toUpperCase() : 'OTHER';
    const rawDate = dtPostedMatch ? dtPostedMatch[1].trim() : '';
    const rawAmt = trnAmtMatch ? trnAmtMatch[1].trim() : '0';
    const fitId = fitIdMatch ? fitIdMatch[1].trim() : 'tx_' + Math.random().toString(36).substring(2, 9);
    const checkNum = checkNumMatch ? checkNumMatch[1].trim() : undefined;
    const memo = memoMatch ? memoMatch[1].trim() : '';
    const name = nameMatch ? nameMatch[1].trim() : '';

    // Formata Data YYYYMMDD... para YYYY-MM-DD
    let formattedDate = new Date().toISOString().split('T')[0];
    if (rawDate.length >= 8) {
      const year = rawDate.substring(0, 4);
      const month = rawDate.substring(4, 6);
      const day = rawDate.substring(6, 8);
      formattedDate = `${year}-${month}-${day}`;
    }

    const amount = parseFloat(rawAmt.replace(',', '.')) || 0;
    const description = (name || memo || 'Transação Bancária').trim();

    transactions.push({
      id: fitId,
      date: formattedDate,
      amount,
      description,
      type: amount >= 0 ? 'CREDIT' : 'DEBIT',
      memo: memo !== name ? memo : undefined,
      checkNum,
      fitId,
      suggestedCategory: suggestCategoryFromDescription(description)
    });
  }

  // Ordena por data (mais recente primeiro)
  transactions.sort((a, b) => b.date.localeCompare(a.date));

  const totalCredits = transactions.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalDebits = transactions.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);

  return {
    transactions,
    totalCredits,
    totalDebits,
    netTotal: totalCredits - totalDebits
  };
}

/**
 * Parser de arquivos CSV bancários.
 * Detecta delimitadores (vírgula, ponto e vírgula, tab) e colunas comuns.
 */
export function parseCSV(csvContent: string): BankStatement {
  const lines = csvContent.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length < 2) {
    return { transactions: [], totalCredits: 0, totalDebits: 0, netTotal: 0 };
  }

  // Detecta separador
  const firstLine = lines[0];
  const sep = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';
  
  const headers = firstLine.split(sep).map(h => h.trim().toLowerCase().replace(/["']/g, ''));
  
  // Identifica índices de colunas
  const dateIdx = headers.findIndex(h => h.includes('data') || h.includes('date') || h.includes('dt'));
  const descIdx = headers.findIndex(h => h.includes('desc') || h.includes('hist') || h.includes('memo') || h.includes('detalhe') || h.includes('lancamento') || h.includes('título'));
  const amountIdx = headers.findIndex(h => h.includes('valor') || h.includes('amount') || h.includes('quantia'));
  const typeIdx = headers.findIndex(h => h.includes('tipo') || h.includes('type') || h.includes('d/c') || h.includes('credito') || h.includes('debito'));

  const transactions: BankStatementTransaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map(c => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 2) continue;

    const rawDate = dateIdx >= 0 ? cols[dateIdx] : cols[0];
    const rawDesc = descIdx >= 0 ? cols[descIdx] : cols[1];
    const rawAmt = amountIdx >= 0 ? cols[amountIdx] : cols[2];
    const rawType = typeIdx >= 0 ? cols[typeIdx] : '';

    if (!rawDate && !rawAmt) continue;

    // Converte Data DD/MM/YYYY ou YYYY-MM-DD
    let formattedDate = new Date().toISOString().split('T')[0];
    if (rawDate) {
      if (rawDate.includes('/')) {
        const parts = rawDate.split('/');
        if (parts.length === 3) {
          const day = parts[0].padStart(2, '0');
          const month = parts[1].padStart(2, '0');
          const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
          formattedDate = `${year}-${month}-${day}`;
        }
      } else if (rawDate.includes('-')) {
        formattedDate = rawDate;
      }
    }

    // Trata valor
    const cleanAmtStr = (rawAmt || '0')
      .replace('R$', '')
      .replace(/\s+/g, '')
      .replace(/\./g, '') // remove separador milhar
      .replace(',', '.'); // ajusta decimal

    let amount = parseFloat(cleanAmtStr) || 0;
    
    // Ajusta sinal com base na coluna de tipo ou valor
    if (rawType.toLowerCase().includes('d') || rawType.toLowerCase().includes('deb')) {
      amount = -Math.abs(amount);
    } else if (rawType.toLowerCase().includes('c') || rawType.toLowerCase().includes('cred')) {
      amount = Math.abs(amount);
    }

    const description = rawDesc || 'Transação CSV';

    transactions.push({
      id: 'csv_' + i + '_' + Math.random().toString(36).substring(2, 7),
      date: formattedDate,
      amount,
      description,
      type: amount >= 0 ? 'CREDIT' : 'DEBIT',
      suggestedCategory: suggestCategoryFromDescription(description)
    });
  }

  transactions.sort((a, b) => b.date.localeCompare(a.date));

  const totalCredits = transactions.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalDebits = transactions.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);

  return {
    transactions,
    totalCredits,
    totalDebits,
    netTotal: totalCredits - totalDebits
  };
}

/**
 * Carlos IA Rule Engine: Sugere categoria do plano de contas baseada no texto da transação bancária.
 */
export function suggestCategoryFromDescription(desc: string): string {
  const d = desc.toLowerCase();
  
  // Tarifas & Impostos
  if (d.includes('tarifa') || d.includes('iof') || d.includes('anuidade') || d.includes('taxa') || d.includes('manutencao') || d.includes('encargos') || d.includes('juros')) {
    return 'Tarifas Bancárias e Juros';
  }
  if (d.includes('simples') || d.includes('darf') || d.includes('gps') || d.includes('tribut') || d.includes('imposto') || d.includes('fgts')) {
    return 'Impostos e Tributos';
  }

  // Peças & Autopeças
  if (d.includes('auto') || d.includes('pecas') || d.includes('peças') || d.includes('distribuidora') || d.includes('lubrificante') || d.includes('oleo') || d.includes('pneu') || d.includes('filtros') || d.includes('bosch') || d.includes('nakata')) {
    return 'Compra de Peças e Insumos';
  }

  // Utilidades & Infraestrutura
  if (d.includes('enel') || d.includes('cemig') || d.includes('luz') || d.includes('energia') || d.includes('copel') || d.includes('eletro')) {
    return 'Energia Elétrica';
  }
  if (d.includes('sabesp') || d.includes('sanepar') || d.includes('copasa') || d.includes('agua') || d.includes('água')) {
    return 'Água e Saneamento';
  }
  if (d.includes('internet') || d.includes('claro') || d.includes('vivo') || d.includes('tim') || d.includes('fibra') || d.includes('telef')) {
    return 'Telefonia e Internet';
  }
  if (d.includes('aluguel') || d.includes('imobiliaria') || d.includes('locacao')) {
    return 'Aluguel do Imóvel';
  }

  // Pessoal & Retirada
  if (d.includes('salario') || d.includes('folha') || d.includes('adiantamento') || d.includes('vale') || d.includes('comissao')) {
    return 'Salários e Encargos';
  }
  if (d.includes('pro-labore') || d.includes('retirada') || d.includes('socio') || d.includes('distribuicao de lucros')) {
    return 'Pró-Labore dos Sócios';
  }

  // Ferramentas & Equipamentos
  if (d.includes('maquina') || d.includes('elevador') || d.includes('ferramenta') || d.includes('scanner') || d.includes('gedore') || d.includes('tramontina')) {
    return 'Equipamentos e Ferramental';
  }

  // Vendas / Recebimentos de Clientes
  if (d.includes('pix recebido') || d.includes('ted recebida') || d.includes('deposito') || d.includes('venda') || d.includes('recebimento') || d.includes('cielo') || d.includes('rede') || d.includes('stone pagamentos') || d.includes('getnet')) {
    return 'Recebimento de Serviços e Vendas';
  }

  return 'Despesas Operacionais';
}
