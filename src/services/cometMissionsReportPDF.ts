import { CometMission, HistoricoMetasDia } from '@/types/cometRace';
import { MecanicaFlowData } from '@/types/mecanicaflow';

interface ReportFilters {
  periodo: 'hoje' | '7dias' | '30dias' | 'todos';
  colaboradorId?: string; // 'todos' ou ID específico
}

export function generateMissionsPDF(
  historico: HistoricoMetasDia[],
  missoesHoje: CometMission[],
  appData: MecanicaFlowData,
  filters: ReportFilters = { periodo: 'todos', colaboradorId: 'todos' }
) {
  // Monta lista de dias a incluir
  const hojeStr = new Date().toISOString().split('T')[0];
  const hojeSnapshot: HistoricoMetasDia = {
    data: hojeStr,
    faturamentoReal: missoesHoje.find(m => m.categoria === 'faturamento_dia')?.progressoAtual || 0,
    faturamentoMeta: missoesHoje.find(m => m.categoria === 'faturamento_dia')?.progressoTotal || 3500,
    entregasReal: missoesHoje.find(m => m.categoria === 'entregas_podio' && m.escopo === 'geral')?.progressoAtual || 0,
    entregasMeta: missoesHoje.find(m => m.categoria === 'entregas_podio' && m.escopo === 'geral')?.progressoTotal || 5,
    aprovacoesReal: missoesHoje.find(m => m.categoria === 'orcamentos_aprovados')?.progressoAtual || 0,
    aprovacoesMeta: missoesHoje.find(m => m.categoria === 'orcamentos_aprovados')?.progressoTotal || 4,
    checkinsReal: missoesHoje.find(m => m.categoria === 'checkins_dia')?.progressoAtual || 0,
    taxaAtingimentoGeral: Math.round(
      (missoesHoje.filter(m => m.concluida || m.progressoAtual >= m.progressoTotal).length / (missoesHoje.length || 1)) * 100
    ),
    missoes: missoesHoje
  };

  // Junta o histórico existente com o dia de hoje (sem duplicar)
  const todosDiasMap = new Map<string, HistoricoMetasDia>();
  (historico || []).forEach(h => todosDiasMap.set(h.data, h));
  todosDiasMap.set(hojeStr, hojeSnapshot);

  let diasFiltrados = Array.from(todosDiasMap.values()).sort((a, b) => b.data.localeCompare(a.data));

  if (filters.periodo === 'hoje') {
    diasFiltrados = diasFiltrados.filter(d => d.data === hojeStr);
  } else if (filters.periodo === '7dias') {
    const seteDiasAtras = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    diasFiltrados = diasFiltrados.filter(d => d.data >= seteDiasAtras);
  } else if (filters.periodo === '30dias') {
    const trintaDiasAtras = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    diasFiltrados = diasFiltrados.filter(d => d.data >= trintaDiasAtras);
  }

  // Obter colaboradores
  const colaboradores = appData.usuarios?.filter(u => u.role === 'mecanico' || u.role === 'gerente' || u.nome) || [];
  const nomeOficina = appData.oficinaConfig?.nomeOficina || 'COMET RACE CONTROL';
  const dataEmissao = new Date().toLocaleString('pt-BR');

  // Cálculos Consolidados
  const totalDias = diasFiltrados.length;
  const totalFaturamento = diasFiltrados.reduce((acc, d) => acc + d.faturamentoReal, 0);
  const mediaFaturamento = totalDias > 0 ? totalFaturamento / totalDias : 0;
  const totalEntregas = diasFiltrados.reduce((acc, d) => acc + d.entregasReal, 0);
  const mediaAtingimento = totalDias > 0 ? Math.round(diasFiltrados.reduce((acc, d) => acc + d.taxaAtingimentoGeral, 0) / totalDias) : 0;

  // Montar HTML para impressão / salvar PDF
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Por favor, permita popups para gerar e imprimir o relatório em PDF.');
    return;
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>Relatório Executivo de Metas & Performance - ${nomeOficina}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
          background: #ffffff;
          padding: 28px;
          font-size: 11px;
          line-height: 1.4;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 2px solid #0f172a;
          padding-bottom: 16px;
          margin-bottom: 20px;
        }
        .logo-title {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .brand-badge {
          background: #0f172a;
          color: #ffffff;
          font-weight: 900;
          font-size: 14px;
          padding: 6px 12px;
          border-radius: 8px;
          letter-spacing: 1px;
        }
        .title h1 {
          font-size: 18px;
          font-weight: 900;
          color: #0f172a;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .title p {
          font-size: 11px;
          color: #64748b;
          font-weight: 500;
        }
        .meta-info {
          text-align: right;
          font-size: 10px;
          color: #64748b;
        }
        .meta-info strong {
          color: #0f172a;
        }

        /* KPI Cards */
        .kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
          margin-bottom: 24px;
        }
        .kpi-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 12px 14px;
        }
        .kpi-card.highlight {
          background: #f0fdf4;
          border-color: #bbf7d0;
        }
        .kpi-label {
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
          color: #64748b;
          letter-spacing: 0.5px;
          margin-bottom: 4px;
        }
        .kpi-val {
          font-size: 18px;
          font-weight: 900;
          color: #0f172a;
          font-family: monospace;
        }
        .kpi-card.highlight .kpi-val {
          color: #16a34a;
        }

        /* Section Titles */
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 24px;
          margin-bottom: 10px;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 6px;
        }
        .section-header h2 {
          font-size: 13px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: #0f172a;
        }
        .section-header span {
          font-size: 10px;
          color: #64748b;
          font-weight: bold;
        }

        /* Tables */
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
          font-size: 10.5px;
        }
        th {
          background: #f1f5f9;
          color: #475569;
          font-weight: 800;
          text-transform: uppercase;
          font-size: 9px;
          letter-spacing: 0.5px;
          padding: 8px 10px;
          text-align: left;
          border-top: 1px solid #e2e8f0;
          border-bottom: 1px solid #cbd5e1;
        }
        td {
          padding: 8px 10px;
          border-bottom: 1px solid #f1f5f9;
          color: #334155;
        }
        tr:nth-child(even) td {
          background: #fafafa;
        }
        .status-badge {
          display: inline-block;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
        }
        .status-ok {
          background: #dcfce7;
          color: #15803d;
          border: 1px solid #bbf7d0;
        }
        .status-miss {
          background: #fee2e2;
          color: #b91c1c;
          border: 1px solid #fecaca;
        }
        .status-prog {
          background: #fef3c7;
          color: #b45309;
          border: 1px solid #fde68a;
        }

        /* Colaboradores Cards */
        .colab-section {
          margin-top: 20px;
          page-break-inside: avoid;
        }
        .colab-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 14px;
          margin-bottom: 14px;
        }
        .colab-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
          padding-bottom: 8px;
          border-bottom: 1px dashed #e2e8f0;
        }
        .colab-name {
          font-size: 12px;
          font-weight: 900;
          color: #0f172a;
        }
        .colab-stats {
          font-size: 10px;
          color: #64748b;
          font-weight: bold;
        }

        /* Footer */
        .footer {
          margin-top: 30px;
          border-top: 1px solid #cbd5e1;
          padding-top: 12px;
          display: flex;
          justify-content: space-between;
          color: #94a3b8;
          font-size: 9px;
        }

        @media print {
          body { padding: 12mm; }
          .no-print { display: none; }
          button { display: none; }
        }
      </style>
    </head>
    <body>
      
      <!-- Top Action Bar for screen view -->
      <div class="no-print" style="background: #0f172a; color: white; padding: 12px 20px; border-radius: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-weight: bold;">⚡ Relatório Executivo Gerado Pronto para Impressão / Salvar em PDF</span>
        <button onclick="window.print()" style="background: #22c55e; color: white; border: none; padding: 8px 18px; border-radius: 8px; font-weight: bold; cursor: pointer;">
          🖨️ IMPRIMIR / SALVAR PDF
        </button>
      </div>

      <!-- Relatório Header -->
      <div class="header">
        <div class="logo-title">
          <div class="brand-badge">🏁 COMET RACE</div>
          <div class="title">
            <h1>Relatório Executivo de Metas & Performance</h1>
            <p>${nomeOficina} • Sistema MecânicaFlow</p>
          </div>
        </div>
        <div class="meta-info">
          <div>Emissão: <strong>${dataEmissao}</strong></div>
          <div>Período: <strong>${filters.periodo.toUpperCase()} (${totalDias} dia(s) analisado(s))</strong></div>
        </div>
      </div>

      <!-- KPIs Consolidados -->
      <div class="kpi-grid">
        <div class="kpi-card highlight">
          <div class="kpi-label">Taxa Média de Atingimento</div>
          <div class="kpi-val">${mediaAtingimento}%</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Faturamento Total Realizado</div>
          <div class="kpi-val">R$ ${totalFaturamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Veículos Entregues no Pódio</div>
          <div class="kpi-val">${totalEntregas} carros</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Média Faturamento / Dia</div>
          <div class="kpi-val">R$ ${mediaFaturamento.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <!-- HISTÓRICO GERAL DIA A DIA -->
      <div class="section-header">
        <h2>1. Visão Geral Diária (Metas da Oficina)</h2>
        <span>Consolidado por Data</span>
      </div>

      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Faturamento Real / Meta</th>
            <th>Entregas (Pódio)</th>
            <th>Orçamentos Aprovados</th>
            <th>Check-ins</th>
            <th>Atingimento</th>
            <th>Status Geral</th>
          </tr>
        </thead>
        <tbody>
          ${diasFiltrados.map(d => {
            const atingiuFat = d.faturamentoReal >= d.faturamentoMeta;
            const dataFmt = d.data.split('-').reverse().join('/');
            return `
              <tr>
                <td><strong>${dataFmt}</strong></td>
                <td>
                  <strong style="color: ${atingiuFat ? '#16a34a' : '#0f172a'}">R$ ${d.faturamentoReal.toFixed(2)}</strong> / 
                  <span style="color: #64748b">R$ ${d.faturamentoMeta.toFixed(2)}</span>
                </td>
                <td>${d.entregasReal} / ${d.entregasMeta}</td>
                <td>${d.aprovacoesReal} / ${d.aprovacoesMeta}</td>
                <td>${d.checkinsReal}</td>
                <td><strong>${d.taxaAtingimentoGeral}%</strong></td>
                <td>
                  <span class="status-badge ${d.taxaAtingimentoGeral >= 100 ? 'status-ok' : d.taxaAtingimentoGeral >= 60 ? 'status-prog' : 'status-miss'}">
                    ${d.taxaAtingimentoGeral >= 100 ? 'Superada ✓' : d.taxaAtingimentoGeral >= 60 ? 'Parcial' : 'Não Atingida ✗'}
                  </span>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <!-- DESEMPENHO INDIVIDUAL POR COLABORADOR -->
      <div class="section-header" style="margin-top: 30px;">
        <h2>2. Metas e Performance Individual por Colaborador</h2>
        <span>Auditoria de Metas Destinadas</span>
      </div>

      <div class="colab-section">
        ${colaboradores.map(colab => {
          // Coleta todas as missões atribuídas a este colaborador em todos os dias analisados
          const missoesColab: { data: string; missao: CometMission }[] = [];
          diasFiltrados.forEach(d => {
            (d.missoes || []).forEach(m => {
              if (
                m.escopo === 'individual' && 
                (m.colaboradorId === colab.id || m.colaboradorNome?.toLowerCase() === colab.nome?.toLowerCase())
              ) {
                missoesColab.push({ data: d.data, missao: m });
              }
            });
          });

          const totalAtribuidas = missoesColab.length;
          const concluidas = missoesColab.filter(m => m.missao.concluida || m.missao.progressoAtual >= m.missao.progressoTotal).length;
          const pctColab = totalAtribuidas > 0 ? Math.round((concluidas / totalAtribuidas) * 100) : 100;
          const totalXp = missoesColab.filter(m => m.missao.concluida).reduce((acc, m) => acc + m.missao.recompensaXp, 0);
          const totalPts = missoesColab.filter(m => m.missao.concluida).reduce((acc, m) => acc + m.missao.recompensaPts, 0);

          return `
            <div class="colab-card">
              <div class="colab-header">
                <div>
                  <span class="colab-name">👤 ${colab.nome}</span>
                  <span style="font-size: 10px; color: #64748b; margin-left: 6px;">(${colab.cargo || 'Mecânico / Piloto'})</span>
                </div>
                <div class="colab-stats">
                  Metas: <strong>${concluidas} / ${totalAtribuidas} Cumpridas (${pctColab}%)</strong> • XP Ganho: <strong>+${totalXp} XP</strong> • Pontos: <strong>+${totalPts} Pts</strong>
                </div>
              </div>

              ${missoesColab.length > 0 ? `
                <table>
                  <thead>
                    <tr>
                      <th style="width: 80px;">Data</th>
                      <th>Missão / Meta Atribuída</th>
                      <th>Prazo / Horário</th>
                      <th>Veículo / OS</th>
                      <th>Progresso</th>
                      <th>Recompensa</th>
                      <th style="width: 100px;">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${missoesColab.map(item => {
                      const m = item.missao;
                      const isOk = m.concluida || m.progressoAtual >= m.progressoTotal;
                      const dataFmt = item.data.split('-').reverse().join('/');
                      return `
                        <tr>
                          <td>${dataFmt}</td>
                          <td><strong>${m.titulo}</strong>${m.descricao ? `<br><span style="color: #64748b; font-size: 9.5px;">${m.descricao}</span>` : ''}</td>
                          <td>${m.horarioLimite ? `⏰ Até as ${m.horarioLimite}` : 'Durante o dia'}</td>
                          <td>${m.veiculoPlaca || (m.osNumero ? `OS #${m.osNumero}` : '—')}</td>
                          <td>${m.progressoAtual} / ${m.progressoTotal} ${m.unidade || ''}</td>
                          <td>+${m.recompensaXp} XP / +${m.recompensaPts} Pts</td>
                          <td>
                            <span class="status-badge ${isOk ? 'status-ok' : 'status-miss'}">
                              ${isOk ? 'CUMPRIDA ✓' : 'NÃO ATINGIDA ✗'}
                            </span>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              ` : `
                <div style="font-size: 10px; color: #94a3b8; font-style: italic; padding: 4px 0;">
                  Nenhuma meta específica com atribuição direta registrada para este colaborador no período selecionado.
                </div>
              `}
            </div>
          `;
        }).join('')}
      </div>

      <!-- Footer / Assinatura -->
      <div class="footer">
        <div>MecânicaFlow • Race Control Pit Wall Telemetry System</div>
        <div>Documento para Auditoria e Gestão de Produtividade • Página 1 de 1</div>
      </div>

    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
