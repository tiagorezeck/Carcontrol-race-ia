import { useMemo } from 'react';
import { Users, Car, Truck, Package, Wrench, Edit2, Trash2, Phone, History, MessageCircle, AlertTriangle, AlertCircle, CalendarClock, ArrowRight, Building2, UserCheck } from 'lucide-react';
import type { Cliente, Carro, Produto, Fornecedor, Servico, Favorecido } from '@/types/mecanicaflow';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';

type Tab = 'clientes' | 'carros' | 'fornecedores' | 'favorecidos' | 'destinatarios' | 'produtos' | 'servicos';

interface CadastrosTabViewsProps {
  tab: Tab;
  termo: string;
  clientes: Cliente[];
  carros: Carro[];
  fornecedores: Fornecedor[];
  favorecidos?: Favorecido[];
  destinatarios?: Favorecido[];
  produtos: Produto[];
  servicos: Servico[];
  setSelectedCliente: (c: Cliente) => void;
  openEdit: (item: Record<string, unknown>) => void;
  handleDelete: (id: string) => void;
}

export function CadastrosTabViews({
  tab,
  termo,
  clientes,
  carros,
  fornecedores,
  favorecidos = [],
  destinatarios = [],
  produtos,
  servicos,
  setSelectedCliente,
  openEdit,
  handleDelete,
}: CadastrosTabViewsProps) {
  const { data } = useApp();
  const navigate = useNavigate();

  const listaFavorecidosBase = favorecidos.length > 0 ? favorecidos : destinatarios;

  const listaFavorecidosComUsuarios = useMemo(() => {
    const list: Array<Favorecido & { isSystemUser?: boolean; roleBadge?: string }> = [...listaFavorecidosBase];
    
    (data.usuarios || []).forEach(u => {
      if (u.nome && !list.some(f => f.nome.toLowerCase() === u.nome.toLowerCase())) {
        list.push({
          id: `usr_${u.id}`,
          nome: u.nome,
          telefone: u.telefone || '',
          categoria: `Usuário / ${u.perfil ? u.perfil.toUpperCase() : 'EQUIPE'}`,
          observacoes: `Usuário cadastrado no sistema (${u.especialidade || 'Equipe/Folha'})`,
          produtosServicos: ['Salário', 'Pró-Labore', 'Comissão'],
          isSystemUser: true,
          roleBadge: u.perfil ? u.perfil.toUpperCase() : 'EQUIPE'
        });
      }
    });

    return list;
  }, [listaFavorecidosBase, data.usuarios]);

  if (tab === 'clientes') {
    const hoje = new Date();

    return (
      <div className="space-y-2">
        {clientes
          .filter(c => {
            const clienteCarros = carros.filter(car => car.clienteId === c.id);
            const buscaStr = termo.toLowerCase();
            const matchCliente = c.nome.toLowerCase().includes(buscaStr) || c.telefone.includes(buscaStr);
            const matchCarros = clienteCarros.some(car => 
              car.placa.toLowerCase().includes(buscaStr) ||
              car.marca.toLowerCase().includes(buscaStr) ||
              car.modelo.toLowerCase().includes(buscaStr) ||
              (car.motor && car.motor.toLowerCase().includes(buscaStr)) ||
              (car.cilindradas && car.cilindradas.toLowerCase().includes(buscaStr))
            );
            return matchCliente || matchCarros;
          })
          .map(c => {
            const clienteCarros = carros.filter(car => car.clienteId === c.id);

            // Calcular última interação baseada em Ordens de Serviço ou dataUltimaVisita/criadoEm
            const clienteOSs = data.ordensServico.filter(os => os.clienteId === c.id);
            let ultimaDataStr = c.dataUltimaVisita || c.criadoEm;
            if (clienteOSs.length > 0) {
              const sorted = [...clienteOSs].sort((a, b) => {
                const dA = new Date(a.dataFinalizacao || a.dataEntrada || a.dataCriacao).getTime();
                const dB = new Date(b.dataFinalizacao || b.dataEntrada || b.dataCriacao).getTime();
                return dB - dA;
              });
              ultimaDataStr = sorted[0].dataFinalizacao || sorted[0].dataEntrada || sorted[0].dataCriacao;
            }

            const ultimaData = ultimaDataStr ? new Date(ultimaDataStr) : hoje;
            const diffMs = Math.max(0, hoje.getTime() - ultimaData.getTime());
            const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            const diffMeses = Math.floor(diffDias / 30);

            // Gerar mensagem inteligente para o WhatsApp
            const handleWhatsApp = (e: React.MouseEvent) => {
              e.stopPropagation();
              const num = c.telefone.replace(/\D/g, '');
              const primeiroCarro = clienteCarros[0];
              const veiculoStr = primeiroCarro ? `${primeiroCarro.marca} ${primeiroCarro.modelo}` : 'seu veículo';

              let msg = `Olá ${c.nome}! Tudo bem? Como podemos ajudar você hoje na oficina com o ${veiculoStr}?`;
              if (diffMeses >= 12) {
                msg = `Olá ${c.nome}! Tudo bem? Notamos que já faz mais de 1 ano (${diffMeses} meses) desde a última manutenção do seu ${veiculoStr} aqui na nossa oficina. Que tal agendarmos uma revisão geral preventiva para garantir sua segurança e o bom funcionamento do veículo?`;
              } else if (diffMeses >= 6) {
                msg = `Olá ${c.nome}! Tudo bem? Já se passaram 6 meses desde o último serviço no seu ${veiculoStr}. Que tal agendarmos uma revisão preventiva de rotina?`;
              }

              window.open(`https://wa.me/55${num}?text=${encodeURIComponent(msg)}`, '_blank');
            };

            return (
              <div key={c.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 bg-card border border-border rounded-xl group hover:border-primary/30 transition-all">
                <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Users className="w-5 h-5 text-primary" />
                </div>

                <div className="flex-1 min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <p className="text-sm font-bold text-foreground">{c.nome}</p>
                    {c.responsavel && (
                      <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                        Resp: {c.responsavel}
                      </span>
                    )}
                    {c.cpfCnpj && (
                      <span className="text-xs text-muted-foreground font-mono bg-secondary px-2 py-0.5 rounded border border-border">
                        {c.cpfCnpj}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-xs text-muted-foreground font-medium bg-secondary px-2 py-0.5 rounded border border-border">
                      <Phone className="w-3 h-3 text-primary" /> {c.telefone}
                    </span>

                    {/* Alertas de Inatividade / Pós-Venda */}
                    {diffMeses >= 12 ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/pos-venda?clienteId=${c.id}`)}
                        className="touch-button flex items-center gap-1.5 px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30 rounded-lg text-xs font-black transition-all group/alert animate-pulse"
                        title="Cliente sem serviço há 12+ meses. Clique para abrir ação no Pós-Venda!"
                      >
                        <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                        <span>12+ meses sem serviço (Pós-Venda Urgente)</span>
                        <ArrowRight className="w-3 h-3 group-hover/alert:translate-x-0.5 transition-transform" />
                      </button>
                    ) : diffMeses >= 6 ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/pos-venda?clienteId=${c.id}`)}
                        className="touch-button flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-lg text-xs font-black transition-all group/alert"
                        title="Cliente sem serviço há 6+ meses. Clique para abrir ação no Pós-Venda!"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        <span>6+ meses sem serviço (Revisão Pós-Venda)</span>
                        <ArrowRight className="w-3 h-3 group-hover/alert:translate-x-0.5 transition-transform" />
                      </button>
                    ) : null}
                  </div>

                  {clienteCarros.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
                        <Car className="w-3 h-3 text-primary" /> Veículo(s):
                      </span>
                      {clienteCarros.map(car => (
                        <span key={car.id} className="text-xs font-semibold text-foreground bg-secondary px-2.5 py-0.5 rounded-lg border border-border flex items-center gap-1.5">
                          <span>{car.marca} {car.modelo}</span>
                          {(car.motor || car.cilindradas) && (
                            <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.2 rounded">
                              {[car.motor, car.cilindradas].filter(Boolean).join(' ')}
                            </span>
                          )}
                          <span className="font-mono text-[10px] text-muted-foreground">({car.placa})</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground italic mt-1">Nenhum veículo cadastrado</p>
                  )}
                </div>

                <div className="text-right flex-shrink-0 hidden md:block">
                  <span className="px-2.5 py-1 rounded-full bg-secondary text-xs font-bold text-muted-foreground border border-border">
                    {clienteCarros.length} veículo(s)
                  </span>
                </div>

                <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity self-end sm:self-center">
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className="p-2 rounded-lg hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 transition-colors"
                    title="Chamar no WhatsApp Rápido"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => navigate(`/pos-venda?clienteId=${c.id}`)} 
                    className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" 
                    title="Abrir no Pós-Venda"
                  >
                    <CalendarClock className="w-4 h-4" />
                  </button>
                  <button onClick={() => setSelectedCliente(c)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-primary" title="Histórico do Cliente"><History className="w-4 h-4" /></button>
                  <button onClick={() => openEdit(c as unknown as Record<string, unknown>)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => handleDelete(c.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
      </div>
    );
  }

  if (tab === 'carros') {
    return (
      <div className="space-y-2">
        {carros
          .filter(c => {
            const dono = clientes.find(cli => cli.id === c.clienteId);
            const buscaStr = termo.toLowerCase();
            return (
              c.placa.toLowerCase().includes(buscaStr) ||
              c.marca.toLowerCase().includes(buscaStr) ||
              c.modelo.toLowerCase().includes(buscaStr) ||
              (c.motor && c.motor.toLowerCase().includes(buscaStr)) ||
              (c.cilindradas && c.cilindradas.toLowerCase().includes(buscaStr)) ||
              (dono && (dono.nome.toLowerCase().includes(buscaStr) || dono.telefone.includes(buscaStr)))
            );
          })
          .map(c => {
            const dono = clientes.find(cli => cli.id === c.clienteId);
            return (
              <div key={c.id} className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl group">
                <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Car className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="text-sm font-bold text-foreground">{c.marca} {c.modelo}</p>
                    
                    {(c.motor || c.cilindradas) && (
                      <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        Motor: {[c.motor, c.cilindradas].filter(Boolean).join(' - ')}
                      </span>
                    )}

                    <span className="text-xs text-muted-foreground font-mono bg-secondary px-2 py-0.5 rounded border border-border font-bold">{c.placa}</span>
                    
                    {dono ? (
                      <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" /> Proprietário: {dono.nome} ({dono.telefone})
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">Sem proprietário vinculado</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    );
  }

  if (tab === 'fornecedores') {
    return (
      <div className="space-y-2">
        {fornecedores
          .filter(f => f.nome.toLowerCase().includes(termo) || (f.segmento && f.segmento.toLowerCase().includes(termo)))
          .map(f => {
            const atalhos = (f.contatos || [])
              .filter(c => c.mostrarAtalho)
              .slice(0, 3);

            const formatPhoneForWhatsApp = (phone: string) => {
              const clean = phone.replace(/\D/g, '');
              if (!clean) return '';
              return clean.startsWith('55') && clean.length >= 12 ? clean : `55${clean}`;
            };

            return (
              <div key={f.id} className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl group hover:border-primary/30 transition-all">
                <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Truck className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-foreground">{f.nome}</p>
                      {f.telefone && (
                        <a
                          href={`https://wa.me/${formatPhoneForWhatsApp(f.telefone)}?text=Olá%20${encodeURIComponent(f.nome)}!%20Tudo%20bem?`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          className="p-1 rounded-full hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:scale-110 transition-all flex items-center justify-center"
                          title={`Conversar com ${f.nome} no WhatsApp`}
                        >
                          <MessageCircle className="w-3.5 h-3.5 fill-emerald-500 text-emerald-500" />
                        </a>
                      )}
                    </div>
                    {f.segmento && <span className="text-[10px] text-muted-foreground uppercase font-bold bg-secondary px-2 py-0.5 rounded-md border border-border">{f.segmento}</span>}
                    {Boolean(f.limiteCrediario && f.limiteCrediario > 0) && (
                      <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <span>Crediário:</span>
                        <span className="font-mono font-extrabold">R$ {f.limiteCrediario!.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </span>
                    )}

                    {/* Atalhos de contatos (Pilar 3) */}
                    {atalhos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 ml-1">
                        {atalhos.map(c => {
                          const cleanPhone = c.telefone ? formatPhoneForWhatsApp(c.telefone) : '';
                          return cleanPhone ? (
                            <a
                              key={c.id}
                              href={`https://wa.me/${cleanPhone}?text=Olá%20${encodeURIComponent(c.nome)}!%20Tudo%20bem?`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="touch-button flex items-center gap-1 text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-2 py-0.5 rounded-full transition-all"
                              title={`WhatsApp de ${c.nome} (${c.cargo})`}
                            >
                              <MessageCircle className="w-2.5 h-2.5 fill-emerald-500 text-emerald-500" />
                              <span>{c.nome}</span>
                              <span className="text-[8px] font-medium text-muted-foreground/80">({c.cargo})</span>
                            </a>
                          ) : (
                            <span
                              key={c.id}
                              className="flex items-center gap-1 text-[10px] font-black uppercase text-muted-foreground bg-secondary border border-border px-2 py-0.5 rounded-full"
                              title={`${c.nome} (${c.cargo})`}
                            >
                              <span>{c.nome}</span>
                              <span className="text-[8px] font-medium text-muted-foreground/80">({c.cargo})</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {f.telefone && <p className="text-xs text-muted-foreground font-mono mt-0.5">Tel: {f.telefone}</p>}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(f as unknown as Record<string, unknown>)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => handleDelete(f.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
      </div>
    );
  }

  if (tab === 'favorecidos' || tab === 'destinatarios') {
    return (
      <div className="space-y-2">
        {listaFavorecidosComUsuarios.length === 0 ? (
          <div className="p-8 text-center bg-card border border-border rounded-2xl">
            <Building2 className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-sm font-bold text-foreground">Nenhum favorecido ou usuário cadastrado</p>
            <p className="text-xs text-muted-foreground mt-1">
              Cadastre concessionárias (SAAE, Light), operadoras (Zamix) ou usuários da equipe para lançamentos.
            </p>
          </div>
        ) : (
          listaFavorecidosComUsuarios
            .filter(d => 
              d.nome.toLowerCase().includes(termo) || 
              (d.telefone && d.telefone.includes(termo)) ||
              (d.categoria && d.categoria.toLowerCase().includes(termo))
            )
            .map(d => {
              const handleWhatsApp = (e: React.MouseEvent) => {
                e.stopPropagation();
                if (!d.telefone) return;
                const num = d.telefone.replace(/\D/g, '');
                window.open(`https://wa.me/55${num}?text=Olá%20${encodeURIComponent(d.nome)}`, '_blank');
              };

              return (
                <div key={d.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 bg-card border border-border rounded-xl group hover:border-primary/30 transition-all">
                  <div className={`w-11 h-11 rounded-2xl ${d.isSystemUser ? 'bg-purple-500/10 text-purple-500' : 'bg-indigo-500/10 text-indigo-500'} flex items-center justify-center flex-shrink-0`}>
                    {d.isSystemUser ? <UserCheck className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-foreground">{d.nome}</p>
                      {d.isSystemUser ? (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                          Usuário do Sistema ({d.roleBadge})
                        </span>
                      ) : d.categoria && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border">
                          {d.categoria}
                        </span>
                      )}
                      {d.telefone && (
                        <button
                          type="button"
                          onClick={handleWhatsApp}
                          className="inline-flex items-center gap-1 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 hover:underline bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20"
                        >
                          <MessageCircle className="w-3 h-3 text-emerald-500" />
                          <span>{d.telefone}</span>
                        </button>
                      )}
                    </div>

                    {/* Produtos e Serviços Vinculados */}
                    {d.produtosServicos && d.produtosServicos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[10px] font-black uppercase text-primary/80">
                          {d.isSystemUser ? 'Pagamentos/Tipos:' : 'Produtos/Serviços:'}
                        </span>
                        {d.produtosServicos.map((prod, idx) => (
                          <span
                            key={idx}
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${d.isSystemUser ? 'bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20' : 'bg-primary/10 text-primary border border-primary/20'}`}
                          >
                            {prod}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Histórico / Último Valor */}
                    {d.ultimoValor !== undefined && d.ultimoValor > 0 && (
                      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-muted-foreground font-medium">
                        <span>Último valor registrado: <strong className="text-foreground font-mono">R$ {d.ultimoValor.toFixed(2)}</strong></span>
                        {d.formaPagamentoPadrao && (
                          <span>• Padrão: <strong className="text-foreground">{d.formaPagamentoPadrao}</strong></span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity self-end sm:self-center">
                    {!d.isSystemUser && (
                      <>
                        <button 
                          onClick={() => openEdit(d as unknown as Record<string, unknown>)} 
                          className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"
                          title="Editar favorecido"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(d.id)} 
                          className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                          title="Excluir favorecido"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
        )}
      </div>
    );
  }

  if (tab === 'produtos') {
    return (
      <div className="space-y-2">
        {produtos
          .filter(p => p.nome.toLowerCase().includes(termo))
          .map(p => (
            <div key={p.id} className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl group">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground">{p.nome}</p>
                <p className="text-[10px] text-muted-foreground uppercase font-bold">{p.estoque} {p.unidade} em estoque</p>
              </div>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => openEdit(p as unknown as Record<string, unknown>)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground"><Edit2 className="w-4 h-4" /></button>
                <button onClick={() => handleDelete(p.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
      </div>
    );
  }

  if (tab === 'servicos') {
    return (
      <div className="space-y-2">
        {servicos
          .filter(s => s.nome.toLowerCase().includes(termo))
          .map(s => {
            const pecasCount = s.pecasPadrao?.length || 0;
            return (
              <div key={s.id} className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl group">
                <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary">
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-foreground">{s.nome}</p>
                    {s.categoria && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-secondary text-muted-foreground border border-border">
                        {s.categoria}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1 text-xs text-muted-foreground">
                    <span className="font-mono font-bold text-primary">
                      Venda: R$ {s.precoBase.toFixed(2)}
                    </span>
                    <span className="font-mono text-muted-foreground font-semibold">
                      • Custo: R$ {(s.precoCusto || 0).toFixed(2)}
                    </span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                      (Lucro: R$ {(s.precoBase - (s.precoCusto || 0)).toFixed(2)})
                    </span>
                    <span>• {s.tempoEstimado} min</span>
                    {pecasCount > 0 && (
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        📦 Kit com {pecasCount} peça(s) vinculada(s)
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(s as unknown as Record<string, unknown>)} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground" title="Editar serviço e kit de peças"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => handleDelete(s.id)} className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
      </div>
    );
  }

  return null;
}
