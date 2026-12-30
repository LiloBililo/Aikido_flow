import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { useMovements } from "@/hooks/use-movements";
import { MovementCard } from "@/components/MovementCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlayCircle, StopCircle, RefreshCw, Volume2, SkipForward, SkipBack, Pause, Play, ArrowLeft, ArrowUp, ArrowDown } from "lucide-react";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "framer-motion";
import { type MovementSummary } from "@shared/schema";
import { DEFAULT_BELT_LEVELS } from "@shared/belt-levels";
import { MOVEMENT_CATEGORIES } from "@shared/movement-categories";
import { Input } from "@/components/ui/input";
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

type TrainingState = "setup" | "announcing" | "delay" | "weapon-count" | "playing" | "waiting";
type VoiceTake = "1" | "2";
type ExamPreviousSelection = "all" | "random" | "manual";
type WeaponsScope = "all" | "categories";
type TrainingOrder = "random" | "categories" | "library";

const EXAM_BELT_ORDER_STORAGE_KEY = "aikido-flow-exam-belt-order";
const TRAINING_CATEGORY_ORDER_STORAGE_KEY = "aikido-flow-training-category-order";

function getSavedExamBeltOrder(): string[] {
  const saved = window.localStorage.getItem(EXAM_BELT_ORDER_STORAGE_KEY);
  if (!saved) return [...DEFAULT_BELT_LEVELS];

  try {
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.every(level => typeof level === "string")
      ? Array.from(new Set(parsed))
      : [...DEFAULT_BELT_LEVELS];
  } catch {
    return [...DEFAULT_BELT_LEVELS];
  }
}

