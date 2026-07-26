import { NavLink } from '@/lib/navigation'
import { root } from '@/lib/root'
import { useIsNavigating } from '@point0/core/navigation'

const navItems = [
  { route: 'home', label: 'بازی‌ها', icon: '🃏' },
  { route: 'teams', label: 'تیم‌ها', icon: '👥' },
  { route: 'players', label: 'بازیکن‌ها', icon: '👤' },
] as const

export const generalLayout = root.lets('layout', 'generalLayout').layout(({ children }) => {
  const isNavigating = useIsNavigating()
  return (
    <div
      className="min-h-screen bg-background text-foreground transition-opacity duration-300 ease-in-out"
      style={{ opacity: isNavigating ? 0.6 : 1 }}
    >
      {/* Compact header — logo only on mobile, full nav appears from sm: up */}
      <header className="sticky top-0 z-10 border-b border-border/60 bg-background/90 px-4 py-3 shadow-md backdrop-blur sm:static sm:mx-auto sm:mt-4 sm:max-w-3xl sm:rounded-2xl sm:border sm:px-6 sm:py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between sm:mx-0 sm:max-w-none">
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            <NavLink className="hover:opacity-80" exactClassName="pointer-events-none" route="home">
              🃏 حکم سلطنتی
            </NavLink>
          </h1>
          {/* Full nav, hidden on small screens where the bottom tab bar takes over */}
          <nav className="hidden sm:block">
            <ul className="flex flex-wrap items-center gap-2">
              {navItems.map((item) => (
                <li key={item.route}>
                  <NavLink
                    exactClassName="pointer-events-none bg-primary/15 text-primary!"
                    className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent"
                    route={item.route}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-5 sm:px-6 sm:pb-8 lg:px-8">
        <div className="glass-panel rounded-2xl p-4 shadow-lg shadow-black/20 sm:p-6">{children}</div>
      </main>

      {/* Bottom tab bar — mobile only, thumb-reachable, respects iOS safe area */}
      <nav
        className="fixed inset-x-0 bottom-0 z-10 border-t border-border/60 bg-popover/95 shadow-lg shadow-black/40 backdrop-blur sm:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="flex items-stretch justify-around py-2">
          {navItems.map((item) => (
            <li key={item.route} className="flex-1">
              <NavLink
                route={item.route}
                exactClassName="bg-primary/15 text-primary rounded-full mx-2"
                className="flex flex-col items-center gap-0.5 px-2 py-2 text-xs font-medium text-muted-foreground"
              >
                <span className="text-lg leading-none">{item.icon}</span>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
})
