"use client";

import { useState, useRef } from 'react';
import { 
  X, Save, ScanBarcode, Search, Image as ImageIcon, 
  Package, Tag, Layers, Loader2, Upload, Trash2, Fingerprint
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { BarcodeScanner } from '@/components/ui/BarcodeScanner';
import { ExternalLookupService } from '@/services/ExternalLookupService';
import { matchAutomotiveTemplate, getAutomotivePartImageUrl } from '@/utils/automotiveCatalogIntelligence';
import { toast } from 'sonner';
import type { Produto } from '@/types/mecanicaflow';

interface ProdutoModalProps {
  produto?: Produto;
  onSave: (produto: Partial<Produto>) => void;
  onClose: () => void;
}

const lookupService = new ExternalLookupService();

export function ProdutoModal({ produto, onSave, onClose }: ProdutoModalProps) {
  const { data } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchType, setSearchType] = useState<'sku' | 'oem'>('sku');

  const [formData, setFormData] = useState({
    sku: produto?.sku || produto?.codigo || '',
    oem: produto?.oem || '',
    nome: produto?.nome || '',
    imageUrl: produto?.imageUrl || '',
    grupo: produto?.grupo || '',
    category: produto?.categoria || '',
    unidade: produto?.unidade || 'un',
    estoque: produto?.estoque || 0,
    estoqueMinimo: produto?.estoqueMinimo || 0,
    estoqueMaximo: produto?.estoqueMaximo || 0,
    precoCusto: produto?.precoCusto || 0,
    precoVenda: produto?.precoVenda || 0,
    temVencimento: produto?.temVencimento || false,
    dataVencimento: produto?.dataVencimento || '',
    ativo: produto?.ativo ?? true
  });

  const handleBarcodeScan = async (code: string) => {
    setShowScanner(false);
    if (searchType === 'sku') setFormData(prev => ({ ...prev, sku: code }));
    else setFormData(prev => ({ ...prev, oem: code }));
    handleLookup(code);
  };

  const handleLookup = async (codeOverride?: string) => {
    const code = (codeOverride || (searchType === 'sku' ? formData.sku : formData.oem)).trim();
    if (!code || code.length < 3) {
      toast.error("Digite pelo menos 3 caracteres.");
      return;
    }

    setIsSearching(true);
    try {
      // --- PASSO 1: BUSCA INTERNA ---
      const cleanCode = code.toUpperCase();
      const local = data.produtos.find(p => 
        p.sku?.toUpperCase() === cleanCode || 
        p.codigo?.toUpperCase() === cleanCode || 
        p.oem?.toUpperCase() === cleanCode
      );

      if (local) {
        setFormData({
          ...formData,
          sku: local.sku || local.codigo || '',
          oem: local.oem || '',
          nome: local.nome,
          imageUrl: local.imageUrl || '',
          grupo: local.grupo || '',
          category: local.categoria || '',
          unidade: local.unidade,
          estoque: local.estoque,
          estoqueMinimo: local.estoqueMinimo,
          estoqueMaximo: local.estoqueMaximo || 0,
          precoCusto: local.precoCusto,
          precoVenda: local.precoVenda,
          temVencimento: local.temVencimento || false,
          dataVencimento: local.dataVencimento || '',
          ativo: local.ativo
        });
        toast.success("Encontrado no cadastro interno!");
        setIsSearching(false);
        return;
      }

      // --- PASSO 2 & 3: BUSCA EXTERNA (RapidAPI e IA) ---
      // A lógica de RapidAPI -> IA já está encapsulada no ExternalLookupService
      const info = await lookupService.lookup(code, data.oficinaConfig);
      
      if (info) {
        const resolvedImage = info.imageUrl || getAutomotivePartImageUrl(info.name || formData.nome || code, info.category);
        setFormData(prev => ({
          ...prev,
          nome: info.name || prev.nome,
          category: info.category || prev.category,
          imageUrl: resolvedImage || prev.imageUrl,
          grupo: info.brand || prev.grupo,
          oem: info.oem || prev.oem || (searchType === 'oem' ? code : prev.oem),
          sku: searchType === 'sku' ? code : prev.sku
        }));
        toast.success(`Identificado via ${info.source}`);
      } else {
        // Fallback inteligente Carlos IA por template e histórico
        const template = matchAutomotiveTemplate(code) || matchAutomotiveTemplate(formData.nome);
        if (template) {
          setFormData(prev => ({
            ...prev,
            nome: prev.nome || template.canonicalName,
            category: prev.category || template.categoria,
            imageUrl: prev.imageUrl || template.imageUrl,
            grupo: prev.grupo || template.grupo,
            unidade: prev.unidade || template.unidade,
            precoCusto: prev.precoCusto > 0 ? prev.precoCusto : template.precoCustoMedio,
            precoVenda: prev.precoVenda > 0 ? prev.precoVenda : template.precoVendaMedio,
            estoqueMinimo: prev.estoqueMinimo > 0 ? prev.estoqueMinimo : template.estoqueMinimo,
            oem: prev.oem || template.oemPattern,
            sku: searchType === 'sku' ? code : prev.sku
          }));
          toast.success("Identificado com Inteligência Automotiva Carlos IA!");
        } else {
          toast.error("Produto não identificado em nenhuma base.");
        }
      }
    } catch (error: unknown) {
      console.error(error);
      const errMsg = error instanceof Error ? error.message : 'Verifique as chaves de API';
      toast.error(`Erro na busca: ${errMsg}`);
    } finally {
      setIsSearching(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleLookup();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nome) { toast.error("O nome é obrigatório."); return; }
    onSave({ ...formData, categoria: formData.category });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      
      {showScanner && <BarcodeScanner onScan={handleBarcodeScan} onClose={() => setShowScanner(false)} />}

      <div className="relative bg-card border border-border rounded-[2.5rem] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-6 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">{produto ? 'Editar' : 'Novo'} Produto</h2>
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Busca Híbrida: Interna ➜ API ➜ IA</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 space-y-8">
          
          <div className="flex flex-col items-center gap-6 pb-4">
            <div className="relative group">
              <div className="w-48 h-48 rounded-[2rem] bg-secondary border-2 border-dashed border-border flex items-center justify-center overflow-hidden transition-all group-hover:border-primary/50 shadow-inner">
                {formData.imageUrl ? (
                  <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-contain p-2" />
                ) : (
                  <div className="text-center p-4">
                    {isSearching ? <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-2" /> : <ImageIcon className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />}
                    <p className="text-[10px] font-bold text-muted-foreground uppercase">Imagem do Produto</p>
                  </div>
                )}
              </div>
              <div className="absolute -bottom-2 -right-2 flex gap-2">
                {formData.imageUrl && <button type="button" onClick={() => setFormData({...formData, imageUrl: ''})} className="p-2.5 bg-status-danger text-white rounded-xl shadow-lg hover:scale-110 transition-all"><Trash2 className="w-4 h-4" /></button>}
                <button type="button" onClick={() => fileInputRef.current?.click()} className="p-2.5 bg-primary text-white rounded-xl shadow-lg hover:scale-110 transition-all"><Upload className="w-4 h-4" /></button>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
            </div>
            <input value={formData.imageUrl} onChange={e => setFormData({...formData, imageUrl: e.target.value})} placeholder="URL da imagem..." className="w-full max-w-md px-4 py-2 bg-secondary border border-border rounded-xl text-[10px] font-mono outline-none text-center" />
          </div>

          <div className="p-6 bg-secondary/30 rounded-[2rem] border border-border space-y-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between mb-1 px-1">
                  <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1">
                    {searchType === 'sku' ? <ScanBarcode className="w-3 h-3 text-primary" /> : <Fingerprint className="w-3 h-3 text-primary" />}
                    {searchType === 'sku' ? 'Cód. Barras (SKU)' : 'Código Original (OEM)'} *
                  </label>
                  <div className="flex bg-card p-0.5 rounded-lg border border-border shadow-inner">
                    <button type="button" onClick={() => setSearchType('sku')} className={`px-2 py-0.5 rounded-md text-[8px] font-black transition-all ${searchType === 'sku' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground'}`}>SKU</button>
                    <button type="button" onClick={() => setSearchType('oem')} className={`px-2 py-0.5 rounded-md text-[8px] font-black transition-all ${searchType === 'oem' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground'}`}>OEM</button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input 
                      value={searchType === 'sku' ? formData.sku : formData.oem} 
                      onChange={e => setFormData(prev => ({ ...prev, [searchType]: e.target.value }))}
                      onKeyDown={handleKeyDown}
                      placeholder={`Identificar por ${searchType.toUpperCase()}...`}
                      className="w-full pl-4 pr-10 py-3 bg-card border border-border rounded-2xl text-sm font-mono font-black focus:ring-2 ring-primary/20 outline-none"
                    />
                    <button 
                      type="button"
                      onClick={() => handleLookup()}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-primary hover:scale-110 transition-transform"
                    >
                      {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    </button>
                  </div>
                  <button type="button" onClick={() => setShowScanner(true)} className="p-3 bg-primary text-white rounded-2xl hover:opacity-90 shadow-lg transition-all"><ScanBarcode className="w-5 h-5" /></button>
                </div>
              </div>
              <div className="flex-1 space-y-2">
                <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 block mb-1">Nome do Produto *</label>
                <input required value={formData.nome} onChange={e => setFormData({...formData, nome: e.target.value})} placeholder="Nome identificado automaticamente" className="w-full px-4 py-3 bg-card border border-border rounded-2xl text-sm font-bold focus:ring-2 ring-primary/20 outline-none" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                 <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Código OEM</label>
                 <input value={formData.oem} onChange={e => setFormData({...formData, oem: e.target.value})} className="w-full px-4 py-3 bg-card/50 border border-border rounded-2xl text-sm font-mono" placeholder="Ex: 036198119E" />
              </div>
              <div className="space-y-2">
                 <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Cód. Barras / SKU</label>
                 <input value={formData.sku} onChange={e => setFormData({...formData, sku: e.target.value})} className="w-full px-4 py-3 bg-card/50 border border-border rounded-2xl text-sm font-mono" placeholder="Ex: 789..." />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1 ml-1"><Layers className="w-3 h-3" /> Marca</label>
              <input value={formData.grupo} onChange={e => setFormData({...formData, grupo: e.target.value})} placeholder="Ex: Bosch" className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase flex items-center gap-1 ml-1"><Tag className="w-3 h-3" /> Categoria</label>
              <input value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} placeholder="Ex: Freios" className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Unidade</label>
              <select value={formData.unidade} onChange={e => setFormData({...formData, unidade: e.target.value})} className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm font-bold outline-none">
                <option value="un">Unidade (un)</option>
                <option value="jg">Jogo (jg)</option>
                <option value="lt">Litro (lt)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Estoque</label>
              <input type="number" value={formData.estoque} onChange={e => setFormData({...formData, estoque: Number(e.target.value)})} className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm font-mono font-bold" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1">Custo (R$)</label>
              <input type="number" step="0.01" value={formData.precoCusto} onChange={e => setFormData({...formData, precoCusto: Number(e.target.value)})} className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm font-mono font-bold" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-muted-foreground uppercase ml-1 text-primary">Venda (R$)</label>
              <input type="number" step="0.01" value={formData.precoVenda} onChange={e => setFormData({...formData, precoVenda: Number(e.target.value)})} className="w-full px-4 py-3 bg-secondary border border-border rounded-2xl text-sm font-mono font-black border-primary/20" />
            </div>
          </div>
        </form>

        <div className="p-6 border-t border-border bg-secondary/10 flex gap-4">
          <button type="button" onClick={onClose} className="flex-1 px-4 py-4 bg-secondary text-secondary-foreground rounded-2xl font-bold text-sm">Cancelar</button>
          <button onClick={handleSubmit} className="flex-[2] py-4 bg-primary text-white rounded-2xl font-black text-sm shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center justify-center gap-2"><Save className="w-5 h-5" /> {produto ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR PRODUTO'}</button>
        </div>
      </div>
    </div>
  );
}