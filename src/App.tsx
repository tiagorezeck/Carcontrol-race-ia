import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider } from "@/contexts/AppContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import Index from "./pages/Index";
import AgendaPage from "./pages/AgendaPage";
import CheckInPage from "./pages/CheckInPage";
import CaixaVendasPage from "./pages/CaixaVendasPage";
import EstoquePage from "./pages/EstoquePage";
import FinanceiroPage from "./pages/FinanceiroPage";
import ComercialPage from "./pages/ComercialPage";
import CRMPage from "./pages/CRMPage";
import PosVendaPage from "./pages/PosVendaPage";
import MarketingPage from "./pages/MarketingPage";
import DashboardPage from "./pages/DashboardPage";
import CadastrosPage from "./pages/CadastrosPage";
import ConfiguracoesPage from "./pages/ConfiguracoesPage";
import GestaoAVistaPage from "./pages/GestaoAVistaPage";
import CometRacePage from "./pages/CometRacePage";
import LoginPage from "./pages/LoginPage";
import PerformancePage from "./pages/PerformancePage";
import MobilePage from "./pages/MobilePage";
import PublicSignaturePage from "./pages/PublicSignaturePage";
import PublicQuotationPage from "./pages/PublicQuotationPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <ThemeProvider>
        <AppProvider>
          <AuthProvider>
            <Toaster />
            <Sonner />
            <PWAInstallPrompt />
            <BrowserRouter
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
              }}
            >
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/mobile" element={<Navigate to="/" replace />} />
                <Route path="/app" element={<Navigate to="/" replace />} />
                
                {/* Rotas Públicas de Assinatura Digital e Aprovação de Cotações (Acesso Direto pelo Celular / WhatsApp) */}
                <Route path="/assinar/:type/:osId" element={<PublicSignaturePage />} />
                <Route path="/assinar/proposta/:osId" element={<PublicSignaturePage forcedType="proposta" />} />
                <Route path="/assinar/entrega/:osId" element={<PublicSignaturePage forcedType="entrega" />} />
                <Route path="/public/proposta/:osId" element={<PublicSignaturePage forcedType="proposta" />} />
                <Route path="/public/entrega/:osId" element={<PublicSignaturePage forcedType="entrega" />} />
                <Route path="/public/cotacao/:osId" element={<PublicQuotationPage />} />
                <Route path="/assinar/cotacao/:osId" element={<PublicQuotationPage />} />

                <Route path="/gestao-a-vista" element={<ProtectedRoute><GestaoAVistaPage /></ProtectedRoute>} />
                <Route path="/satelite" element={<ProtectedRoute moduloKey="satelite"><CometRacePage /></ProtectedRoute>} />
                <Route path="/comet-race" element={<ProtectedRoute moduloKey="satelite"><CometRacePage /></ProtectedRoute>} />
                
                <Route element={<AppLayout />}>
                  <Route path="/" element={<ProtectedRoute moduloKey="painel"><Index /></ProtectedRoute>} />
                  <Route path="/agenda" element={<ProtectedRoute moduloKey="agenda"><AgendaPage /></ProtectedRoute>} />
                  <Route path="/checkin" element={<ProtectedRoute moduloKey="checkin"><CheckInPage /></ProtectedRoute>} />
                  <Route path="/caixa" element={<ProtectedRoute moduloKey="caixa"><CaixaVendasPage /></ProtectedRoute>} />
                  <Route path="/estoque" element={<ProtectedRoute moduloKey="estoque"><EstoquePage /></ProtectedRoute>} />
                  <Route path="/comercial" element={<ProtectedRoute moduloKey="comercial"><ComercialPage /></ProtectedRoute>} />
                  <Route path="/marketing" element={<ProtectedRoute moduloKey="marketing"><MarketingPage /></ProtectedRoute>} />
                  <Route path="/crm" element={<ProtectedRoute moduloKey="crm"><CRMPage /></ProtectedRoute>} />
                  <Route path="/pos-venda" element={<ProtectedRoute moduloKey="pos-venda"><PosVendaPage /></ProtectedRoute>} />
                  <Route path="/posvenda" element={<Navigate to="/pos-venda" replace />} />
                  <Route path="/performance" element={<ProtectedRoute moduloKey="painel"><PerformancePage /></ProtectedRoute>} />
                  <Route path="/financeiro" element={<ProtectedRoute moduloKey="financeiro"><FinanceiroPage /></ProtectedRoute>} />
                  <Route path="/dashboard" element={<ProtectedRoute moduloKey="dashboard"><DashboardPage /></ProtectedRoute>} />
                  <Route path="/cadastros" element={<ProtectedRoute moduloKey="cadastros"><CadastrosPage /></ProtectedRoute>} />
                  <Route path="/configuracoes" element={<ProtectedRoute moduloKey="configuracoes"><ConfiguracoesPage /></ProtectedRoute>} />
                </Route>
                
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </AppProvider>
      </ThemeProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;