function getSavedCategoryOrder(): string[] {
  const saved = window.localStorage.getItem(TRAINING_CATEGORY_ORDER_STORAGE_KEY);
  if (!saved) return [...MOVEMENT_CATEGORIES];

  try {
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.every(category => typeof category === "string")
      ? Array.from(new Set([...parsed, ...MOVEMENT_CATEGORIES]))
      : [...MOVEMENT_CATEGORIES];
  } catch {
    return [...MOVEMENT_CATEGORIES];
  }
}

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
  const beltLevels = useMemo(() => Array.from(new Set([
    ...DEFAULT_BELT_LEVELS,
    ...(movements?.map(movement => movement.beltLevel) ?? []),
  ])), [movements]);
  const [examBeltOrder, setExamBeltOrder] = useState<string[]>(getSavedExamBeltOrder);
  const [categoryOrder, setCategoryOrder] = useState<string[]>(getSavedCategoryOrder);
  const orderedBeltLevels = useMemo(() => [
    ...examBeltOrder.filter(level => beltLevels.includes(level)),
    ...beltLevels.filter(level => !examBeltOrder.includes(level)),
  ], [beltLevels, examBeltOrder]);
  const [filterBeltLevels, setFilterBeltLevels] = useState<string[]>([]);
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const filteredMovements = movements?.filter(movement =>
    (filterBeltLevels.length === 0 || filterBeltLevels.includes(movement.beltLevel))
    && (filterCategories.length === 0 || filterCategories.includes(movement.category))
  ) ?? [];
  
  // Setup State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isExamMode, setIsExamMode] = useState(false);
  const [isWeaponsMode, setIsWeaponsMode] = useState(false);
  const [weaponsScope, setWeaponsScope] = useState<WeaponsScope>("all");
  const [weaponsCategories, setWeaponsCategories] = useState<string[]>([]);
  const [weaponRepetitions, setWeaponRepetitions] = useState(3);
  const [weaponInterval, setWeaponInterval] = useState(3);
  const [examBeltLevel, setExamBeltLevel] = useState<string>(DEFAULT_BELT_LEVELS[0]);
  const [examPreviousSelection, setExamPreviousSelection] = useState<ExamPreviousSelection>("all");
  const [examPreviousMovementCount, setExamPreviousMovementCount] = useState(3);
  const [manualExamIds, setManualExamIds] = useState<number[]>([]);
  const [randomExamIds, setRandomExamIds] = useState<number[]>([]);
  const [selectedVoices, setSelectedVoices] = useState<Record<number, VoiceTake>>({});
  const [trainingVoice, setTrainingVoice] = useState<TrainingVoice>(getSavedTrainingVoice);
  const [delay, setDelay] = useState(3);
  const [trainingOrder, setTrainingOrder] = useState<TrainingOrder>("random");
  const [isAutoLoop, setIsAutoLoop] = useState(true);
  
  // Session State
  const [state, setState] = useState<TrainingState>("setup");
  const [queue, setQueue] = useState<MovementSummary[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentMovement, setCurrentMovement] = useState<MovementSummary | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [weaponRepetition, setWeaponRepetition] = useState(1);

  // Refs for timers
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const countdownRemainingRef = useRef<number | null>(null);
  const weaponCountSpokenRef = useRef(false);
  const nextMovementRef = useRef<() => void>(() => {});
  const examBeltIndex = orderedBeltLevels.indexOf(examBeltLevel);
  const previousExamBeltLevels = useMemo(
    () => examBeltIndex < 0 ? [] : orderedBeltLevels.slice(0, examBeltIndex),
    [examBeltIndex, orderedBeltLevels],
  );
  const previousExamBeltSet = useMemo(
    () => new Set(previousExamBeltLevels),
    [previousExamBeltLevels],
  );
  const examMovementIds = useMemo(() => {
    if (!isExamMode) return selectedIds;

    const targetBeltIds = (movements ?? [])
      .filter(movement => movement.beltLevel === examBeltLevel)
      .map(movement => movement.id);
    let previousIds: number[] = [];

    if (examPreviousSelection === "all") {
      previousIds = (movements ?? [])
        .filter(movement => previousExamBeltSet.has(movement.beltLevel))
        .map(movement => movement.id);
    } else if (examPreviousSelection === "random") {
      previousIds = randomExamIds;
    } else {
      previousIds = previousExamBeltLevels.flatMap(level =>
        manualExamIds
          .filter(id => movements?.some(movement => movement.id === id && movement.beltLevel === level))
          .slice(0, examPreviousMovementCount),
      );
    }

    return Array.from(new Set([...targetBeltIds, ...previousIds]));
  }, [
    examBeltLevel,
    examPreviousMovementCount,
    examPreviousSelection,
    isExamMode,
    manualExamIds,
    movements,
    previousExamBeltLevels,
    previousExamBeltSet,
    randomExamIds,
    selectedIds,
  ]);
  const isExamSelectionComplete = !isExamMode || (
    examPreviousSelection === "manual"
      ? previousExamBeltLevels.every(level => {
          const availableCount = movements?.filter(movement => movement.beltLevel === level).length ?? 0;
          const selectedCount = manualExamIds.filter(id =>
            movements?.some(movement => movement.id === id && movement.beltLevel === level),
          ).length;
          return selectedCount >= Math.min(examPreviousMovementCount, availableCount);
        })
      : examPreviousSelection === "random"
        ? previousExamBeltLevels.every(level => {
            const availableCount = movements?.filter(movement => movement.beltLevel === level).length ?? 0;
            const selectedCount = randomExamIds.filter(id =>
              movements?.some(movement => movement.id === id && movement.beltLevel === level),
            ).length;
            return selectedCount === Math.min(examPreviousMovementCount, availableCount);
          })
        : true
  );
  const shouldUseWeaponsMode = (movement: MovementSummary) => isWeaponsMode && (
    weaponsScope === "all" || weaponsCategories.includes(movement.category)
  );
  const availableCategories = useMemo(() => Array.from(new Set([
    ...MOVEMENT_CATEGORIES,
    ...(movements?.map(movement => movement.category) ?? []),
  ])), [movements]);
  const orderedCategories = useMemo(() => [
    ...categoryOrder.filter(category => availableCategories.includes(category)),
    ...availableCategories.filter(category => !categoryOrder.includes(category)),
  ], [availableCategories, categoryOrder]);
  const japaneseCounts: Record<number, { romaji: string; kana: string }> = {
    1: { romaji: "ichi", kana: "いち" },
    2: { romaji: "ni", kana: "に" },
    3: { romaji: "san", kana: "さん" },
    4: { romaji: "shi", kana: "し" },
    5: { romaji: "go", kana: "ご" },
    6: { romaji: "roku", kana: "ろく" },
    7: { romaji: "shichi", kana: "しち" },
    8: { romaji: "hachi", kana: "はち" },
    9: { romaji: "kyuu", kana: "きゅう" },
    10: { romaji: "juu", kana: "じゅう" },
    11: { romaji: "juu ichi", kana: "じゅういち" },
    12: { romaji: "juu ni", kana: "じゅうに" },
    13: { romaji: "juu san", kana: "じゅうさん" },
    14: { romaji: "juu shi", kana: "じゅうし" },
    15: { romaji: "juu go", kana: "じゅうご" },
    16: { romaji: "juu roku", kana: "じゅうろく" },
    17: { romaji: "juu shichi", kana: "じゅうしち" },
    18: { romaji: "juu hachi", kana: "じゅうはち" },
    19: { romaji: "juu kyuu", kana: "じゅうきゅう" },
    20: { romaji: "nijuu", kana: "にじゅう" },
  };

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
    if (!isExamMode) {
      setSelectedIds(previous =>
        previous.includes(id) ? previous.filter(selected => selected !== id) : [...previous, id],
      );
      return;
    }

    const movement = movements?.find(candidate => candidate.id === id);
    if (
      !movement ||
      examPreviousSelection !== "manual" ||
      !previousExamBeltSet.has(movement.beltLevel)
    ) return;

    setManualExamIds(previous => {
      if (previous.includes(id)) return previous.filter(selected => selected !== id);
      const selectedForBelt = previous.filter(selected =>
        movements?.some(candidate => candidate.id === selected && candidate.beltLevel === movement.beltLevel),
      );
      if (selectedForBelt.length >= examPreviousMovementCount) return previous;
      return [...previous, id];
    });
  };

  const toggleFilterValue = (
    selectedValues: string[],
    setSelectedValues: (values: string[]) => void,
    value: string,
  ) => {
    setSelectedValues(
      selectedValues.includes(value)
        ? selectedValues.filter(selected => selected !== value)
        : [...selectedValues, value],
    );
  };

  const moveExamBelt = (level: string, direction: -1 | 1) => {
    const index = orderedBeltLevels.indexOf(level);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= orderedBeltLevels.length) return;

    const updatedOrder = [...orderedBeltLevels];
    [updatedOrder[index], updatedOrder[targetIndex]] = [updatedOrder[targetIndex], updatedOrder[index]];
    setExamBeltOrder(updatedOrder);
  };

  const moveCategory = (category: string, direction: -1 | 1) => {
    const index = orderedCategories.indexOf(category);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= orderedCategories.length) return;

    const updatedOrder = [...orderedCategories];
    [updatedOrder[index], updatedOrder[targetIndex]] = [updatedOrder[targetIndex], updatedOrder[index]];
    setCategoryOrder(updatedOrder);
  };

  const buildTrainingQueue = (selected: MovementSummary[]) => {
    if (trainingOrder === "random") return shuffle(selected);
    if (trainingOrder === "library") {
      return [...selected].sort((a, b) =>
        (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name),
      );
    }

    return orderedCategories.flatMap(category =>
      shuffle(selected.filter(movement => movement.category === category)),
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

  useEffect(() => {
    window.localStorage.setItem(EXAM_BELT_ORDER_STORAGE_KEY, JSON.stringify(orderedBeltLevels));
  }, [orderedBeltLevels]);

  useEffect(() => {
    window.localStorage.setItem(TRAINING_CATEGORY_ORDER_STORAGE_KEY, JSON.stringify(orderedCategories));
  }, [orderedCategories]);

  useEffect(() => {
    if (!isExamMode || examPreviousSelection !== "random" || !movements) {
      setRandomExamIds([]);
      return;
    }

    const ids = previousExamBeltLevels.flatMap(level => {
      const candidates = movements.filter(movement => movement.beltLevel === level);
      return shuffle(candidates).slice(0, examPreviousMovementCount).map(movement => movement.id);
    });
    setRandomExamIds(ids);
  }, [
    examBeltLevel,
    examPreviousMovementCount,
    examPreviousSelection,
    isExamMode,
    movements,
    orderedBeltLevels,
  ]);

  useEffect(() => {
    if (!isExamMode || examPreviousSelection !== "manual" || !movements) return;

    setManualExamIds(previous => {
      const retained = previousExamBeltLevels.flatMap(level =>
        previous
          .filter(id => movements.some(movement => movement.id === id && movement.beltLevel === level))
          .slice(0, examPreviousMovementCount),
      );
      return retained.length === previous.length && retained.every((id, index) => id === previous[index])
        ? previous
        : retained;
    });
  }, [
    examPreviousMovementCount,
    examPreviousSelection,
    isExamMode,
    movements,
    orderedBeltLevels,
  ]);

  const startSession = () => {
    if (
      examMovementIds.length === 0
      || !isExamSelectionComplete
      || (isWeaponsMode && weaponsScope === "categories" && weaponsCategories.length === 0)
    ) return;
    stopVoicePreview();
    
    const selected = movements?.filter(movement => examMovementIds.includes(movement.id)) || [];
    const trainingQueue = buildTrainingQueue(selected);
    
    setQueue(trainingQueue);
    setCurrentIndex(0);
    countdownRemainingRef.current = null;
    weaponCountSpokenRef.current = false;
    setWeaponRepetition(1);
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
    weaponCountSpokenRef.current = false;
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
    weaponCountSpokenRef.current = false;
    setWeaponRepetition(1);
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(prev => prev + 1);
      setCurrentMovement(queue[currentIndex + 1]);
      setState("announcing");
    } else if (isAutoLoop) {
      const nextQueue = buildTrainingQueue(queue);
      setQueue(nextQueue);
      setCurrentIndex(0);
      setCurrentMovement(nextQueue[0]);
      setState("announcing");
    } else {
      stopSession();
    }
  };
  nextMovementRef.current = nextMovement;

  const previousMovement = () => {
    if (currentIndex > 0) {
      countdownRemainingRef.current = null;
      weaponCountSpokenRef.current = false;
      setWeaponRepetition(1);
      setCurrentIndex(prev => prev - 1);
      setCurrentMovement(queue[currentIndex - 1]);
      setState("announcing");
    }
  };

  // State Machine Effect
  useEffect(() => {
    if (state !== "delay" && state !== "weapon-count") {
      countdownRemainingRef.current = null;
    }
    if (!isPlaying || !currentMovement) return;

    let countdownStartedAt: number | null = null;
    let countdownStartingRemaining = 0;
    let countdownCompleted = false;
    let stepIsActive = true;

    const runStep = async () => {
      if (state === "announcing") {
        window.speechSynthesis.cancel();
        const finishAnnouncement = () => {
          if (shouldUseWeaponsMode(currentMovement)) {
            weaponCountSpokenRef.current = false;
            setWeaponRepetition(1);
            setState("weapon-count");
          } else {
            setState("delay");
          }
        };
        const speakMovementName = () => {
          const utterance = createNameUtterance(currentMovement.name);
          utterance.onend = finishAnnouncement;
          window.speechSynthesis.speak(utterance);
        };
        const recordedTake = selectedVoices[currentMovement.id];
        const audioPath = currentMovement.voiceAudioUrl
          ?? (recordedTake && movementAudio[currentMovement.name]?.[recordedTake])
          ?? getMovementVoicePath(currentMovement.name, trainingVoice);

        if (audioPath) {
          const audio = new Audio(audioPath);
          audioRef.current = audio;
          audio.onended = finishAnnouncement;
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
      } else if (state === "delay" || state === "weapon-count") {
        const isWeaponCount = state === "weapon-count";
        const interval = isWeaponCount ? weaponInterval : delay;
        const startDelay = () => {
          if (!stepIsActive) return;
          countdownStartingRemaining = countdownRemainingRef.current ?? interval;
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
              if (isWeaponCount && weaponRepetition < weaponRepetitions) {
                weaponCountSpokenRef.current = false;
                setWeaponRepetition(previous => previous + 1);
              } else if (currentMovement.videoUrl) {
                setState("playing");
              } else {
                nextMovementRef.current();
              }
            }
          }, 100);
        };

        if (isWeaponCount && !weaponCountSpokenRef.current) {
          setTimeLeft(0);
          const count = japaneseCounts[weaponRepetition];
          const voice = window.speechSynthesis.getVoices().find(({ lang }) => /^ja\b/i.test(lang));
          const utterance = new SpeechSynthesisUtterance(count.kana);
          utterance.lang = voice?.lang ?? "ja-JP";
          if (voice) utterance.voice = voice;
          utterance.rate = 0.9;
          utterance.onend = () => {
            if (!stepIsActive) return;
            weaponCountSpokenRef.current = true;
            startDelay();
          };
          window.speechSynthesis.speak(utterance);
        } else {
          startDelay();
        }
      }
    };

    runStep();

    return () => {
      stepIsActive = false;
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
      if (
        (state === "delay" || state === "weapon-count")
        && countdownStartedAt !== null
        && !countdownCompleted
      ) {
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
      if (state === "weapon-count") window.speechSynthesis.cancel();
    };
  }, [
    state,
    currentMovement,
    isPlaying,
    delay,
    selectedVoices,
    trainingVoice,
    isWeaponsMode,
    weaponsScope,
    weaponsCategories,
    weaponInterval,
    weaponRepetition,
    weaponRepetitions,
  ]);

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
            disabled={
              examMovementIds.length === 0
              || !isExamSelectionComplete
              || (isWeaponsMode && weaponsScope === "categories" && weaponsCategories.length === 0)
            }
            onClick={startSession}
          >
            <PlayCircle className="w-5 h-5 mr-2" />
            {t("training.start", { count: examMovementIds.length })}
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

              <div className="space-y-2">
                <Label htmlFor="training-order">{t("training.order")}</Label>
                <Select
                  value={trainingOrder}
                  onValueChange={value => {
                    if (value === "random" || value === "categories" || value === "library") {
                      setTrainingOrder(value);
                    }
                  }}
                >
                  <SelectTrigger id="training-order">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="random">{t("training.orderRandom")}</SelectItem>
                    <SelectItem value="categories">{t("training.orderCategories")}</SelectItem>
                    <SelectItem value="library">{t("training.orderLibrary")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {trainingOrder === "categories" && (
                <div className="space-y-2 rounded-lg border bg-secondary/20 p-3">
                  <Label>{t("training.categoryOrder")}</Label>
                  <p className="text-xs text-muted-foreground">{t("training.categoryOrderHelp")}</p>
                  <div className="space-y-1">
                    {orderedCategories.map((category, index) => (
                      <div key={category} className="flex items-center justify-between gap-2 rounded-md bg-background px-2 py-1">
                        <span className="min-w-0 truncate text-sm">
                          {index + 1}. {translateMovementCategory(category, locale)}
                        </span>
                        <div className="flex shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={index === 0}
                            aria-label={t("training.moveCategoryUp", {
                              category: translateMovementCategory(category, locale),
                            })}
                            onClick={() => moveCategory(category, -1)}
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={index === orderedCategories.length - 1}
                            aria-label={t("training.moveCategoryDown", {
                              category: translateMovementCategory(category, locale),
                            })}
                            onClick={() => moveCategory(category, 1)}
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <Label htmlFor="loop">{t("training.loop")}</Label>
                <Switch id="loop" checked={isAutoLoop} onCheckedChange={setIsAutoLoop} />
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="exam-mode">{t("training.examMode")}</Label>
                  <Switch
                    id="exam-mode"
                    checked={isExamMode}
                    onCheckedChange={setIsExamMode}
                  />
                </div>
                {isExamMode && (
                  <div className="space-y-4 rounded-lg border bg-secondary/20 p-3">
                    <div className="space-y-2">
                      <Label htmlFor="exam-belt">{t("training.examBelt")}</Label>
                      <Select value={examBeltLevel} onValueChange={setExamBeltLevel}>
                        <SelectTrigger id="exam-belt">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {orderedBeltLevels.map(level => (
                            <SelectItem key={level} value={level}>
                              {translateBeltLevel(level, locale)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>{t("training.examBeltOrder")}</Label>
                      <p className="text-xs text-muted-foreground">{t("training.examBeltOrderHelp")}</p>
                      <div className="space-y-1">
                        {orderedBeltLevels.map((level, index) => (
                          <div key={level} className="flex items-center justify-between gap-2 rounded-md bg-background px-2 py-1">
                            <span className="min-w-0 truncate text-sm">
                              {index + 1}. {translateBeltLevel(level, locale)}
                            </span>
                            <div className="flex shrink-0">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                disabled={index === 0}
                                aria-label={t("training.moveBeltUp", { level: translateBeltLevel(level, locale) })}
                                onClick={() => moveExamBelt(level, -1)}
                              >
                                <ArrowUp className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                disabled={index === orderedBeltLevels.length - 1}
                                aria-label={t("training.moveBeltDown", { level: translateBeltLevel(level, locale) })}
                                onClick={() => moveExamBelt(level, 1)}
                              >
                                <ArrowDown className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {previousExamBeltLevels.length > 0 ? (
                      <div className="space-y-3 border-t pt-3">
                        <div className="space-y-2">
                          <Label htmlFor="exam-previous-selection">{t("training.examPreviousSelection")}</Label>
                          <Select
                            value={examPreviousSelection}
                            onValueChange={value => {
                              if (value === "all" || value === "random" || value === "manual") {
                                setExamPreviousSelection(value);
                              }
                            }}
                          >
                            <SelectTrigger id="exam-previous-selection">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">{t("training.examPreviousAll")}</SelectItem>
                              <SelectItem value="random">{t("training.examPreviousRandom")}</SelectItem>
                              <SelectItem value="manual">{t("training.examPreviousManual")}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {examPreviousSelection !== "all" && (
                          <div className="space-y-2">
                            <Label htmlFor="exam-previous-count">{t("training.examPreviousCount")}</Label>
                            <Input
                              id="exam-previous-count"
                              type="number"
                              min={1}
                              max={1000}
                              value={examPreviousMovementCount}
                              onChange={event => {
                                const value = Number(event.target.value);
                                setExamPreviousMovementCount(Number.isFinite(value) && value > 0 ? Math.floor(value) : 1);
                              }}
                            />
                            <p className="text-xs text-muted-foreground">{t("training.examPreviousCountHelp")}</p>
                          </div>
                        )}
                        {examPreviousSelection === "manual" && previousExamBeltLevels.map(level => {
                          const availableCount = movements?.filter(movement => movement.beltLevel === level).length ?? 0;
                          const selectedCount = Math.min(
                            manualExamIds.filter(id =>
                              movements?.some(movement => movement.id === id && movement.beltLevel === level),
                            ).length,
                            examPreviousMovementCount,
                          );
                          return (
                            <p key={level} className="text-xs text-muted-foreground">
                              {t("training.examPreviousSelected", {
                                level: translateBeltLevel(level, locale),
                                count: selectedCount,
                                total: Math.min(examPreviousMovementCount, availableCount),
                              })}
                            </p>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="border-t pt-3 text-xs text-muted-foreground">
                        {t("training.examNoPreviousBelts")}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="weapons-mode">{t("training.weaponsMode")}</Label>
                  <Switch
                    id="weapons-mode"
                    checked={isWeaponsMode}
                    onCheckedChange={setIsWeaponsMode}
                  />
                </div>
                {isWeaponsMode && (
                  <div className="space-y-4 rounded-lg border bg-secondary/20 p-3">
                    <p className="text-xs text-muted-foreground">{t("training.weaponsModeHelp")}</p>
                    <div className="space-y-2">
                      <Label htmlFor="weapons-scope">{t("training.weaponsScope")}</Label>
                      <Select
                        value={weaponsScope}
                        onValueChange={value => {
                          if (value === "all" || value === "categories") setWeaponsScope(value);
                        }}
                      >
                        <SelectTrigger id="weapons-scope">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t("training.weaponsAll")}</SelectItem>
                          <SelectItem value="categories">{t("training.weaponsCategories")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {weaponsScope === "categories" && (
                      <div className="space-y-2">
                        <Label>{t("training.weaponsSelectCategories")}</Label>
                        <div className="flex flex-wrap gap-2">
                          {MOVEMENT_CATEGORIES.map(category => (
                            <Button
                              key={category}
                              type="button"
                              size="sm"
                              variant={weaponsCategories.includes(category) ? "default" : "outline"}
                              aria-pressed={weaponsCategories.includes(category)}
                              onClick={() => toggleFilterValue(weaponsCategories, setWeaponsCategories, category)}
                            >
                              {translateMovementCategory(category, locale)}
                            </Button>
                          ))}
                        </div>
                        {weaponsCategories.length === 0 && (
                          <p className="text-xs text-destructive">{t("training.weaponsChooseCategory")}</p>
                        )}
                      </div>
                    )}
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <Label htmlFor="weapon-repetitions">{t("training.weaponRepetitions")}</Label>
                        <span className="font-mono font-bold text-primary">{weaponRepetitions}</span>
                      </div>
                      <Input
                        id="weapon-repetitions"
                        type="number"
                        min={1}
                        max={20}
                        value={weaponRepetitions}
                        onChange={event => {
                          const value = Number(event.target.value);
                          setWeaponRepetitions(Number.isFinite(value) ? Math.min(20, Math.max(1, Math.floor(value))) : 1);
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <Label>{t("training.weaponInterval")}</Label>
                        <span className="font-mono font-bold text-primary">{weaponInterval}s</span>
                      </div>
                      <Slider
                        value={[weaponInterval]}
                        onValueChange={([value]) => setWeaponInterval(value)}
                        min={1}
                        max={10}
                        step={1}
                      />
                    </div>
                  </div>
                )}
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
                {!isExamMode && (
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
                )}
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <Label className="w-20 shrink-0 pt-1 text-xs text-muted-foreground">{t("library.belt")}</Label>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={filterBeltLevels.length === 0 ? "default" : "outline"}
                        size="sm"
                        aria-pressed={filterBeltLevels.length === 0}
                        onClick={() => setFilterBeltLevels([])}
                      >
                        {t("common.all")}
                      </Button>
                      {beltLevels.map(level => (
                        <Button
                          key={level}
                          variant={filterBeltLevels.includes(level) ? "default" : "outline"}
                          size="sm"
                          aria-pressed={filterBeltLevels.includes(level)}
                          className="whitespace-nowrap"
                          onClick={() => toggleFilterValue(filterBeltLevels, setFilterBeltLevels, level)}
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
                        variant={filterCategories.length === 0 ? "default" : "outline"}
                        size="sm"
                        aria-pressed={filterCategories.length === 0}
                        onClick={() => setFilterCategories([])}
                      >
                        {t("common.all")}
                      </Button>
                      {MOVEMENT_CATEGORIES.map(category => (
                        <Button
                          key={category}
                          variant={filterCategories.includes(category) ? "default" : "outline"}
                          size="sm"
                          aria-pressed={filterCategories.includes(category)}
                          onClick={() => toggleFilterValue(filterCategories, setFilterCategories, category)}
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
                isSelected={examMovementIds.includes(movement.id)}
                isDisabled={isExamMode && (
                  movement.beltLevel === examBeltLevel
                  || examPreviousSelection !== "manual"
                  || !previousExamBeltSet.has(movement.beltLevel)
                  || (
                    !manualExamIds.includes(movement.id)
                    && manualExamIds.filter(id =>
                      movements?.some(candidate => candidate.id === id && candidate.beltLevel === movement.beltLevel),
                    ).length >= examPreviousMovementCount
                  )
                )}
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
        <div className="truncate text-right text-xs font-bold uppercase tracking-wider text-primary sm:text-sm sm:tracking-widest">
          {isExamMode && isWeaponsMode
            ? t("training.examWeaponsMode")
            : isWeaponsMode
              ? t("training.weaponsMode")
              : t("training.mode")}
        </div>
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

          {state === "weapon-count" && (
            <motion.div
              key="weapon-count"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="relative z-10 space-y-4 px-2 text-center sm:space-y-6"
            >
              <h2 className="break-words text-xl font-display font-bold text-primary sm:text-3xl">
                {currentMovement?.name}
              </h2>
              <div className="text-6xl font-mono font-bold text-primary sm:text-8xl">
                {japaneseCounts[weaponRepetition].romaji}
              </div>
              <p className="font-mono text-muted-foreground">
                {timeLeft > 0 ? `${timeLeft}s` : t("training.getReady")}
              </p>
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
