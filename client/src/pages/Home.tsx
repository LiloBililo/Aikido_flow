import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Sword, Activity, Library } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-6 text-center relative overflow-hidden">
      {/* Abstract Background Shapes */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent/5 rounded-full blur-3xl" />

      <div className="z-10 max-w-3xl space-y-8 animate-in fade-in zoom-in duration-700">
        <div className="inline-flex items-center justify-center p-4 bg-white rounded-2xl shadow-xl shadow-primary/10 mb-4 ring-1 ring-border">
          <Sword className="w-12 h-12 text-primary" />
        </div>
        
        <h1 className="text-5xl md:text-7xl font-display font-bold text-primary tracking-tight leading-tight">
          Domine seu <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-primary/70">Flow</span>
        </h1>
        
        <p className="text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed">
          Seu companheiro pessoal de dojo de Aikido. Construa sua biblioteca, organize seu treino e aperfeiçoe sua forma através da repetição focada.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
          <Link href="/login">
            <Button size="lg" className="h-14 px-8 text-lg rounded-xl shadow-lg shadow-primary/20 hover:-translate-y-1 transition-all">
              Login
            </Button>
          </Link>
          <Link href="/library">
            <Button size="lg" className="h-14 px-8 text-lg rounded-xl shadow-lg shadow-primary/20 hover:-translate-y-1 transition-all">
              <Library className="w-5 h-5 mr-2" />
              Gerenciar Biblioteca
            </Button>
          </Link>
          <Link href="/training">
            <Button size="lg" variant="outline" className="h-14 px-8 text-lg rounded-xl border-2 hover:bg-secondary hover:-translate-y-1 transition-all">
              <Activity className="w-5 h-5 mr-2" />
              Começar Treino
            </Button>
          </Link>
        </div>
      </div>

      <footer className="absolute bottom-6 text-sm text-muted-foreground/50">
        AIKIDO FLOW • MAESTRIA EM MOVIMENTO
      </footer>
    </div>
  );
}
