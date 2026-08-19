"use client";

import { useState } from 'react';
import { 
  MessageSquare, QrCode, Copy, Check, ExternalLink, 
  Plus, Trash2, Tag, Hash, Sparkles, Download, Printer 
} from 'lucide-react';
import type { LinkWhatsAppRastreavel } from '@/types/marketing';
import type { MecanicaflowData } from '@/types/mecanicaflow';
import { toast } from 'sonner';

interface Props {
  links: LinkWhatsAppRastreavel[];
  data: MecanicaflowData;
  onSalvarLinks: (links: LinkWhatsAppRastreavel[]) => void;
}

export function MarketingRastreamentoTab({ links, data, onSalvarLinks }: Props) {
  const whatsappPadrao = data.oficinaConfig?.whatsapp || '24999890127';
  
  const [nome, setNome] = useState('');
  const [origem, setOrigem] = useState('Instagram Bio');
  const [telefone, setTelefone] = useState(whatsappPadrao);
  const [mensagem, setMensagem] = useState('Olá! Vi a publicação e gostaria de agendar uma revisão para o meu carro.');
  const [campanhaTag, setCampanhaTag] = useState('');
  const [cupom, setCupom] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeQrLink, setActiveQrLink] = useState<LinkWhatsAppRastreavel | null>(links[0] || null);

  const formatarTelefoneParaLink = (tel: string) => {
    let limpo = tel.replace(/\D/g, '');
    if (!limpo.startsWith('55') && limpo.length <= 11) {
      limpo = '55' + limpo;
    }
    return limpo;
  };

  const gerarUrlWhatsApp = (tel: string, msg: string, tag?: string, cp?: string) => {
    let textoFinal = msg;
    if (tag) textoFinal += `\n[Ref: #${tag}]`;
    if (cp) textoFinal += `\n[Cupom: ${cp}]`;
    const fone = formatarTelefoneParaLink(tel);
    return `https://wa.me/${fone}?text=${encodeURIComponent(textoFinal)}`;
  };

  const handleCriarLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim()) return;

    const urlFinal = gerarUrlWhatsApp(telefone, mensagem, campanhaTag, cupom);

    const novoLink: LinkWhatsAppRastreavel = {
      id: `link-${Date.now()}`,
      nome: nome.trim(),
      origem: origem.trim(),
      telefone: telefone.trim(),
      telefoneDestino: telefone.trim(),
      mensagemPrevia: mensagem.trim(),
      mensagemPredefinida: mensagem.trim(),
      campanhaAssociada: campanhaTag.trim() || undefined,
      cupom: cupom.trim().toUpperCase() || undefined,
      urlGerada: urlFinal,
      cliques: 0,
      ativo: true,
      dataCriacao: new Date().toISOString(),
      criadoEm: new Date().toISOString()
    };

    const updated = [novoLink, ...links];
    onSalvarLinks(updated);
    setActiveQrLink(novoLink);
    toast.success('Link rastreável de WhatsApp gerado com sucesso!');

    // Reset form
    setNome('');
    setMensagem('Olá! Vi a publicação e gostaria de agendar uma revisão.');
    setCampanhaTag('');
    setCupom('');
  };

  const handleCopiarLink = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success('Link do WhatsApp copiado!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExcluirLink = (id: string) => {
    const updated = links.filter(l => l.id !== id);
    onSalvarLinks(updated);
    if (activeQrLink?.id === id) {
      setActiveQrLink(updated[0] || null);
    }
    toast.success('Link removido com sucesso.');
  };

  const handleImprimirQr = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-500/10 via-card to-card border border-emerald-500/20 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white">
              Captação Descomplicada
            </span>
            <span className="text-xs font-bold text-muted-foreground flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-500" /> Sem necessidade de APIs complexas
            </span>
          </div>
          <h2 className="text-xl font-black text-foreground">
            Gerador de Links de WhatsApp & QR Codes de Rastreamento
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Crie links com mensagens e códigos de cupons automáticos para colocar na Bio do Instagram, anúncios do Meta Ads, cartões de visita, balcão e panfletos.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Formulário de Criação */}
        <div className="lg:col-span-2 bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-500" /> Criar Novo Link de WhatsApp Rastreável
          </h3>

          <form onSubmit={handleCriarLink} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">Identificação do Link *</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={e => setNome(e.target.value)}
                  placeholder="Ex: Bio Instagram - Suspensão"
                  className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">Onde será usado? (Origem)</label>
                <input
                  type="text"
                  value={origem}
                  onChange={e => setOrigem(e.target.value)}
                  placeholder="Ex: Instagram Bio, Panfleto Posto, QR Code Balcão"
                  className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">WhatsApp da Oficina *</label>
                <input
                  type="text"
                  required
                  value={telefone}
                  onChange={e => setTelefone(e.target.value)}
                  placeholder="Ex: 24999890127"
                  className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">Tag de Rastreio</label>
                <input
                  type="text"
                  value={campanhaTag}
                  onChange={e => setCampanhaTag(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  placeholder="Ex: insta-suspensao"
                  className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">Cupom Promocional</label>
                <input
                  type="text"
                  value={cupom}
                  onChange={e => setCupom(e.target.value.toUpperCase())}
                  placeholder="Ex: MAZINHO10"
                  className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-mono uppercase font-bold text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Mensagem Predefinida que o Cliente Enviará</label>
              <textarea
                rows={2}
                value={mensagem}
                onChange={e => setMensagem(e.target.value)}
                placeholder="Ex: Olá! Vi o anúncio de revisão de suspensão e gostaria de agendar uma avaliação."
                className="w-full px-3.5 py-2 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 resize-none"
              />
            </div>

            <div className="flex items-center justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Gerar Link & QR Code
              </button>
            </div>
          </form>
        </div>

        {/* Prévia do QR Code & Download */}
        <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm flex flex-col items-center justify-between text-center space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center justify-center gap-2">
              <QrCode className="w-4 h-4 text-emerald-500" /> QR Code do WhatsApp
            </h3>
            <p className="text-xs text-muted-foreground">
              {activeQrLink ? activeQrLink.nome : 'Selecione ou crie um link'}
            </p>
          </div>

          {activeQrLink ? (
            <div className="p-4 bg-white rounded-2xl border-2 border-emerald-500/30 shadow-inner flex flex-col items-center justify-center">
              {/* Gerador de QR Code limpo via API de imagem pública segura */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(activeQrLink.urlGerada)}`}
                alt="QR Code WhatsApp"
                className="w-40 h-40 object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
              <span className="text-[10px] font-bold text-slate-600 mt-2 font-mono">
                {activeQrLink.cupom ? `Cupom: ${activeQrLink.cupom}` : 'Aponte a câmera'}
              </span>
            </div>
          ) : (
            <div className="w-40 h-40 rounded-2xl bg-muted/40 border border-dashed border-border flex items-center justify-center text-xs text-muted-foreground">
              Nenhum link ativo
            </div>
          )}

          {activeQrLink && (
            <div className="w-full flex items-center gap-2">
              <button
                onClick={() => handleCopiarLink(activeQrLink.urlGerada, activeQrLink.id)}
                className="flex-1 py-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold rounded-xl hover:bg-emerald-500/20 transition-all flex items-center justify-center gap-1.5"
              >
                {copiedId === activeQrLink.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copiar Link
              </button>
              <a
                href={activeQrLink.urlGerada}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-muted text-foreground hover:bg-muted/80 rounded-xl transition-colors"
                title="Testar Link"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Lista de Links Criados */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-4">
        <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
          Links Gerados & Rastreamento de Contatos ({links.length})
        </h3>

        <div className="space-y-3">
          {links.length > 0 ? (
            links.map(link => (
              <div
                key={link.id}
                onClick={() => setActiveQrLink(link)}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  activeQrLink?.id === link.id ? 'border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/30' : 'border-border/60 bg-muted/30 hover:border-border'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-foreground">
                      {link.nome}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                      {link.origem}
                    </span>
                    {link.cupom && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-mono">
                        🎟️ {link.cupom}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-1 italic">
                    "{link.mensagemPredefinida}"
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopiarLink(link.urlGerada, link.id);
                    }}
                    className="px-3 py-1.5 bg-card border border-border hover:border-emerald-500 text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                  >
                    {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    Copiar
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Deseja excluir o link "${link.nome}"?`)) {
                        handleExcluirLink(link.id);
                      }
                    }}
                    className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                    title="Excluir link"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
              Nenhum link rastreável criado ainda.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
