import { NavLink } from 'react-router-dom'
import { BarChart3, Building2, KanbanSquare, LayoutDashboard, PhoneCall, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const sections: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/', label: 'Painel', icon: LayoutDashboard },
      { to: '/indicadores', label: 'Indicadores', icon: BarChart3 },
    ],
  },
  {
    title: 'Comercial',
    items: [
      { to: '/oportunidades', label: 'Oportunidades', icon: KanbanSquare },
      { to: '/funil', label: 'Funil', icon: PhoneCall },
      { to: '/contatos', label: 'Contatos', icon: Users },
      { to: '/empresas', label: 'Empresas', icon: Building2 },
    ],
  },
]

export function AppSidebar({ collapsed }: { collapsed: boolean }) {
  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200',
        collapsed ? 'w-[68px]' : 'w-60',
      )}
    >
      <div className="flex h-14 items-center gap-2.5 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        {!collapsed && (
          <div className="leading-tight">
            <p className="text-sm font-semibold text-foreground">Funil CRM</p>
            <p className="text-[11px] text-muted-foreground">CRM comercial</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((section, i) => (
          <div key={i} className="space-y-1">
            {section.title && !collapsed && (
              <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                {section.title}
              </p>
            )}
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors',
                    isActive
                      ? 'bg-sidebar-accent font-medium text-foreground'
                      : 'text-sidebar-foreground hover:bg-secondary hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors',
                        isActive ? 'border-primary/40 bg-primary/15 text-primary' : 'border-border bg-secondary/60',
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                    </span>
                    {!collapsed && item.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  )
}
