import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Sword, Activity, Library, Info } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";

export default function Home() {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <div className="relative flex min-h-[calc(100dvh-6rem)] flex-col items-center justify-center overflow-hidden p-4 text-center sm:p-6 sm:pb-16 md:min-h-[calc(100dvh-4rem)]">
      {/* Abstract Background Shapes */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-3xl" />

      <div className="z-10 max-w-3xl space-y-6 animate-in fade-in zoom-in duration-700 sm:space-y-8">
        <div className="inline-flex items-center justify-center p-4 bg-white rounded-2xl shadow-xl shadow-primary/10 mb-4 ring-1 ring-border">
          <Sword className="w-12 h-12 text-primary" />
        </div>
        
        <h1 className="text-4xl font-display font-bold leading-tight tracking-tight text-primary sm:text-5xl md:text-7xl">
          {t("home.titlePrefix")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/70">{t("home.flow")}</span>
        </h1>
        
        <p className="mx-auto max-w-xl text-base leading-relaxed text-muted-foreground sm:text-xl">
          {t("home.description")}
        </p>

        <div
          role="note"
          className="mx-auto flex max-w-xl items-start gap-3 rounded-xl border border-primary/20 bg-white/80 p-4 text-left text-sm leading-relaxed text-foreground shadow-sm"
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            <strong className="font-semibold">{t("home.disclaimerTitle")}</strong>{" "}
            {t("home.disclaimer")}
          </p>
        </div>

        <div className="flex flex-col justify-center gap-3 pt-4 sm:flex-row sm:gap-4 sm:pt-8">
          {!isLoading && !isAuthenticated && (
            <Link href="/login">
              <Button size="lg" className="h-12 w-full rounded-xl px-5 text-base shadow-lg shadow-primary/20 transition-all hover:-translate-y-1 sm:h-14 sm:w-auto sm:px-8 sm:text-lg">
                {t("home.login")}
              </Button>
            </Link>
          )}
          <Link href="/library">
            <Button size="lg" className="h-12 w-full rounded-xl px-5 text-base shadow-lg shadow-primary/20 transition-all hover:-translate-y-1 sm:h-14 sm:w-auto sm:px-8 sm:text-lg">
              <Library className="w-5 h-5 mr-2" />
              {t("home.manageLibrary")}
            </Button>
          </Link>
          <Link href="/training">
            <Button size="lg" variant="outline" className="h-12 w-full rounded-xl border-2 px-5 text-base transition-all hover:-translate-y-1 hover:bg-secondary sm:h-14 sm:w-auto sm:px-8 sm:text-lg">
              <Activity className="w-5 h-5 mr-2" />
              {t("home.startTraining")}
            </Button>
          </Link>
        </div>
      </div>

      <footer className="z-10 mt-8 text-xs text-muted-foreground/50 sm:absolute sm:bottom-6 sm:mt-0 sm:text-sm">
        {t("home.footer")}
      </footer>
    </div>
  );
}
