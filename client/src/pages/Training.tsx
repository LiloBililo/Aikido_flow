import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useMovements } from "@/hooks/use-movements";
import { MovementCard } from "@/components/MovementCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlayCircle, StopCircle, RefreshCw, Volume2, SkipForward, SkipBack, Pause, Play, ArrowLeft } from "lucide-react";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "framer-motion";
import { type MovementSummary } from "@shared/schema";
import { DEFAULT_BELT_LEVELS } from "@shared/belt-levels";
import { MOVEMENT_CATEGORIES } from "@shared/movement-categories";
import {
  translateBeltLevel,
  translateMovementCategory,
  useTranslation,
} from "@/lib/i18n";
import {
  TRAINING_VOICES,
  createNameUtterance,
  getMovementVoicePath,
  getSavedTrainingVoice,
  getVoicePreviewPath,
  isTrainingVoice,
  saveTrainingVoice,
  type TrainingVoice,
} from "@/lib/movement-voices";

type TrainingState = "setup" | "announcing" | "delay" | "playing" | "waiting";
type VoiceTake = "1" | "2";

const movementAudio: Record<string, Record<VoiceTake, string>> = {
  "Tai No Henko": {
    "1": "/audio/tai-no-henko.mp3",
    "2": "/audio/tai-no-henko-voice-2.mp3",
  },
  "Ikkyo (First Teaching)": {
    "1": "/audio/ikkyo.mp3",
    "2": "/audio/ikkyo-voice-2.mp3",
  },
  "Shiho Nage (Four Directions Throw)": {
    "1": "/audio/shiho-nage.mp3",
    "2": "/audio/shiho-nage-voice-2.mp3",
  },
  "Irimi Nage (Entering Throw)": {
    "1": "/audio/irimi-nage.mp3",
    "2": "/audio/irimi-nage-voice-2.mp3",
  },
  "Mae-ukemi (Forward Roll)": {
    "1": "/audio/mae-ukemi.mp3",
    "2": "/audio/mae-ukemi-voice-2.mp3",
  },
};

