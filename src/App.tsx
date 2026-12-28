import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2, ShieldAlert } from 'lucide-react'
import { AuthProvider, useAuth } from '@/providers/auth-provider'
import { useSessaoInativa } from '@/hooks/use-sessao-inativa'
import { LookupsProvider } from '@/providers/lookups-provider'
import { ThemeProvider } from '@/providers/theme-provider'
import { AppLayout } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { AutorizarPage } from '@/pages/autorizar'
import { LoginPage } from '@/pages/login'
import { IndicadoresPage } from '@/pages/indicadores'
import { DashboardPage } from '@/pages/dashboard'
import { OportunidadesPage } from '@/pages/oportunidades'
import { FunilPage } from '@/pages/funil'
import { ContatosPage } from '@/pages/contatos'
import { EmpresasPage } from '@/pages/empresas'

function Gate() {
  const { session, usuario, loading, signOut } = useAuth()
  useSessaoInativa(!!session)

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    )
  }

  // Login válido não basta: o usuário precisa estar em crm.usuarios_app
  if (!usuario) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <ShieldAlert className="h-8 w-8 text-amber-500" />
        <p className="max-w-sm text-sm text-muted-foreground">
          Seu login funcionou, mas este usuário ainda não tem acesso ao CRM. Peça a liberação ao responsável.
        </p>
        <Button variant="outline" onClick={() => void signOut()}>
          Sair
        </Button>
      </div>
    )
  }

  return (
    <LookupsProvider>
      <Routes>
        <Route path="oauth/consent" element={<AutorizarPage />} />
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="indicadores" element={<IndicadoresPage />} />
          <Route path="oportunidades" element={<OportunidadesPage />} />
          <Route path="funil" element={<FunilPage />} />
          <Route path="contatos" element={<ContatosPage />} />
          <Route path="empresas" element={<EmpresasPage />} />
          <Route path="leads" element={<Navigate to="/oportunidades" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </LookupsProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={300}>
        <AuthProvider>
          <BrowserRouter>
            <Gate />
          </BrowserRouter>
        </AuthProvider>
        <Toaster richColors position="bottom-right" />
      </TooltipProvider>
    </ThemeProvider>
  )
}
