import type { BankAccountType } from '@/types/mecanicaflow';

export interface BankPreset {
  name: string;
  logoUrl?: string;
  color: string;      // Classe Tailwind bg-*
  type?: BankAccountType;
  isSpecial?: boolean; // Para "Dinheiro" e "Cofre"
  hasPix?: boolean;
  hasDebitCard?: boolean;
  hasCreditCard?: boolean;
  defaultLimit?: number;
  closingDay?: number;
  dueDay?: number;
}

export const BANK_PRESETS: BankPreset[] = [
  { 
    name: 'Dinheiro', 
    type: 'cash', 
    color: 'bg-emerald-600', 
    isSpecial: true,
    hasPix: false,
    hasDebitCard: false,
    hasCreditCard: false
  },
  { 
    name: 'Cofre', 
    type: 'reserve', 
    color: 'bg-amber-500', 
    isSpecial: true,
    hasPix: false,
    hasDebitCard: false,
    hasCreditCard: false
  },
  { 
    name: 'Nubank', 
    logoUrl: 'https://img.logo.dev/nubank.com.br?token=live_6a1a28fd-6420-4492-aeb0-b297461d9de2&size=512&retina=true&format=png', 
    color: 'bg-purple-600',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 5000,
    closingDay: 25,
    dueDay: 5
  },
  { 
    name: 'Itaú', 
    logoUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQCvXjLoc7kMaHnDsaEUBEvCF4gg6Www13cj9W9xISOXA&s=10', 
    color: 'bg-orange-600',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 8000,
    closingDay: 20,
    dueDay: 1
  },
  { 
    name: 'Bradesco', 
    logoUrl: 'https://cidadewebsites.com.br/wp-content/uploads/2024/05/1-1.png', 
    color: 'bg-rose-600',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 6000,
    closingDay: 15,
    dueDay: 25
  },
  { 
    name: 'Santander', 
    logoUrl: 'https://static.vecteezy.com/system/resources/thumbnails/069/864/321/small_2x/glossy-santander-bank-logo-rounded-square-icon-free-png.png', 
    color: 'bg-rose-500',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 7000,
    closingDay: 18,
    dueDay: 28
  },
  { 
    name: 'Caixa', 
    logoUrl: 'https://seebvideira.com.br/uploads/92868821-e42d-4dd5-a71a-6ee1241c82e5/caixa-logo.svg', 
    color: 'bg-blue-600',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: false,
    defaultLimit: 0,
    closingDay: 1,
    dueDay: 10
  },
  { 
    name: 'Banco do Brasil', 
    logoUrl: 'https://www.siglaseabreviaturas.com/wp-content/uploads/2014/10/Banco-do-Brasil-logo-bb-siglas.jpg', 
    color: 'bg-amber-500',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 7500,
    closingDay: 10,
    dueDay: 20
  },
  { 
    name: 'Banco Inter', 
    logoUrl: 'https://static.bancointer.com.br/blog/banner-images/f680031d-5edc-4810-8b74-633569864e1b.jpg', 
    color: 'bg-orange-500',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 5000,
    closingDay: 22,
    dueDay: 2
  },
  { 
    name: 'Mercado Pago', 
    logoUrl: 'https://http2.mlstatic.com/D_NQ_NP_678228-MLA91027862512_092025-F.jpg', 
    color: 'bg-sky-500',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 3000,
    closingDay: 28,
    dueDay: 7
  },
  { 
    name: 'Stone', 
    logoUrl: 'https://conteudos.xpi.com.br/wp-content/uploads/2024/05/stoneco-600.png', 
    color: 'bg-emerald-600',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: false,
    defaultLimit: 0,
    closingDay: 1,
    dueDay: 10
  },
  { 
    name: 'C6 Bank', 
    logoUrl: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTieKJMDMEGpW3BObU7EpJpjlp6Cl6xXvmo2OTP_XA0C_oBq6BRCifh2Hk&s=10', 
    color: 'bg-slate-900',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 6000,
    closingDay: 24,
    dueDay: 4
  },
  { 
    name: 'PagBank', 
    logoUrl: 'https://play-lh.googleusercontent.com/X-KPLh6j19b9C0qz38_pO1lbpug_HOOwRkYaZFdrdFzMFlv2Vg1gsZ9RDjFrlUgj0LPlwSVqLVW5Q9lqJaG5aQ', 
    color: 'bg-emerald-500',
    type: 'integrated',
    hasPix: true,
    hasDebitCard: true,
    hasCreditCard: true,
    defaultLimit: 4000,
    closingDay: 20,
    dueDay: 30
  },
];
