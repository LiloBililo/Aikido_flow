import { useEffect, useRef, useState } from "react";
import {
  useMovements,
  useCreateMovement,
  useDeleteMovement,
  useUpdateMovement,
  useUpdateMovementOrder,
} from "@/hooks/use-movements";
import { useAuth } from "@/hooks/use-auth";
import { MovementCard } from "@/components/MovementCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Filter, Loader2, Mic, Square, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "framer-motion";
import { type CreateMovementInput } from "@shared/routes";
import { type MovementSummary } from "@shared/schema";
import { DEFAULT_BELT_LEVELS, NEW_BELT_LEVEL_VALUE } from "@shared/belt-levels";
import { MOVEMENT_CATEGORIES } from "@shared/movement-categories";
import {
  translateBeltLevel,
  translateMovementCategory,
  useTranslation,
} from "@/lib/i18n";

const MAX_VOICE_RECORDING_BYTES = 3 * 1024 * 1024;
const VOICE_RECORDING_DURATION_MS = 30_000;
const VOICE_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
] as const;

async function encodeAudioBlob(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    const end = Math.min(offset + 0x8000, bytes.length);
    let chunk = "";
    for (let index = offset; index < end; index += 1) {
      chunk += String.fromCharCode(bytes[index]);
    }
    chunks.push(chunk);
  }

  return btoa(chunks.join(""));
}

