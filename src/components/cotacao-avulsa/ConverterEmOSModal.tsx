"use client";

import React, { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import type { 
  CotacaoAvulsa, 
  Cliente, 
  Carro, 
  OrdemServico, 
  CheckIn 
} from '@/types/mecanicaflow';
import { 
  X, Check, Zap, User, Car as CarIcon, 
  ArrowRight, ShieldCheck, FileCheck, Phone, Mail, MapPin, Hash, Sparkles 
} from 'lucide-react';
import { generateNextOSNumber } from '@/utils/osNumber';
import { convertCAItemsToOSItems, calculateCATotals } from '@/utils/cotacaoAvulsaUtils';
import { toast } from 'sonner';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cotacao: CotacaoAvulsa;
  onConverted?: (os: OrdemServico) => void;
}

export function ConverterEmOSModal({ isOpen, onClose, cotacao, onConverted }: Props) {
  const { data, setData } = useApp();
  const navigate = useNavigate();

  // Se o cliente já existia, podemos converter direto; se foi lead rápido, coletamos os complementares
  const existingCliente = cotacao.clienteId ? data.clientes.find(c => c.id === cotacao.clienteId) : null;
  const isQuickLead = !cotacao.isClienteExistente || !existingCliente;

  // Campos do Cliente
  const [nome, setNome] = useState(cotacao.clienteNome || '');
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [telefone, setTelefone] = useState(cotacao.clienteTelefone || '');
  const [email, setEmail] = useState(cotacao.clienteEmail || '');
  const [cep, setCep] = useState('');
  const [endereco, setEndereco] = useState('');
  const [numero, setNumero] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('RJ');

  // Campos do Veículo
  const [modelo, setModelo] = useState(cotacao.veiculoModelo || '');
  const [placa, setPlaca] = useState(cotacao.veiculoPlaca || '');
  const [marca, setMarca] = useState(cotacao.veiculoMarca || '');
  const [ano, setAno] = useState<number | undefined>(cotacao.veiculoAno);
  const [cor, setCor] = useState('Prata');
  const [km, setKm] = useState<number>(cotacao.veiculoKm || 0);
  const [combustivel, setCombustivel] = useState('Flex');

  // Status inicial do fluxo na Oficina
  const isApproved = cotacao.status === 'aprovado' || !!cotacao.assinaturaClienteUrl;
  const [etapaInicial, setEtapaInicial] = useState<string>(isApproved ? 'wf_liberado' : 'wf_orcamento');

  const handleConvert = () => {
    if (!nome.trim()) {
      toast.error('Informe o nome completo do cliente.');
      return;
    }
    if (!modelo.trim()) {
      toast.error('Informe o modelo do veículo.');
      return;
    }

    const nowIso = new Date().toISOString();
    let finalClienteId = cotacao.clienteId;
    let finalCarroId = cotacao.carroId;

    const novosClientes = [...data.clientes];
    const novosCarros = [...data.carros];

    // 1. Cadastra Cliente se não existir
    if (!finalClienteId || !data.clientes.some(c => c.id === finalClienteId)) {
      finalClienteId = `CLI-${Date.now()}`;
      const novoCliente: Cliente = {
        id: finalClienteId,
        nome: nome.trim(),
        tipoPessoa: cpfCnpj.length > 14 ? 'juridica' : 'fisica',
        cpfCnpj: cpfCnpj.trim() || undefined,
        telefone: telefone.trim(),
        email: email.trim() || undefined,
        cep: cep.trim() || undefined,
        endereco: endereco.trim() || undefined,
        numero: numero.trim() || undefined,
        bairro: bairro.trim() || undefined,
        cidade: cidade.trim() || undefined,
        estado: estado.trim() || undefined,
        dataCadastro: nowIso,
        origem: 'Cotação Avulsa (Lead Rápido)'
      };
      novosClientes.push(novoCliente);
    }

    // 2. Cadastra Carro se não existir
    if (!finalCarroId || !data.carros.some(c => c.id === finalCarroId)) {
      finalCarroId = `CAR-${Date.now()}`;
      const novoCarro: Carro = {
        id: finalCarroId,
        clienteId: finalClienteId,
        modelo: modelo.trim(),
        placa: placa.trim().toUpperCase() || 'SEM-PLACA',
        marca: marca.trim() || undefined,
        ano: ano,
        cor: cor.trim() || undefined,
        km: km,
        combustivel: combustivel || 'Flex'
      };
      novosCarros.push(novoCarro);
    }

    // 3. Gera número sequencial de OS no padrão YYYY0001
    const nextOSNum = generateNextOSNumber(data.ordensServico || []);
    const osId = `OS-${Date.now()}`;
    const checkInId = `CHK-${Date.now()}`;

    // 4. Converte Itens
    const osItems = convertCAItemsToOSItems(cotacao.itens || []);

    // 5. Cria Objeto Check-in
    const novoCheckIn: CheckIn = {
      id: checkInId,
      clienteId: finalClienteId,
      carroId: finalCarroId,
      data: nowIso,
      kmEntrada: km,
      nivelCombustivel: '1/2',
      motivoVisita: `Convertido da Cotação Avulsa ${cotacao.codigo}`,
      itensOpcionais: ['Documento'],
      fotosAvarias: [],
      assinaturaUrl: cotacao.assinaturaClienteUrl,
      responsavelNome: cotacao.responsavelComercialNome || cotacao.vendedorResponsavel || 'Atendimento Comercial'
    };

    // 6. Cria Objeto Ordem de Serviço
    const novaOS: OrdemServico = {
      id: osId,
      numero: nextOSNum,
      checkInId: checkInId,
      clienteId: finalClienteId,
      carroId: finalCarroId,
      status: etapaInicial,
      dataCriacao: nowIso,
      dataPrevisaoEntrega: cotacao.previsaoEntrega,
      itens: osItems,
      descontoAdicionalGeral: cotacao.descontoAdicionalGeral,
      tipoDescontoAdicionalGeral: cotacao.tipoDescontoAdicionalGeral,
      formaPagamento: cotacao.formaPagamento,
      comentariosCotacao: cotacao.observacoes ? `[Origem ${cotacao.codigo}]: ${cotacao.observacoes}` : undefined,
      validadeDias: cotacao.validadeDias,
      dataValidade: cotacao.dataValidade,
      assinaturaClienteUrl: cotacao.assinaturaClienteUrl,
      assinaturaClienteData: cotacao.assinaturaClienteData,
      assinaturaResponsavelUrl: cotacao.assinaturaResponsavelUrl,
      assinaturaResponsavelData: cotacao.assinaturaResponsavelData,
      responsavelComercialNome: cotacao.responsavelComercialNome || cotacao.vendedorResponsavel,
      historicoEtapas: [
        {
          id: crypto.randomUUID(),
          etapa: etapaInicial,
          data: nowIso,
          usuario: cotacao.vendedorResponsavel || 'Atendimento Comercial',
          observacao: `OS gerada a partir da Cotação Avulsa ${cotacao.codigo}.`
        }
      ]
    };

    // 7. Atualiza CA marcando como convertida
    const cotacoesAtualizadas = (data.cotacoesAvulsas || []).map(c => {
      if (c.id === cotacao.id) {
        return {
          ...c,
          status: 'convertido_os' as const,
          osGeradaId: osId,
          osGeradaNumero: nextOSNum,
          dataConversaoOS: nowIso,
          ultimaInteracao: nowIso,
          historicoInteracoes: [
            ...(c.historicoInteracoes || []),
            {
              id: crypto.randomUUID(),
              data: nowIso,
              usuario: cotacao.vendedorResponsavel || 'Atendimento Comercial',
              tipo: 'conversao_os' as const,
              descricao: `Cotação convertida com sucesso na Ordem de Serviço OS #${nextOSNum}.`
            }
          ]
        };
      }
      return c;
    });

    setData(prev => ({
      ...prev,
      clientes: novosClientes,
      carros: novosCarros,
      checkIns: [novoCheckIn, ...(prev.checkIns || [])],
      ordensServico: [novaOS, ...(prev.ordensServico || [])],
      contadorOS: Math.max(prev.contadorOS || 0, nextOSNum),
      cotacoesAvulsas: cotacoesAtualizadas
    }));

    toast.success(`🎉 Cotação convertida com sucesso na OS #${nextOSNum}! Redirecionando...`);
    
    if (onConverted) {
      onConverted(novaOS);
    }
    onClose();

    // Redireciona para o Check-in com a OS aberta
    setTimeout(() => {
      navigate(`/checkin?osId=${osId}`);
    }, 400);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border bg-emerald-500/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-md">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-foreground">
                  Transformar em Ordem de Serviço
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono font-black text-xs">
                  {cotacao.codigo}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {isQuickLead 
                  ? 'Complete os dados do cliente e veículo para abrir a OS oficial.' 
                  : 'Confirme a abertura da Ordem de Serviço vinculada ao cadastro.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-secondary rounded-xl text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          
          {/* Card Resumo do Orçamento */}
          <div className="p-4 rounded-2xl bg-secondary/30 border border-border flex items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-bold text-foreground">{cotacao.clienteNome} • {cotacao.veiculoModelo}</p>
              <p className="text-muted-foreground">{cotacao.itens?.length || 0} itens na proposta avulsa</p>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">Valor Estimado:</span>
              <span className="text-base font-black text-primary font-mono">
                R$ {calculateCATotals(cotacao).totalGeralFinal.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Dados do Cliente */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-foreground uppercase tracking-wider">
              <User className="w-4 h-4 text-primary" />
              <span>Cadastro do Cliente</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Nome Completo *</label>
                <input
                  type="text"
                  value={nome}
                  onChange={e => setNome(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">CPF ou CNPJ</label>
                <input
                  type="text"
                  value={cpfCnpj}
                  onChange={e => setCpfCnpj(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">WhatsApp / Telefone</label>
                <input
                  type="text"
                  value={telefone}
                  onChange={e => setTelefone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">E-mail</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                />
              </div>
            </div>

            {/* Endereço Rápido */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={endereco}
                  onChange={e => setEndereco(e.target.value)}
                  placeholder="Endereço (Rua, Av...)"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                />
              </div>
              <div>
                <input
                  type="text"
                  value={cidade}
                  onChange={e => setCidade(e.target.value)}
                  placeholder="Cidade"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground"
                />
              </div>
            </div>
          </div>

          {/* Dados do Veículo */}
          <div className="space-y-3 pt-2 border-t border-border">
            <div className="flex items-center gap-2 text-xs font-black text-foreground uppercase tracking-wider">
              <CarIcon className="w-4 h-4 text-primary" />
              <span>Dados do Veículo & Entrada</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Modelo do Carro *</label>
                <input
                  type="text"
                  value={modelo}
                  onChange={e => setModelo(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Placa *</label>
                <input
                  type="text"
                  value={placa}
                  onChange={e => setPlaca(e.target.value.toUpperCase())}
                  placeholder="ABC-1234"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground uppercase font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">Km Atual de Entrada</label>
                <input
                  type="number"
                  min="0"
                  value={km || ''}
                  onChange={e => setKm(parseInt(e.target.value, 10) || 0)}
                  placeholder="Ex: 85000"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-card border border-border text-foreground font-bold"
                />
              </div>
            </div>
          </div>

          {/* Etapa Inicial no Workflow */}
          <div className="space-y-2 pt-2 border-t border-border">
            <label className="text-xs font-bold text-muted-foreground block">Etapa Inicial na Oficina:</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEtapaInicial('wf_orcamento')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  etapaInicial === 'wf_orcamento'
                    ? 'border-primary bg-primary/10 text-primary shadow-xs font-bold'
                    : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                }`}
              >
                <p className="text-xs font-black">Orçamento / Cotação Formal</p>
                <p className="text-[11px] opacity-80">Permite cotar fornecedores e revisar diagnóstico</p>
              </button>

              <button
                type="button"
                onClick={() => setEtapaInicial('wf_liberado')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  etapaInicial === 'wf_liberado'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 shadow-xs font-bold'
                    : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                }`}
              >
                <p className="text-xs font-black flex items-center gap-1">
                  Liberado para Execução
                  {isApproved && <span className="text-[10px] px-1 bg-emerald-600 text-white rounded">Aprovado</span>}
                </p>
                <p className="text-[11px] opacity-80">Cliente já aprovou a proposta, inicia direto o serviço</p>
              </button>
            </div>
          </div>

        </div>

        {/* Rodapé */}
        <div className="p-4 sm:p-5 border-t border-border bg-card/80 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleConvert}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-transform active:scale-95"
          >
            <Check className="w-4 h-4" />
            Gerar e Abrir O.S. Oficial
          </button>
        </div>

      </div>
    </div>
  );
}
