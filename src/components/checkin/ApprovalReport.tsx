import type { OrdemServico, CheckIn, Cliente, Carro, Usuario } from '@/types/mecanicaflow';
import { Printer, CheckCircle2, Car, User, Gauge, AlertTriangle, Search, Receipt } from 'lucide-react';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';

interface ApprovalReportProps {
  os: OrdemServico;
  checkIn: CheckIn | undefined;
  cliente: Cliente | undefined;
  carro: Carro | undefined;
  mecanico: Usuario | undefined;
  onClose: () => void;
  onApprove?: () => void;
}

const AREA_LABELS: Record<string, string> = {
  frontal: 'Frontal', traseira: 'Traseira', lateral_esquerda: 'Lat. Esquerda',
  lateral_direita: 'Lat. Direita', teto: 'Teto', capô: 'Capô', porta_malas: 'Porta-malas',
};
const DANO_LABELS: Record<string, string> = {
  arranhao: 'Arranhão', amassado: 'Amassado', trinca: 'Trinca', faltante: 'Faltante', quebrado: 'Quebrado',
};
const SINTOMA_LABELS: Record<string, string> = {
  motor: 'Motor', suspensao: 'Suspensão', freios: 'Freios', eletrica: 'Elétrica',
  transmissao: 'Câmbio', ar_condicionado: 'A/C', direcao: 'Direção', pneus: 'Pneus', funilaria: 'Funilaria', outro: 'Outro',
};

