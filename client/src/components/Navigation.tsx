import { Link, useLocation } from "wouter";
import { Activity, Library, User, Menu, LogOut, Sword, Settings as SettingsIcon } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useTranslation } from "@/lib/i18n";

export function Navigation() {
  const [location] = useLocation();
  const { user, logout, isLoggingOut } = useAuth();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { href: "/library", label: t("nav.library"), icon: Library },
    { href: "/training", label: t("nav.training"), icon: Activity },
    ...(user ? [{ href: "/settings", label: t("nav.settings"), icon: SettingsIcon }] : []),
  ];

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="py-6 flex items-center gap-3 px-2">
        <div className="p-2 bg-primary rounded-lg">
          <Sword className="w-6 h-6 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">AIKIDO FLOW</h1>
          <p className="text-xs text-muted-foreground uppercase tracking-widest">{t("nav.motto")}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-2 mt-6">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <div
                onClick={() => setIsOpen(false)}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer group
                  ${isActive 
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20 translate-x-1" 
                    : "text-muted-foreground hover:bg-white hover:text-foreground hover:shadow-sm"
                  }
                `}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-primary"}`} />
                <span className="font-medium">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border pt-6 mt-6">
        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 px-4">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold border border-primary/20">
                {user.firstName?.[0] || user.email?.[0] || t("common.user")[0]}
              </div>
              <div className="overflow-hidden">
                <p className="font-semibold truncate">{user.firstName || t("common.user")}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => logout()}
              disabled={isLoggingOut}
            >
              <LogOut className="w-4 h-4 mr-2" />
              {t("nav.signOut")}
            </Button>
          </div>
        ) : (
          <div className="px-4">
            <Link href="/login">
              <Button 
                className="w-full bg-primary hover:bg-primary/90"
              >
                <User className="w-4 h-4 mr-2" />
                {t("nav.signInOrSignUp")}
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-background/50 p-4 backdrop-blur-sm md:block">
        <NavContent />
      </aside>

      {/* Mobile Header */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-background/95 px-3 backdrop-blur-md sm:px-4 md:hidden">
        <div className="flex items-center gap-2">
          <Sword className="w-5 h-5 text-primary" />
          <span className="text-lg font-bold text-primary">AIKIDO FLOW</span>
        </div>
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("nav.openMenu")}>
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[min(20rem,calc(100vw-2rem))] overflow-y-auto p-4">
            <NavContent />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
