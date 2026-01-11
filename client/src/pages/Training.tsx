import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useMovements } from "@/hooks/use-movements";
import { MovementCard } from "@/components/MovementCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlayCircle, StopCircle, RefreshCw, Volume2, SkipForward, SkipBack, Pause, Play, ArrowLeft } from "lucide-react";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "framer-motion";
import { type Movement } from "@shared/schema";

type TrainingState = "setup" | "announcing" | "delay" | "playing" | "waiting";

export default function Training() {
  const [, setLocation] = useLocation();
  const { data: movements } = useMovements();
  
  // Setup State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [delay, setDelay] = useState(3);
  const [isRandom, setIsRandom] = useState(true);
  const [isAutoLoop, setIsAutoLoop] = useState(true);
  
  // Session State
  const [state, setState] = useState<TrainingState>("setup");
  const [queue, setQueue] = useState<Movement[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentMovement, setCurrentMovement] = useState<Movement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  // Refs for timers
  const timerRef = useRef<NodeJS.Timeout>();

  // Helper to shuffle array
  const shuffle = <T,>(array: T[]): T[] => {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const startSession = () => {
    if (selectedIds.length === 0) return;
    
    const selected = movements?.filter(m => selectedIds.includes(m.id)) || [];
    const trainingQueue = isRandom ? shuffle(selected) : selected;
    
    setQueue(trainingQueue);
    setCurrentIndex(0);
    setState("announcing");
    setIsPlaying(true);
    setCurrentMovement(trainingQueue[0]);
  };

  const stopSession = () => {
    setState("setup");
    setIsPlaying(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    window.speechSynthesis.cancel();
  };

  const goHome = () => {
    stopSession();
    setLocation("/");
  };

  const nextMovement = () => {
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(prev => prev + 1);
      setCurrentMovement(queue[currentIndex + 1]);
      setState("announcing");
    } else if (isAutoLoop) {
      // Re-shuffle if random
      if (isRandom) setQueue(shuffle(queue));
      setCurrentIndex(0);
      setCurrentMovement(queue[0]);
      setState("announcing");
    } else {
      stopSession();
    }
  };

  const previousMovement = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setCurrentMovement(queue[currentIndex - 1]);
      setState("announcing");
    }
  };

  // State Machine Effect
  useEffect(() => {
    if (!isPlaying || !currentMovement) return;

    const runStep = async () => {
      if (state === "announcing") {
        // Speak
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(currentMovement.name);
        utterance.rate = 0.9;
        utterance.onend = () => setState("delay");
        window.speechSynthesis.speak(utterance);
      } 
      else if (state === "delay") {
        // Countdown
        setTimeLeft(delay);
        const interval = setInterval(() => {
          setTimeLeft(prev => {
            if (prev <= 1) {
              clearInterval(interval);
              setState("playing");
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        timerRef.current = interval as unknown as NodeJS.Timeout; // Type assertion for strict mode
      }
    };

    runStep();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state, currentMovement, isPlaying, delay]);

  // Video Ended Handler
  const handleVideoEnded = () => {
    // If auto-loop, go to next immediately, else wait for user
    nextMovement();
  };

  if (state === "setup") {
    return (
      <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={goHome}
              className="hover:bg-primary/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-display font-bold text-primary">Configuração de Treino</h1>
              <p className="text-muted-foreground">Configure sua sessão e selecione as técnicas.</p>
            </div>
          </div>
          <Button 
            size="lg"
            className="w-full md:w-auto bg-primary text-lg px-8 shadow-lg shadow-primary/25 hover:scale-105 transition-transform"
            disabled={selectedIds.length === 0}
            onClick={startSession}
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            Começar Treino ({selectedIds.length})
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Settings Panel */}
          <Card className="p-6 h-fit space-y-6 bg-white/80 backdrop-blur border-border/60 shadow-sm lg:sticky lg:top-8">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Volume2 className="w-5 h-5" />
              Configurações da Sessão
            </h3>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Atraso após o nome (segundos)</Label>
                  <span className="font-mono font-bold text-primary">{delay}s</span>
                </div>
                <Slider 
                  value={[delay]} 
                  onValueChange={([v]) => setDelay(v)} 
                  min={1} 
                  max={10} 
                  step={1} 
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="random">Ordem Aleatória</Label>
                <Switch id="random" checked={isRandom} onCheckedChange={setIsRandom} />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="loop">Repetir Playlist</Label>
                <Switch id="loop" checked={isAutoLoop} onCheckedChange={setIsAutoLoop} />
              </div>

              <div className="pt-4 border-t">
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">Seleção Rápida</span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => setSelectedIds(movements?.map(m => m.id) || [])}>Todos</Button>
                  <Button variant="outline" size="sm" onClick={() => setSelectedIds([])}>Nenhum</Button>
                  {["fundacional", "projeção", "imobilização"].map(cat => (
                    <Button 
                      key={cat} 
                      variant="outline" 
                      size="sm" 
                      className="capitalize"
                      onClick={() => {
                        const ids = movements?.filter(m => m.category === cat).map(m => m.id) || [];
                        setSelectedIds(prev => [...new Set([...prev, ...ids])]);
                      }}
                    >
                      {cat}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Selection Grid */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {movements?.map(movement => (
              <MovementCard 
                key={movement.id}
                movement={movement}
                onPlay={() => {}} 
                isSelectable
                isSelected={selectedIds.includes(movement.id)}
                onToggleSelect={toggleSelect}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Active Training Mode
  return (
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      {/* Top Bar */}
      <div className="h-16 border-b border-border bg-white/50 backdrop-blur px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={stopSession} className="text-muted-foreground hover:text-destructive">
            <StopCircle className="w-5 h-5 mr-2" />
            Encerrar Sessão
          </Button>
          <div className="h-4 w-px bg-border" />
          <span className="font-mono text-sm text-muted-foreground">
            {currentIndex + 1} / {queue.length}
          </span>
        </div>
        <div className="font-bold text-primary tracking-widest uppercase text-sm">Modo de Treino</div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Decorative Background */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
           <RefreshCw className="w-96 h-96 animate-spin-slow" />
        </div>

        <AnimatePresence mode="wait">
          {state === "announcing" && (
            <motion.div 
              key="announce"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="text-center space-y-6 max-w-2xl relative z-10"
            >
              <h2 className="text-xl text-muted-foreground uppercase tracking-[0.2em]">Próxima Técnica</h2>
              <h1 className="text-5xl md:text-7xl font-display font-bold text-primary leading-tight">
                {currentMovement?.name}
              </h1>
              <div className="flex justify-center">
                <div className="animate-pulse w-3 h-3 rounded-full bg-accent" />
              </div>
            </motion.div>
          )}

          {state === "delay" && (
            <motion.div
              key="delay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center z-10"
            >
              <div className="text-9xl font-mono font-bold text-primary/20 tabular-nums">
                {timeLeft}
              </div>
              <p className="text-muted-foreground mt-4 font-medium uppercase tracking-widest">Prepare-se</p>
            </motion.div>
          )}

          {state === "playing" && currentMovement && (
            <motion.div
              key="video"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full max-w-5xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 z-10"
            >
              <ReactPlayer
                url={currentMovement.videoUrl || ""}
                width="100%"
                height="100%"
                playing={true}
                controls={true}
                onEnded={handleVideoEnded}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Control Bar */}
      <div className="h-24 border-t border-border bg-white px-6 flex items-center justify-center gap-6">
        <Button size="icon" variant="outline" className="h-12 w-12 rounded-full" onClick={previousMovement}>
          <SkipBack className="w-5 h-5" />
        </Button>
        
        <Button 
          size="icon" 
          className={`h-16 w-16 rounded-full shadow-xl transition-all ${isPlaying ? 'bg-primary' : 'bg-accent'}`}
          onClick={() => setIsPlaying(!isPlaying)}
        >
          {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
        </Button>

        <Button size="icon" variant="outline" className="h-12 w-12 rounded-full" onClick={nextMovement}>
          <SkipForward className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
}