export default function Library() {
  const { data: movements, isLoading } = useMovements();
  const createMutation = useCreateMovement();
  const deleteMutation = useDeleteMovement();
  const updateMutation = useUpdateMovement();
  const updateOrderMutation = useUpdateMovementOrder();
  const { user } = useAuth();
  const { toast } = useToast();
  const { locale, t } = useTranslation();

  const [search, setSearch] = useState("");
  const [filterBeltLevels, setFilterBeltLevels] = useState<string[]>([]);
  const [filterCategories, setFilterCategories] = useState<string[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMovement, setEditingMovement] = useState<MovementSummary | null>(null);
  const [isOrderOnlyMovement, setIsOrderOnlyMovement] = useState(false);
  const [isCreatingBeltLevel, setIsCreatingBeltLevel] = useState(false);
  const [newBeltLevel, setNewBeltLevel] = useState("");
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const [isStartingVoiceRecording, setIsStartingVoiceRecording] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordedVoice, setRecordedVoice] = useState<Blob | null>(null);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimeoutRef = useRef<number | null>(null);
  const recordingRequestRef = useRef(0);

  // Form state
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    category: string;
    videoUrl: string;
    beltLevel: string;
    order: number;
  }>({
    name: "",
    description: "",
    category: "fundacional",
    videoUrl: "",
    beltLevel: DEFAULT_BELT_LEVELS[0],
    order: 1,
  });

  const nextMovementOrder = Math.max(
    0,
    ...(movements?.map(movement => movement.order ?? 0) ?? []),
  ) + 1;
  const beltLevels = Array.from(new Set([
    ...DEFAULT_BELT_LEVELS,
    ...(movements?.map(movement => movement.beltLevel) ?? []),
  ]));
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

  useEffect(() => {
    if (!recordedVoice) {
      setVoicePreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(recordedVoice);
    setVoicePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordedVoice]);

  useEffect(() => () => {
    recordingRequestRef.current += 1;
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
    }
    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  const discardVoiceRecording = () => {
    recordingRequestRef.current += 1;
    setIsStartingVoiceRecording(false);
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    mediaRecorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    mediaStreamRef.current = null;
    recordingChunksRef.current = [];
    setIsRecordingVoice(false);
    setRecordedVoice(null);
  };

  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast({
        title: t("library.recordUnsupported"),
        description: t("library.recordUnsupportedDescription"),
        variant: "destructive",
      });
      return;
    }

    discardVoiceRecording();
    const requestId = ++recordingRequestRef.current;
    setIsStartingVoiceRecording(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requestId !== recordingRequestRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const preferredMimeType = [
        "audio/webm;codecs=opus",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(
        stream,
        preferredMimeType ? { mimeType: preferredMimeType } : undefined,
      );
      recordingChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = event => {
        if (event.data.size > 0) recordingChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        if (recordingTimeoutRef.current !== null) {
          window.clearTimeout(recordingTimeoutRef.current);
          recordingTimeoutRef.current = null;
        }
        const voice = new Blob(recordingChunksRef.current, {
          type: recorder.mimeType || preferredMimeType || "audio/webm",
        });
        recordingChunksRef.current = [];
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecordingVoice(false);

        if (voice.size > MAX_VOICE_RECORDING_BYTES) {
          setRecordedVoice(null);
          toast({
            title: t("library.recordingTooLarge"),
            description: t("library.recordingTooLargeDescription"),
            variant: "destructive",
          });
        } else if (voice.size > 0) {
          setRecordedVoice(voice);
        }
      };
      recorder.start();
      setIsRecordingVoice(true);
      recordingTimeoutRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, VOICE_RECORDING_DURATION_MS);
    } catch {
      mediaStreamRef.current?.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
      toast({
        title: t("library.recordStartFailed"),
        description: t("library.recordStartFailedDescription"),
        variant: "destructive",
      });
    } finally {
      if (requestId === recordingRequestRef.current) {
        setIsStartingVoiceRecording(false);
      }
    }
  };

  const stopVoiceRecording = () => {
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const filteredMovements = movements?.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase());
    const matchesBeltLevel = filterBeltLevels.length === 0 || filterBeltLevels.includes(m.beltLevel);
    const matchesCategory = filterCategories.length === 0 || filterCategories.includes(m.category);
    return matchesSearch && matchesBeltLevel && matchesCategory;
  });

  const handleSaveMovement = async () => {
    try {
      const selectedBeltLevel = isCreatingBeltLevel ? newBeltLevel.trim() : formData.beltLevel;
      if (!selectedBeltLevel) {
        toast({
          title: t("library.requiredBelt"),
          description: t("library.requiredBeltDescription"),
          variant: "destructive",
        });
        return;
      }

      const input: CreateMovementInput = {
        ...formData,
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        videoUrl: formData.videoUrl.trim() || null,
        beltLevel: selectedBeltLevel,
        order: Math.max(0, Math.floor(formData.order)),
      };
      if (recordedVoice) {
        const mimeType = VOICE_AUDIO_MIME_TYPES.find(type => recordedVoice.type.startsWith(type));
        if (!mimeType) throw new Error(t("library.unsupportedRecordingFormat"));
        input.voiceAudioBase64 = await encodeAudioBlob(recordedVoice);
        input.voiceAudioMimeType = mimeType;
      }

      if (editingMovement) {
        if (isOrderOnlyMovement) {
          await updateOrderMutation.mutateAsync({
            id: editingMovement.id,
            order: input.order ?? 0,
          });
        } else {
          await updateMutation.mutateAsync({ id: editingMovement.id, ...input });
          await updateOrderMutation.mutateAsync({
            id: editingMovement.id,
            order: input.order ?? 0,
          });
        }
      } else {
        await createMutation.mutateAsync(input);
      }
      setIsCreateOpen(false);
      setEditingMovement(null);
      setIsOrderOnlyMovement(false);
      discardVoiceRecording();
      setFormData({
        name: "",
        description: "",
        category: "fundacional",
        videoUrl: "",
        beltLevel: DEFAULT_BELT_LEVELS[0],
        order: nextMovementOrder,
      });
      setIsCreatingBeltLevel(false);
      setNewBeltLevel("");
      toast({
        title: editingMovement ? t("library.updateSuccess") : t("library.createSuccess"),
        description: editingMovement
          ? t("library.updateSuccessDescription")
          : t("library.createSuccessDescription"),
      });
    } catch (error) {
      toast({
        title: t("common.error"),
        description: error instanceof Error ? error.message : t("library.saveFailed"),
        variant: "destructive",
      });
    }
  };

  const handleEdit = (movement: MovementSummary) => {
    discardVoiceRecording();
    setEditingMovement(movement);
    setIsOrderOnlyMovement(false);
    setFormData({
      name: movement.name,
      description: movement.description ?? "",
      category: movement.category,
      videoUrl: movement.videoUrl ?? "",
      beltLevel: movement.beltLevel,
      order: movement.order ?? 0,
    });
    setIsCreatingBeltLevel(false);
    setNewBeltLevel("");
    setIsCreateOpen(true);
  };

  const handleEditOrder = (movement: MovementSummary) => {
    setEditingMovement(movement);
    setIsOrderOnlyMovement(true);
    setFormData(previous => ({ ...previous, order: movement.order ?? 0 }));
    setIsCreateOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm(t("library.deleteConfirm"))) {
      try {
        await deleteMutation.mutateAsync(id);
        toast({
          title: t("library.deleteSuccess"),
          description: t("library.deleteSuccessDescription"),
        });
      } catch (error) {
        toast({
          title: t("common.error"),
          description: error instanceof Error ? error.message : t("library.deleteFailed"),
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-primary">{t("library.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("library.subtitle")}</p>
        </div>
        
        {user && (
          <Dialog open={isCreateOpen} onOpenChange={open => {
            setIsCreateOpen(open);
            if (!open) {
              discardVoiceRecording();
              setEditingMovement(null);
              setIsOrderOnlyMovement(false);
              setFormData({
                name: "",
                description: "",
                category: "fundacional",
                videoUrl: "",
                beltLevel: DEFAULT_BELT_LEVELS[0],
                order: nextMovementOrder,
              });
              setIsCreatingBeltLevel(false);
              setNewBeltLevel("");
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4 mr-2" />
                {t("library.add")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {isOrderOnlyMovement
                    ? t("library.setOrder")
                    : editingMovement ? t("library.edit") : t("library.addTitle")}
                </DialogTitle>
              </DialogHeader>
              <div className="max-h-[calc(100dvh-8rem)] space-y-4 overflow-y-auto py-2 sm:py-4">
                {isOrderOnlyMovement ? (
                  <p className="font-medium text-primary">{editingMovement?.name}</p>
                ) : (
                  <>
                <div className="space-y-2">
                  <Label>{t("library.name")}</Label>
                  <Input 
                    value={formData.name} 
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    placeholder={t("library.namePlaceholder")}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("library.category")}</Label>
                  <Select 
                    value={formData.category} 
                    onValueChange={val => setFormData({...formData, category: val})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MOVEMENT_CATEGORIES.map(c => (
                        <SelectItem key={c} value={c} className="capitalize">
                          {translateMovementCategory(c, locale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("library.belt")}</Label>
                  <Select
                    value={isCreatingBeltLevel ? NEW_BELT_LEVEL_VALUE : formData.beltLevel}
                    onValueChange={value => {
                      if (value === NEW_BELT_LEVEL_VALUE) {
                        setIsCreatingBeltLevel(true);
                        setNewBeltLevel("");
                      } else {
                        setIsCreatingBeltLevel(false);
                        setNewBeltLevel("");
                        setFormData({ ...formData, beltLevel: value });
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("library.selectBelt")} />
                    </SelectTrigger>
                    <SelectContent>
                      {beltLevels.map(level => (
                        <SelectItem key={level} value={level}>
                          {translateBeltLevel(level, locale)}
                        </SelectItem>
                      ))}
                      <SelectItem value={NEW_BELT_LEVEL_VALUE}>{t("library.createBelt")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {isCreatingBeltLevel && (
                    <Input
                      value={newBeltLevel}
                      onChange={event => setNewBeltLevel(event.target.value)}
                      placeholder={t("library.newBeltPlaceholder")}
                      aria-label={t("library.newBeltLabel")}
                      maxLength={80}
                    />
                  )}
                </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label htmlFor="movement-order">{t("library.order")}</Label>
                  <Input
                    id="movement-order"
                    type="number"
                    min={0}
                    step={1}
                    value={formData.order}
                    onChange={event => {
                      const value = Number(event.target.value);
                      setFormData(previous => ({
                        ...previous,
                        order: Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0,
                      }));
                    }}
                  />
                  <p className="text-xs text-muted-foreground">{t("library.orderHelp")}</p>
                </div>
                {!isOrderOnlyMovement && (
                  <>
                <div className="space-y-2">
                  <Label>{t("library.videoUrl")}</Label>
                  <Input 
                    value={formData.videoUrl} 
                    onChange={e => setFormData({...formData, videoUrl: e.target.value})}
                    placeholder={t("library.videoPlaceholder")}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("library.voice")}</Label>
                  <p className="text-sm text-muted-foreground">{t("library.voiceHelp")}</p>
                  {editingMovement?.voiceAudioUrl && !recordedVoice && (
                    <audio
                      aria-label={t("library.currentRecording")}
                      controls
                      src={editingMovement.voiceAudioUrl}
                      className="w-full"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {isRecordingVoice ? (
                      <Button type="button" variant="destructive" onClick={stopVoiceRecording}>
                        <Square className="h-4 w-4" />
                        {t("library.stopRecording")}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={startVoiceRecording}
                        disabled={
                          isStartingVoiceRecording ||
                          createMutation.isPending ||
                          updateMutation.isPending
                        }
                      >
                        <Mic className="h-4 w-4" />
                        {isStartingVoiceRecording
                          ? t("library.waitingForMicrophone")
                          : recordedVoice ? t("library.recordAgain") : t("library.recordVoice")}
                      </Button>
                    )}
                    {recordedVoice && !isRecordingVoice && (
                      <Button type="button" variant="ghost" onClick={discardVoiceRecording}>
                        <Trash2 className="h-4 w-4" />
                        {t("library.discardRecording")}
                      </Button>
                    )}
                  </div>
                  {voicePreviewUrl && !isRecordingVoice && (
                    <audio
                      aria-label={t("library.previewRecording")}
                      controls
                      src={voicePreviewUrl}
                      className="w-full"
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>{t("library.description")}</Label>
                  <Textarea 
                    value={formData.description} 
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    placeholder={t("library.descriptionPlaceholder")}
                  />
                </div>
                  </>
                )}
                <Button 
                  className="w-full" 
                  onClick={handleSaveMovement}
                  disabled={
                    createMutation.isPending ||
                    updateMutation.isPending ||
                    updateOrderMutation.isPending ||
                    isStartingVoiceRecording ||
                    isRecordingVoice ||
                    (!isOrderOnlyMovement && !formData.name.trim()) ||
                    (isCreatingBeltLevel && !newBeltLevel.trim())
                  }
                >
                  {createMutation.isPending || updateMutation.isPending || updateOrderMutation.isPending
                    ? t("library.saving")
                    : isOrderOnlyMovement ? t("common.save")
                      : editingMovement ? t("library.saveChanges") : t("common.save")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl shadow-sm border border-border/50">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            className="pl-9 bg-secondary/30 border-none focus-visible:ring-1"
            placeholder={t("library.search")}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground hidden sm:block" />
            <span className="text-xs font-medium text-muted-foreground">{t("library.belt")}</span>
            <Button
              variant={filterBeltLevels.length === 0 ? "default" : "ghost"}
              size="sm"
              aria-pressed={filterBeltLevels.length === 0}
              onClick={() => setFilterBeltLevels([])}
              className="rounded-full whitespace-nowrap"
            >
              {t("common.all")}
            </Button>
            {beltLevels.map(level => (
              <Button
                key={level}
                variant={filterBeltLevels.includes(level) ? "default" : "ghost"}
                size="sm"
                aria-pressed={filterBeltLevels.includes(level)}
                onClick={() => toggleFilterValue(filterBeltLevels, setFilterBeltLevels, level)}
                className="rounded-full whitespace-nowrap"
              >
                {translateBeltLevel(level, locale)}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-4" aria-hidden="true" />
            <span className="text-xs font-medium text-muted-foreground">{t("library.category")}</span>
            <Button
              variant={filterCategories.length === 0 ? "default" : "ghost"}
              size="sm"
              aria-pressed={filterCategories.length === 0}
              onClick={() => setFilterCategories([])}
              className="rounded-full"
            >
              {t("common.all")}
            </Button>
            {MOVEMENT_CATEGORIES.map(category => (
              <Button
                key={category}
                variant={filterCategories.includes(category) ? "default" : "ghost"}
                size="sm"
                aria-pressed={filterCategories.includes(category)}
                onClick={() => toggleFilterValue(filterCategories, setFilterCategories, category)}
                className="rounded-full whitespace-nowrap"
              >
                {translateMovementCategory(category, locale)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {movements && (
        <p aria-live="polite" className="text-sm font-medium text-muted-foreground">
          {t("library.movementCount", { count: filteredMovements?.length ?? 0 })}
        </p>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          <AnimatePresence>
            {filteredMovements?.map((movement, idx) => (
              <motion.div
                key={movement.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: idx * 0.05 }}
              >
                <MovementCard 
                  movement={movement}
                  onPlay={(m) => setActiveVideo(m.videoUrl || null)}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onEditOrder={user ? handleEditOrder : undefined}
                />
              </motion.div>
            ))}
          </AnimatePresence>
          
          {filteredMovements?.length === 0 && (
            <div className="col-span-full text-center py-20 text-muted-foreground">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 opacity-50" />
              </div>
              <p className="text-lg font-medium">{t("library.noResults.title")}</p>
              <p className="text-sm">{t("library.noResults.description")}</p>
            </div>
          )}
        </div>
      )}

      {/* Video Modal */}
      <Dialog open={!!activeVideo} onOpenChange={(open) => !open && setActiveVideo(null)}>
        <DialogContent className="sm:max-w-4xl p-0 overflow-hidden bg-black border-none">
          <DialogTitle className="sr-only">{t("library.videoPlayer")}</DialogTitle>
          <div className="aspect-video w-full">
            {activeVideo && (
              <ReactPlayer
                src={activeVideo}
                width="100%" 
                height="100%" 
                controls 
                playing
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