export function ApprovalReport({ os, checkIn, cliente, carro, mecanico, onClose, onApprove }: ApprovalReportProps) {
  const { config } = useOficinaConfig();
  const totalPecas = os.itens.filter(i => i.tipo === 'peca').reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
  const totalServicos = os.itens.filter(i => i.tipo !== 'peca').reduce((s, i) => s + i.quantidade * i.valorUnitario, 0);
  const total = totalPecas + totalServicos;

  const handlePrint = () => window.print();

  return (
    <div className="max-w-4xl mx-auto">
      {/* Actions bar - hidden on print */}
      <div className="flex items-center gap-3 mb-4 print:hidden">
        <button onClick={onClose} className="text-sm text-primary hover:underline flex items-center gap-1">
          ← Voltar
        </button>
        <div className="flex-1" />
        <button onClick={handlePrint} className="touch-button flex items-center gap-2 px-5 py-2.5 bg-secondary text-secondary-foreground rounded-xl font-semibold text-sm hover:bg-secondary/80">
          <Printer className="w-4 h-4" /> Imprimir
        </button>
        {onApprove && !os.aprovadoPeloCliente && os.itens.length > 0 && (
          <button onClick={onApprove} className="touch-button flex items-center gap-2 px-5 py-2.5 bg-status-success text-status-success-foreground rounded-xl font-bold text-sm hover:opacity-90">
            <CheckCircle2 className="w-4 h-4" /> Aprovar Proposta
          </button>
        )}
      </div>

      {/* Report content */}
      <div className="bg-card border border-border rounded-xl overflow-hidden print:border-none print:bg-white print:text-black">
        {/* Header */}
        <div className="bg-primary/10 p-5 border-b border-border print:bg-gray-100">
          {/* Oficina header */}
          <div className="text-center mb-3 pb-3 border-b border-border/50">
            {config.logoUrl && (
              <img src={config.logoUrl} alt="Logo" className="h-12 mx-auto mb-2 object-contain" />
            )}
            <p className="text-lg font-black text-foreground print:text-black">{config.nome}</p>
            {config.cnpj && <p className="text-[10px] text-muted-foreground">CNPJ: {config.cnpj}</p>}
            {config.telefone && <p className="text-[10px] text-muted-foreground">📞 {config.telefone}</p>}
            {config.endereco && <p className="text-[10px] text-muted-foreground">{config.endereco}{config.cep ? `, CEP: ${config.cep}` : ''}</p>}
          </div>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-lg font-black text-foreground print:text-black">
                ORDEM DE SERVIÇO / ORÇAMENTO
              </h1>
              <p className="text-sm text-muted-foreground print:text-gray-600">
                OS #{String(os.numero).padStart(4, '0')} • {new Date(os.dataCriacao).toLocaleDateString('pt-BR')} às {new Date(os.dataCriacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground print:text-gray-500">Situação</p>
              <p className="text-sm font-bold text-primary print:text-black">
                {os.aprovadoPeloCliente ? '✅ Aprovado' : '⏳ Aguardando Aprovação'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Cliente + Veículo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <User className="w-3.5 h-3.5" /> Cliente
              </div>
              <div className="p-3 bg-secondary rounded-lg print:bg-gray-50 print:border">
                <p className="text-sm font-bold text-foreground print:text-black">{cliente?.nome || '—'}</p>
                <p className="text-xs text-muted-foreground">{cliente?.telefone}</p>
                {cliente?.cpfCnpj && <p className="text-xs text-muted-foreground">CPF/CNPJ: {cliente.cpfCnpj}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <Car className="w-3.5 h-3.5" /> Veículo
              </div>
              <div className="p-3 bg-secondary rounded-lg print:bg-gray-50 print:border">
                <p className="text-sm font-bold text-foreground print:text-black">{carro?.marca} {carro?.modelo} {carro?.ano}</p>
                <p className="text-xs text-muted-foreground font-mono">{carro?.placa} • {carro?.cor}</p>
                {mecanico && <p className="text-xs text-muted-foreground mt-1">Mecânico: {mecanico.nome}</p>}
              </div>
            </div>
          </div>

          {/* Check-in Data */}
          {checkIn && (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <Gauge className="w-3.5 h-3.5" /> Dados de Entrada
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 bg-secondary rounded-lg text-center print:bg-gray-50 print:border">
                    <p className="text-[10px] text-muted-foreground">KM</p>
                    <p className="text-sm font-bold font-mono text-foreground print:text-black">{checkIn.kmEntrada.toLocaleString()}</p>
                  </div>
                  <div className="p-2.5 bg-secondary rounded-lg text-center print:bg-gray-50 print:border">
                    <p className="text-[10px] text-muted-foreground">Combustível</p>
                    <p className="text-sm font-bold text-foreground print:text-black">{checkIn.nivelCombustivel}%</p>
                  </div>
                  <div className="p-2.5 bg-secondary rounded-lg text-center print:bg-gray-50 print:border">
                    <p className="text-[10px] text-muted-foreground">Avarias</p>
                    <p className="text-sm font-bold text-foreground print:text-black">{checkIn.danosExistentes.length}</p>
                  </div>
                  <div className="p-2.5 bg-secondary rounded-lg text-center print:bg-gray-50 print:border">
                    <p className="text-[10px] text-muted-foreground">Sintomas</p>
                    <p className="text-sm font-bold text-foreground print:text-black">{checkIn.sintomasRelatados.length}</p>
                  </div>
                </div>
              </div>

              {/* Checklist de avarias */}
              {checkIn.danosExistentes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5" /> Checklist de Avarias
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {checkIn.danosExistentes.map((d, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-secondary rounded-lg text-sm print:bg-gray-50 print:border">
                        <span className="text-status-warning">⚠</span>
                        <span className="text-foreground print:text-black">
                          {DANO_LABELS[d.tipo] || d.tipo} — {AREA_LABELS[d.area] || d.area}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sintomas */}
              {checkIn.sintomasRelatados.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Sintomas Relatados
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {checkIn.sintomasRelatados.map(s => (
                      <span key={s} className="px-3 py-1.5 bg-secondary rounded-lg text-xs font-semibold text-foreground print:bg-gray-50 print:border">
                        {SINTOMA_LABELS[s] || s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Relato do cliente */}
              {checkIn.descricaoProblema && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5" /> Problema Informado pelo Cliente
                  </div>
                  <div className="p-3 bg-secondary rounded-lg print:bg-gray-50 print:border">
                    <p className="text-sm text-foreground print:text-black whitespace-pre-line">{checkIn.descricaoProblema}</p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Diagnóstico */}
          {os.descricaoDiagnostico && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <Search className="w-3.5 h-3.5" /> Diagnóstico / Problema Constatado
              </div>
              <div className="p-3 bg-secondary rounded-lg print:bg-gray-50 print:border">
                <p className="text-sm text-foreground print:text-black whitespace-pre-line">{os.descricaoDiagnostico}</p>
              </div>
            </div>
          )}

          {/* Orçamento */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <Receipt className="w-3.5 h-3.5" /> Orçamento / Proposta
            </div>
            {os.itens.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum item no orçamento.</p>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden print:border-gray-300">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-secondary text-muted-foreground print:bg-gray-100 print:text-gray-600">
                      <th className="text-left p-2.5 font-semibold">Descrição</th>
                      <th className="text-center p-2.5 font-semibold w-16">Tipo</th>
                      <th className="text-center p-2.5 font-semibold w-12">Qtd</th>
                      <th className="text-right p-2.5 font-semibold w-24">Unit.</th>
                      <th className="text-right p-2.5 font-semibold w-28">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {os.itens.map(item => (
                      <tr key={item.id} className="border-t border-border print:border-gray-200">
                        <td className="p-2.5 text-foreground print:text-black">{item.descricao}</td>
                        <td className="p-2.5 text-center text-muted-foreground text-xs">
                          {item.tipo === 'peca' ? 'Peça' : item.tipo === 'mao_de_obra' ? 'M.O.' : 'Serv.'}
                        </td>
                        <td className="p-2.5 text-center font-mono text-foreground print:text-black">{item.quantidade}</td>
                        <td className="p-2.5 text-right font-mono text-foreground print:text-black">R$ {item.valorUnitario.toFixed(2)}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-foreground print:text-black">R$ {(item.quantidade * item.valorUnitario).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="border-t border-border p-3 space-y-1 bg-secondary/50 print:bg-gray-50">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Valor Produtos</span>
                    <span className="font-mono text-foreground print:text-black">R$ {totalPecas.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Valor Serviços</span>
                    <span className="font-mono text-foreground print:text-black">R$ {totalServicos.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-black pt-2 border-t border-border print:border-gray-300">
                    <span className="text-foreground print:text-black">TOTAL</span>
                    <span className="font-mono text-primary print:text-black">R$ {total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Assinatura */}
          <div className="pt-6 mt-6 border-t border-border print:border-gray-300">
            <div className="grid grid-cols-2 gap-8">
              <div className="text-center">
                <div className="border-b border-border print:border-gray-400 pb-12 mb-2" />
                <p className="text-xs text-muted-foreground print:text-gray-600">Assinatura do Cliente</p>
                <p className="text-xs text-muted-foreground print:text-gray-600">{cliente?.nome}</p>
              </div>
              <div className="text-center">
                <div className="border-b border-border print:border-gray-400 pb-12 mb-2" />
                <p className="text-xs text-muted-foreground print:text-gray-600">Assinatura do Responsável</p>
                <p className="text-xs text-muted-foreground print:text-gray-600">{mecanico?.nome || 'Oficina'}</p>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-4 print:text-gray-500">
              Este documento não é válido como recibo de pagamento. Validade da proposta: 15 dias.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}