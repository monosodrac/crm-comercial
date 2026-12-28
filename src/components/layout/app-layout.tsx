import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChevronRight, LogOut, Moon, PanelLeft, Sun, UserRound } from 'lucide-react'
import { AppSidebar } from './app-sidebar'
import { GlobalSearch } from './global-search'
import { useAuth } from '@/providers/auth-provider'
import { useTheme } from '@/providers/theme-provider'
import { AvatarMembro } from '@/components/avatar-membro'
import { MeuPerfilDialog } from './meu-perfil-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const titles: Record<string, string> = {
  '/': 'Painel',
  '/indicadores': 'Indicadores',
  '/oportunidades': 'Oportunidades',
  '/funil': 'Funil',
  '/contatos': 'Contatos',
  '/empresas': 'Empresas',
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [perfilAberto, setPerfilAberto] = useState(false)
  const { pathname } = useLocation()
  const { membro, session, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const nome = membro?.nome ?? session?.user.email ?? ''

  return (
    <div className="flex h-full overflow-hidden">
      <AppSidebar collapsed={collapsed} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCollapsed((c) => !c)} aria-label="Recolher menu">
            <PanelLeft className="h-4 w-4" />
          </Button>
          <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span>Funil CRM</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground">{titles[pathname] ?? ''}</span>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <GlobalSearch />
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggle} aria-label="Alternar tema">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full outline-none ring-ring focus-visible:ring-2">
                <AvatarMembro nome={nome} foto={membro?.foto_url} className="h-8 w-8" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">{membro?.nome ?? 'Usuário'}</p>
                  <p className="truncate text-xs text-muted-foreground">{session?.user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setPerfilAberto(true)}>
                  <UserRound className="mr-2 h-4 w-4" />
                  Meu perfil
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOut()}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="relative min-h-0 flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
      <MeuPerfilDialog open={perfilAberto} onOpenChange={setPerfilAberto} />
    </div>
  )
}
