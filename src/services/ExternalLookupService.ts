"use client";

import type { OficinaConfig, CustomAIModel } from '@/types/mecanicaflow';

export interface ExternalProductInfo {
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  source: string;
  brand?: string;
  oem?: string;
}

export class ExternalLookupService {
  /**
   * Busca Nativa de Peças por Código / SKU / OEM / EAN
   * Funciona de forma transparente sem exigir conectores ou chaves manuais.
   */
  async lookup(code: string, config?: OficinaConfig): Promise<ExternalProductInfo | null> {
    if (!code || code.length < 2) return null;
    
    const cleanCode = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    console.log(`[Lookup Nativo] Pesquisando peça com código: ${cleanCode}`);

    // 1. Tenta consulta via IA Google Gemini / Especialista de Autopeças Nativo
    try {
      const info = await this.identifyViaAI(code, config);
      if (info) return info;
    } catch (e) {
      console.warn("[Lookup Nativo] Erro na busca de peças:", e);
    }

    return null;
  }

  private async identifyViaAI(code: string, config?: OficinaConfig): Promise<ExternalProductInfo | null> {
    const activeModel = config?.aiModels?.find(m => m.isActive) || { provider: 'google', modelId: 'gemini-2.5-flash', name: 'Google Gemini 2.5 Flash' };
    const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
    const apiKey = (activeModel.provider === 'google' ? config?.geminiApiKey : config?.openRouterApiKey)
      ?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";

    if (!apiKey) {
      console.warn("[Lookup Nativo] Chave Gemini não configurada.");
      return null;
    }

    const prompt = `Você é um especialista em autopeças do mercado brasileiro. 
    Identifique o produto com código (SKU/OEM/EAN): ${code}.
    Considere marcas como Cofap, Nakata, Bosch, Magneti Marelli, Metal Leve, TRW, Fras-le e montadoras (VW, Fiat, GM, Ford, Toyota, Honda, Hyundai).
    
    REGRAS:
    1. Retorne APENAS JSON puro.
    2. Se não identificar, retorne {}.
    3. Idioma: Português.

    Formato: {"name": "Nome", "brand": "Marca", "category": "Categoria", "description": "Aplicação", "oem": "Código correspondente"}`;

    let textResponse = "";

    try {
      if (activeModel.provider === 'google' || !activeModel.provider) {
        const modelClean = (activeModel.modelId || 'gemini-2.5-flash').replace(/^models\//, '');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelClean}:generateContent?key=${apiKey}`;
        
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1 }
          })
        });
        
        const data = await res.json();
        textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      } else if (activeModel.provider === 'openrouter' && apiKey) {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { 
            "Authorization": `Bearer ${apiKey}`, 
            "Content-Type": "application/json",
            "HTTP-Referer": typeof window !== 'undefined' ? window.location.origin : "https://carcontrol.app"
          },
          body: JSON.stringify({ 
            model: activeModel.modelId, 
            messages: [{ role: "user", content: prompt }],
            temperature: 0.1
          })
        });
        const data = await res.json();
        textResponse = data.choices?.[0]?.message?.content || "";
      }

      const match = textResponse.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (!parsed.name) return null;
        return {
          name: parsed.name,
          brand: parsed.brand || 'Não identificado',
          category: parsed.category || 'Peças',
          description: parsed.description || '',
          oem: parsed.oem || code,
          imageUrl: '',
          source: `Catálogo Nativo Google Gemini (${activeModel.name || 'Gemini'})`
        };
      }
    } catch (e) {
      console.warn("[ExternalLookupService] Parse response error:", e);
    }
    return null;
  }
}