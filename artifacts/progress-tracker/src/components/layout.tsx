import { Link, useLocation } from "wouter"
import { Home, List, Award, User, Plus, Target, Rss, Users, Clipboard, MessageSquare, LogOut } from "lucide-react"
import { Button } from "./ui/button"
import { cn } from "@/lib/utils"
import { useAuth } from "@workspace/replit-auth-web"

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation()
  const { user, logout } = useAuth()

  const coreNav = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/activities", label: "Activities", icon: List },
    { href: "/goals", label: "Goals", icon: Target },
    { href: "/achievements", label: "Achievements", icon: Award },
    { href: "/profile", label: "Profile", icon: User },
  ]

  const communityNav = [
    { href: "/community/feed", label: "Feed", icon: Rss },
    { href: "/community/friends", label: "Friends", icon: Users },
    { href: "/community/boards", label: "Boards", icon: Clipboard },
    { href: "/community/messages", label: "Messages", icon: MessageSquare },
  ]

  function NavLink({ href, label, icon: Icon }: { href: string; label: string; icon: any }) {
    const isActive = location === href || (href !== "/" && location.startsWith(href))
    return (
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-md transition-colors font-medium text-sm",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
      >
        <Icon className="w-4 h-4" />
        {label}
      </Link>
    )
  }

  const allMobileNav = [...coreNav, ...communityNav]

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Sidebar - desktop */}
      <aside className="hidden md:flex w-60 flex-col border-r border-border bg-card flex-shrink-0">
        <div className="p-5">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tighter text-primary">
            <div className="w-7 h-7 bg-primary text-primary-foreground rounded flex items-center justify-center text-xs font-black">
              QL
            </div>
            QuestLog
          </Link>
          {user && (
            <p className="text-xs text-muted-foreground mt-1 truncate">
              {user.firstName ?? user.email ?? 'Player'}
            </p>
          )}
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {/* Core */}
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3 py-1 mt-1">Quest</p>
          {coreNav.map((item) => <NavLink key={item.href} {...item} />)}

          {/* Community */}
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground/60 px-3 py-1 mt-3">Community</p>
          {communityNav.map((item) => <NavLink key={item.href} {...item} />)}
        </nav>

        <div className="p-3 border-t border-border space-y-2">
          <Link href="/log">
            <Button className="w-full gap-2 font-bold tracking-wide" size="sm">
              <Plus className="w-4 h-4" />
              LOG SESSION
            </Button>
          </Link>
          <button
            onClick={logout}
            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground rounded transition-colors"
          >
            <LogOut className="w-3 h-3" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0">
        <div className="flex-1 overflow-y-auto p-4 md:p-8 relative z-0 pb-20 md:pb-8">
          {children}
        </div>
      </main>

      {/* Bottom nav - mobile (only core items to save space) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-card flex justify-around p-2 pb-safe z-50">
        {[...coreNav.slice(0, 4), { href: "/community/feed", label: "Social", icon: Rss }].map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 p-2 rounded-md transition-colors min-w-[3rem]",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[9px] font-medium">{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