export default function Training() {
  const [, setLocation] = useLocation();
  const { data: movements } = useMovements();
  const { locale, t } = useTranslation();
  const beltLevels = Array.from(new Set([
    ...DEFAULT_BELT_LEVELS,
    ...(movements?.map(movement => movement.beltLevel) ?? []),
  ]));
  const [filterBeltLevel, setFilterBeltLevel] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const filteredMovements = movements?.filter(movement =>
    (filterBeltLevel === "all" || movement.beltLevel === filterBeltLevel)
    && (filterCategory === "all" || movement.category === filterCategory)
  ) ?? [];
  
  // Setup State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedVoices, setSelectedVoices] = useState<Record<number, VoiceTake>>({});
  const [trainingVoice, setTrainingVoice] = useState<TrainingVoice>(getSavedTrainingVoice);
  const [delay, setDelay] = useState(3);
  const [isRandom, setIsRandom] = useState(true);
  const [isAutoLoop, setIsAutoLoop] = useState(true);
  
  // Session State
  const [state, setState] = useState<TrainingState>("setup");
  const [queue, setQueue] = useState<MovementSummary[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentMovement, setCurrentMovement] = useState<MovementSummary | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  // Refs for timers
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const countdownRemainingRef = useRef<number | null>(null);
  const nextMovementRef = useRef<() => void>(() => {});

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

  const stopVoicePreview = () => {
    previewAudioRef.current?.pause();
    previewAudioRef.current = null;
  };

  const playVoicePreview = (voice: TrainingVoice) => {
    stopVoicePreview();
    const audio = new Audio(getVoicePreviewPath(voice));
    previewAudioRef.current = audio;
    audio.play().catch(error => {
      // Pausing a preview before it starts also rejects play().
      if (previewAudioRef.current === audio) console.warn("Voice preview failed", error);
    });
  };

  useEffect(() => {
    // Some browsers only load the device voices after the first request.
    window.speechSynthesis.getVoices();
    return stopVoicePreview;
  }, []);

  const startSession = () => {
    if (selectedIds.length === 0) return;
    stopVoicePreview();
    
    const selected = movements?.filter(m => selectedIds.includes(m.id)) || [];
    const trainingQueue = isRandom ? shuffle(selected) : selected;
    
    setQueue(trainingQueue);
    setCurrentIndex(0);
    countdownRemainingRef.current = null;
    setState("announcing");
    setIsPlaying(true);
    setCurrentMovement(trainingQueue[0]);
  };

  const stopSession = () => {
    setState("setup");
    setIsPlaying(false);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    countdownRemainingRef.current = null;
    window.speechSynthesis.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
  };

  const goHome = () => {
    stopSession();
    setLocation("/");
  };

  const nextMovement = () => {
    countdownRemainingRef.current = null;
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
  nextMovementRef.current = nextMovement;

  const previousMovement = () => {
    if (currentIndex > 0) {
      countdownRemainingRef.current = null;
      setCurrentIndex(prev => prev - 1);
      setCurrentMovement(queue[currentIndex - 1]);
      setState("announcing");
    }
  };

  // State Machine Effect
  useEffect(() => {
    if (state !== "delay") {
      countdownRemainingRef.current = null;
    }
    if (!isPlaying || !currentMovement) return;

    let countdownStartedAt: number | null = null;
    let countdownStartingRemaining = 0;
    let countdownCompleted = false;

    const runStep = async () => {
      if (state === "announcing") {
        window.speechSynthesis.cancel();
        const speakMovementName = () => {
          const utterance = createNameUtterance(currentMovement.name);
          utterance.onend = () => setState("delay");
          window.speechSynthesis.speak(utterance);
        };
        const recordedTake = selectedVoices[currentMovement.id];
        const audioPath = currentMovement.voiceAudioUrl
          ?? (recordedTake && movementAudio[currentMovement.name]?.[recordedTake])
          ?? getMovementVoicePath(currentMovement.name, trainingVoice);

        if (audioPath) {
          const audio = new Audio(audioPath);
          audioRef.current = audio;
          audio.onended = () => setState("delay");
          const fallbackToSpeech = () => {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            speakMovementName();
          };
          audio.onerror = fallbackToSpeech;
          audio.play().catch(fallbackToSpeech);
        } else {
          speakMovementName();
        }
      } 
      else if (state === "delay") {
        countdownStartingRemaining = countdownRemainingRef.current ?? delay;
        const startedAt = Date.now();
        countdownStartedAt = startedAt;
        countdownRemainingRef.current = countdownStartingRemaining;
        setTimeLeft(Math.ceil(countdownStartingRemaining));

        timerRef.current = setInterval(() => {
          const remainingSeconds = Math.max(
            0,
            countdownStartingRemaining - (Date.now() - startedAt) / 1000,
          );
          countdownRemainingRef.current = remainingSeconds;
          setTimeLeft(Math.ceil(remainingSeconds));

          if (remainingSeconds <= 0) {
            countdownCompleted = true;
            countdownRemainingRef.current = null;
            if (timerRef.current) clearInterval(timerRef.current);
            timerRef.current = null;
            if (currentMovement.videoUrl) {
              setState("playing");
            } else {
              nextMovementRef.current();
            }
          }
        }, 100);
      }
    };

    runStep();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      if (state === "delay" && countdownStartedAt !== null && !countdownCompleted) {
        countdownRemainingRef.current = Math.max(
          0,
          countdownStartingRemaining - (Date.now() - countdownStartedAt) / 1000,
        );
      }
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [state, currentMovement, isPlaying, delay, selectedVoices, trainingVoice]);

  // Video Ended Handler
  const handleVideoEnded = () => {
    // If auto-loop, go to next immediately, else wait for user
    nextMovement();
  };

  if (state === "setup") {
    return (
      <div className="mx-auto max-w-6xl space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 sm:space-y-8">
        <div className="flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-center">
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
              <h1 className="text-2xl font-display font-bold text-primary sm:text-3xl">{t("training.title")}</h1>
              <p className="text-muted-foreground">{t("training.subtitle")}</p>
            </div>
          </div>
          <Button 
            size="lg"
            className="w-full md:w-auto bg-primary text-lg px-8 shadow-lg shadow-primary/25 hover:scale-105 transition-transform"
            disabled={selectedIds.length === 0}
            onClick={startSession}
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            {t("training.start", { count: selectedIds.length })}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Settings Panel */}
          <Card className="h-fit space-y-5 border-border/60 bg-white/80 p-4 shadow-sm backdrop-blur sm:space-y-6 sm:p-6 lg:col-span-1 xl:sticky xl:top-8">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Volume2 className="w-5 h-5" />
              Configurações da Sessão
            </h3>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>{t("training.delay")}</Label>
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
                <Label htmlFor="random">{t("training.random")}</Label>
                <Switch id="random" checked={isRandom} onCheckedChange={setIsRandom} />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="loop">{t("training.loop")}</Label>
                <Switch id="loop" checked={isAutoLoop} onCheckedChange={setIsAutoLoop} />
              </div>

              <div className="space-y-3 border-t pt-4">
                <div>
                  <Label htmlFor="training-voice">{t("training.voiceSettings")}</Label>
                  <p className="text-xs text-muted-foreground">{t("training.voiceHelp")}</p>
                </div>
                <div className="flex gap-2">
                  <Select
                    value={trainingVoice}
                    onValueChange={value => {
                      if (!isTrainingVoice(value)) return;
                      setTrainingVoice(value);
                      saveTrainingVoice(value);
                      playVoicePreview(value);
                    }}
                  >
                    <SelectTrigger id="training-voice">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRAINING_VOICES.map(voice => (
                        <SelectItem key={voice} value={voice}>
                          {t(`training.voice.${voice}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                    onClick={() => playVoicePreview(trainingVoice)}
                    aria-label={t("training.voicePreview")}
                    title={t("training.voicePreview")}
                  >
                    <Volume2 className="h-4 w-4" />
                  </Button>
                </div>
                {movements?.some(movement => movementAudio[movement.name]) && (
                  <p className="text-xs text-muted-foreground">{t("training.voiceExceptions")}</p>
                )}
                <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                  {movements?.filter(movement => movementAudio[movement.name]).map(movement => (
                    <div key={movement.id} className="space-y-1">
                      <Label htmlFor={`voice-${movement.id}`} className="text-xs">
                        {movement.name}
                      </Label>
                      <Select
                        value={selectedVoices[movement.id] ?? "session"}
                        onValueChange={value => {
                          setSelectedVoices(previous => {
                            const { [movement.id]: _removed, ...others } = previous;
                            return value === "1" || value === "2"
                              ? { ...others, [movement.id]: value }
                              : others;
                          });
                        }}
                      >
                        <SelectTrigger id={`voice-${movement.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="session">{t("training.voiceSession")}</SelectItem>
                          <SelectItem value="1">{t("training.voiceOne")}</SelectItem>
                          <SelectItem value="2">{t("training.voiceTwo")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t">
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">{t("training.quickSelection")}</span>
                </div>
                <div className="mb-3 flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => setSelectedIds(movements?.map(m => m.id) || [])}>{t("common.all")}</Button>
                  <Button variant="outline" size="sm" onClick={() => setSelectedIds([])}>{t("common.none")}</Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={filteredMovements.length === 0}
                    onClick={() => {
                      const ids = filteredMovements.map(movement => movement.id);
                      setSelectedIds(previous => Array.from(new Set([...previous, ...ids])));
                    }}
                  >
                    {t("training.selectFiltered")}
                  </Button>
                </div>
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <Label className="w-20 shrink-0 pt-1 text-xs text-muted-foreground">{t("library.belt")}</Label>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={filterBeltLevel === "all" ? "default" : "outline"}
                        size="sm"
                        aria-pressed={filterBeltLevel === "all"}
                        onClick={() => setFilterBeltLevel("all")}
                      >
                        {t("common.all")}
                      </Button>
                      {beltLevels.map(level => (
                        <Button
                          key={level}
                          variant={filterBeltLevel === level ? "default" : "outline"}
                          size="sm"
                          aria-pressed={filterBeltLevel === level}
                          className="whitespace-nowrap"
                          onClick={() => setFilterBeltLevel(level)}
                        >
                          {translateBeltLevel(level, locale)}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Label className="w-20 shrink-0 pt-1 text-xs text-muted-foreground">{t("library.category")}</Label>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={filterCategory === "all" ? "default" : "outline"}
                        size="sm"
                        aria-pressed={filterCategory === "all"}
                        onClick={() => setFilterCategory("all")}
                      >
                        {t("common.all")}
                      </Button>
                      {MOVEMENT_CATEGORIES.map(category => (
                        <Button
                          key={category}
                          variant={filterCategory === category ? "default" : "outline"}
                          size="sm"
                          aria-pressed={filterCategory === category}
                          onClick={() => setFilterCategory(category)}
                        >
                          {translateMovementCategory(category, locale)}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Selection Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
            {filteredMovements.map(movement => (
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
    <div className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-background">
      {/* Top Bar */}
      <div className="flex min-h-16 items-center justify-between gap-2 border-b border-border bg-white/90 px-2 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Button variant="ghost" onClick={stopSession} className="shrink-0 px-2 text-muted-foreground hover:text-destructive sm:px-4">
            <StopCircle className="h-5 w-5 sm:mr-2" />
            <span className="hidden sm:inline">{t("training.endSession")}</span>
            <span className="sm:hidden">{t("training.endShort")}</span>
          </Button>
          <div className="h-6 w-px shrink-0 bg-border" />
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground sm:text-sm">
            {currentIndex + 1} / {queue.length}
          </span>
        </div>
        <div className="truncate text-right text-xs font-bold uppercase tracking-wider text-primary sm:text-sm sm:tracking-widest">{t("training.mode")}</div>
      </div>

      {/* Main Content Area */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden p-3 sm:p-6">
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
              className="relative z-10 max-w-2xl space-y-4 px-2 text-center sm:space-y-6"
            >
              <h2 className="text-sm uppercase tracking-[0.15em] text-muted-foreground sm:text-xl sm:tracking-[0.2em]">{t("training.nextTechnique")}</h2>
              <h1 className="break-words text-3xl font-display font-bold leading-tight text-primary sm:text-5xl md:text-7xl">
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
              <div className="text-7xl font-mono font-bold tabular-nums text-primary/20 sm:text-9xl">
                {timeLeft}
              </div>
              <p className="text-muted-foreground mt-4 font-medium uppercase tracking-widest">{t("training.getReady")}</p>
            </motion.div>
          )}

          {state === "playing" && currentMovement && (
            <motion.div
              key="video"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="relative z-10 aspect-video max-h-full w-full max-w-5xl overflow-hidden rounded-lg bg-black shadow-2xl ring-1 ring-white/10 sm:rounded-xl"
            >
              <ReactPlayer
                src={currentMovement.videoUrl || ""}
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
      <div className="flex min-h-20 items-center justify-center gap-4 border-t border-border bg-white px-3 pb-[env(safe-area-inset-bottom)] sm:min-h-24 sm:gap-6 sm:px-6">
        <Button size="icon" variant="outline" className="h-11 w-11 shrink-0 rounded-full sm:h-12 sm:w-12" onClick={previousMovement} aria-label={t("training.previous")}>
          <SkipBack className="w-5 h-5" />
        </Button>
        
        <Button 
          size="icon" 
          className={`h-14 w-14 shrink-0 rounded-full shadow-xl transition-all sm:h-16 sm:w-16 ${isPlaying ? 'bg-primary' : 'bg-accent'}`}
          onClick={() => setIsPlaying(!isPlaying)}
          aria-label={isPlaying ? t("training.pause") : t("training.resume")}
        >
          {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
        </Button>

        <Button size="icon" variant="outline" className="h-11 w-11 shrink-0 rounded-full sm:h-12 sm:w-12" onClick={nextMovement} aria-label={t("training.next")}>
          <SkipForward className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
}
