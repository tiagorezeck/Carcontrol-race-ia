"use client";

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  moduloKey?: string;
}

export function ProtectedRoute({ children, moduloKey }: ProtectedRouteProps) {
  const { user, hasPermission } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (moduloKey && !hasPermission(moduloKey)) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] text-center p-6">
        <div className="w-16 h-16 bg-status-danger/10 rounded-full flex items-center justify-center mb-4">
          <span className="text-2xl">🚫</span>
        </div>
        <h1 className="text-xl font-black text-foreground">Acesso Restrito</h1>
        <p className="text-sm text-muted-foreground max-w-xs mt-2">
          Seu perfil de usuário não tem permissão para acessar o módulo <strong>{moduloKey.toUpperCase()}</strong>.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}