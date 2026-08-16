"use client";

export interface FipeItem {
  nome: string;
  codigo: string;
}

export class FipeService {
  private baseUrl = "https://parallelum.com.br/fipe/api/v1/carros";

  // Busca todas as marcas de carros
  async getMarcas(): Promise<FipeItem[]> {
    try {
      const response = await fetch(`${this.baseUrl}/marcas`);
      if (!response.ok) return [];
      return await response.ok ? response.json() : [];
    } catch (e) {
      console.error("Erro ao buscar marcas FIPE", e);
      return [];
    }
  }

  // Busca modelos baseados no código da marca
  async getModelos(marcaCodigo: string): Promise<FipeItem[]> {
    if (!marcaCodigo) return [];
    try {
      const response = await fetch(`${this.baseUrl}/marcas/${marcaCodigo}/modelos`);
      if (!response.ok) return [];
      const data = await response.json();
      return data.modelos || [];
    } catch (e) {
      console.error("Erro ao buscar modelos FIPE", e);
      return [];
    }
  }
}