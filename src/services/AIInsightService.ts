"use client";

import type { OficinaConfig, CustomAIModel } from '@/types/mecanicaflow';

export interface InsightRequest {
  tabName: string;
  data: unknown;
}

export class AIInsightService {
  async getDashboardInsight(request: InsightRequest, config: OficinaConfig): Promise<string | null> {
    const activeModel = config.aiModels?.find(m => m.isActive) || { provider: 'google', modelId: 'gemini-3.8-flash', name: 'Google Gemini 3.8 Flash' };
    const envObj = (typeof process !== 'undefined' && process.env) ? (process.env as Record<string, string | undefined>) : {};
    const apiKey = (activeModel.provider === 'google' ? config.geminiApiKey : config.openRouterApiKey)
      ?.trim() || import.meta.env.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || envObj.VITE_GEMINI_API_KEY || "";

    if (!apiKey) return null;

    const systemPrompt = `Você é um consultor sênior de gestão para oficinas mecânicas de elite (CARCONTROL).
Sua tarefa é analisar os dados de BI fornecidos e gerar um resumo executivo de 3 a 5 parágrafos curtos.
Use um tom profissional, direto e motivador.

ESTRUTURA DO RESUMO:
1. "O que aconteceu": Explique os números em linguagem humana.
2. "O que está bom": Destaque pontos positivos e eficiência.
3. "Pontos de Atenção": Alerte sobre riscos (atrasos, custos, perdas).
4. "Dica do Consultor": Uma sugestão prática para aumentar o lucro ou qualidade.

DADOS DA ABA: ${request.tabName}
JSON DE MÉTRICAS: ${JSON.stringify(request.data)}`;

    try {
      if (activeModel.provider === 'google' || !activeModel.provider) {
        return await this.callGemini(systemPrompt, apiKey, activeModel);
      } else if (activeModel.provider === 'openrouter') {
        return await this.callOpenRouter(systemPrompt, apiKey, activeModel);
      }
    } catch (e) {
      console.error("[AIInsight] Erro na análise:", e);
    }
    return null;
  }

  private async callGemini(prompt: string, key: string, model: CustomAIModel): Promise<string | null> {
    const modelClean = (model.modelId || 'gemini-3.8-flash').replace(/^models\//, '');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelClean}:generateContent?key=${key}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 800 }
      })
    });
    
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  }

  private async callOpenRouter(prompt: string, key: string, model: CustomAIModel): Promise<string | null> {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { 
        "Authorization": `Bearer ${key}`, 
        "Content-Type": "application/json",
        "HTTP-Referer": window.location.origin
      },
      body: JSON.stringify({ 
        model: model.modelId, 
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content || null;
  }
}