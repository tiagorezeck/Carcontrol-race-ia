"use client";

import type { OficinaConfig, CustomAIModel } from '@/types/mecanicaflow';

export interface PlateInfo {
  marca: string;
  modelo: string;
  ano: number;
  cor: string;
  cidade?: string;
  estado?: string;
  chassi?: string;
}

export class VehicleLookupService {
  /**
   * Identifica veículo via IA Nativa (Google Gemini ou OpenRouter)
   * Resolve a chave de API de forma nativa e automática do ambiente.
   */
  async identifyViaAI(plate: string, config?: OficinaConfig): Promise<PlateInfo | null> {
    const activeModel = config?.aiModels?.find(m => m.isActive) || { provider: 'google', modelId: 'gemini-2.5-flash', name: 'Google Gemini 2.5 Flash' };
    const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
    const apiKey = (activeModel.provider === 'google' ? config?.geminiApiKey : config?.openRouterApiKey)
      ?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";

    if (!apiKey) {
      console.warn("[VehicleLookup] Chave Gemini não encontrada, usando modo offline.");
      return null;
    }

    const prompt = `Identifique as informações técnicas do veículo com a placa brasileira: ${plate}.
    RETORNE APENAS UM JSON PURO no seguinte formato:
    {"marca": "NOME", "modelo": "NOME", "ano": 0000, "cor": "COR"}
    Se não tiver certeza absoluta, tente o seu melhor baseado em padrões de emplacamento.
    Não adicione explicações, apenas o JSON.`;

    try {
      let textResponse = "";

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
        if (parsed.marca || parsed.modelo) {
          return {
            marca: parsed.marca || '',
            modelo: parsed.modelo || '',
            ano: parseInt(parsed.ano) || 0,
            cor: parsed.cor || ''
          };
        }
      }
    } catch (e) {
      console.error("[VehicleLookup] Erro na IA:", e);
    }
    return null;
  }

  /**
   * Consulta Nativa de Placas
   * Combina API pública nativa de dados de veículos com identificação via IA Google Gemini.
   */
  async lookupPlate(plate: string, config?: OficinaConfig): Promise<PlateInfo | null> {
    if (!plate || plate.length < 7) return null;
    const cleanPlate = plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    // 1. Tenta API pública nativa de placas de veículos
    try {
      const response = await fetch(`https://placa-api.com/api/v1/placa/${cleanPlate}`, {
        method: 'GET'
      });
      if (response.ok) {
        const data = await response.json();
        if (data.marca || data.modelo) {
          return {
            marca: data.marca || '',
            modelo: data.modelo || '',
            ano: parseInt(data.ano_fabricacao) || parseInt(data.ano) || 0,
            cor: data.cor || '',
          };
        }
      }
    } catch (e) {
      // Ignora erro de requisição direta e vai para a IA nativa
    }

    // 2. Fallback para IA Google Gemini Nativamente
    return this.identifyViaAI(cleanPlate, config);
  }
}