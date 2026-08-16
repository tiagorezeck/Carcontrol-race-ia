"use client";

import { useApp } from '@/contexts/AppContext';
import { 
  Package, Scale, AlertCircle, Info, 
  ArrowRightLeft, Target, ShieldCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { useOficinaConfig } from '@/pages/ConfiguracoesPage';

export const RegrasEstoqueTab = () => {
  const { config, saveConfig } = useOficinaConfig();

  const handleToggleMetodo = (metodo: 'fifo' | 'lifo' | 'custo_medio') => {
    saveConfig({ ...config, metodoEstoque: metodo });
    toast.success(`Método de custo alterado para ${metodo.toUpperCase()}`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-primary/10 rounded-xl">
          <Package className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-black text-foreground">Regras de Estoque</h2>
          <p className="text-xs text-muted-foreground">Configure como o sistema trata custos e reposição</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Método de Valoração */}
        <div className="bg-card border border-border rounded-[2.5rem] p-8 space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <Scale className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Valoração de Estoque</h3>
          </div>
          
          <p className="text-xs text-muted-foreground leading-relaxed">
            Escolha como o sistema calcula o valor do seu estoque e o custo das mercadorias vendidas (CMV).
          </p>

          <div className="space-y-3">
            {[
              { id: 'custo_medio', label: 'Custo Médio (Ponderado)', desc: 'Média ponderada de todas as entradas.', icon: Target },
              { id: 'fifo', label: 'PEPS (Primeiro que Entra, Primeiro que Sai)', desc: 'FIFO - O custo é baseado nos itens mais antigos.', icon: ArrowRightLeft },
              { id: 'lifo', label: 'UEPS (Último que Entra, Primeiro que Sai)', desc: 'LIFO - O custo é baseado nos itens mais recentes.', icon: ShieldCheck },
            ].map((metodo) => (
              <button
                key={metodo.id}
                onClick={() => handleToggleMetodo(metodo.id as 'custo_medio' | 'fifo' | 'lifo')}
                className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-4 ${
                  config.metodoEstoque === metodo.id 
                    ? 'border-primary bg-primary/5' 
                    : 'border-border bg-secondary/20 hover:border-primary/30'
                }`}
              >
                <div className={`p-2 rounded-lg ${config.metodoEstoque === metodo.id ? 'bg-primary text-white' : 'bg-card text-muted-foreground'}`}>
                  <metodo.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">{metodo.label}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{metodo.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Parâmetros de Reposição */}
        <div className="bg-card border border-border rounded-[2.5rem] p-8 space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-foreground">Alertas e Automação</h3>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-secondary/30 rounded-2xl border border-border">
              <div>
                <p className="text-sm font-bold text-foreground">Alerta de Estoque Mínimo</p>
                <p className="text-[10px] text-muted-foreground">Notificar quando o item atingir o mínimo</p>
              </div>
              <div className="w-12 h-6 bg-primary rounded-full relative flex items-center px-1">
                <div className="w-4 h-4 bg-white rounded-full ml-auto shadow-sm" />
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary/30 rounded-2xl border border-border">
              <div>
                <p className="text-sm font-bold text-foreground">Bloquear Venda sem Estoque</p>
                <p className="text-[10px] text-muted-foreground">Impede a conclusão se não houver saldo</p>
              </div>
              <div className="w-12 h-6 bg-muted rounded-full relative flex items-center px-1">
                <div className="w-4 h-4 bg-white rounded-full shadow-sm" />
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-secondary/30 rounded-2xl border border-border">
              <div>
                <p className="text-sm font-bold text-foreground">Atualizar Preço na Compra</p>
                <p className="text-[10px] text-muted-foreground">Sugere novo preço de venda ao dar entrada</p>
              </div>
              <div className="w-12 h-6 bg-primary rounded-full relative flex items-center px-1">
                <div className="w-4 h-4 bg-white rounded-full ml-auto shadow-sm" />
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted/50 rounded-2xl border border-border flex items-start gap-3">
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              As configurações de automação influenciam diretamente no painel de <strong>Suprimentos</strong> e nas sugestões de compra automática.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
