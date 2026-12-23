import { useEffect, useRef, useState } from "react";
import { useMovements, useCreateMovement, useDeleteMovement, useUpdateMovement } from "@/hooks/use-movements";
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
  const { user } = useAuth();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [filterBeltLevel, setFilterBeltLevel] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMovement, setEditingMovement] = useState<MovementSummary | null>(null);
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
  }>({
    name: "",
    description: "",
    category: "fundacional",
    videoUrl: "",
    beltLevel: DEFAULT_BELT_LEVELS[0],
  });

  const categories = [
    "fundacional",
    "imobilização",
    "projeção",
    "rolamento",
    "atemi",
    "esquivas",
    "armas",
  ];
  const beltLevels = Array.from(new Set([
    ...DEFAULT_BELT_LEVELS,
    ...(movements?.map(movement => movement.beltLevel) ?? []),
  ]));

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
        title: "Gravação indisponível",
        description: "Este navegador não oferece suporte à gravação de áudio.",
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
            title: "Gravação muito grande",
            description: "A gravação deve ter no máximo 3 MB. Tente novamente.",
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
    } catch (error) {
      mediaStreamRef.current?.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
      const message = error instanceof Error
        ? error.message
        : "Permita o acesso ao microfone e tente novamente.";
      toast({ title: "Não foi possível iniciar a gravação", description: message, variant: "destructive" });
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
    const matchesBeltLevel = filterBeltLevel === "all" || m.beltLevel === filterBeltLevel;
    return matchesSearch && matchesBeltLevel;
  });

  const handleSaveMovement = async () => {
    try {
      const selectedBeltLevel = isCreatingBeltLevel ? newBeltLevel.trim() : formData.beltLevel;
      if (!selectedBeltLevel) {
        toast({
          title: "Graduação obrigatória",
          description: "Selecione uma faixa ou informe o nome do novo nível.",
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
      };
      if (recordedVoice) {
        const mimeType = VOICE_AUDIO_MIME_TYPES.find(type => recordedVoice.type.startsWith(type));
        if (!mimeType) throw new Error("Formato da gravação não compatível.");
        input.voiceAudioBase64 = await encodeAudioBlob(recordedVoice);
        input.voiceAudioMimeType = mimeType;
      }

      if (editingMovement) {
        await updateMutation.mutateAsync({ id: editingMovement.id, ...input });
      } else {
        await createMutation.mutateAsync(input);
      }
      setIsCreateOpen(false);
      setEditingMovement(null);
      discardVoiceRecording();
      setFormData({
        name: "",
        description: "",
        category: "fundacional",
        videoUrl: "",
        beltLevel: DEFAULT_BELT_LEVELS[0],
      });
      setIsCreatingBeltLevel(false);
      setNewBeltLevel("");
      toast({
        title: editingMovement ? "Movimento atualizado" : "Movimento criado",
        description: editingMovement
          ? "As alterações foram salvas."
          : "Seu movimento foi adicionado à biblioteca.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao salvar movimento.";
      toast({ title: "Erro", description: message, variant: "destructive" });
    }
  };

  const handleEdit = (movement: MovementSummary) => {
    discardVoiceRecording();
    setEditingMovement(movement);
    setFormData({
      name: movement.name,
      description: movement.description ?? "",
      category: movement.category,
      videoUrl: movement.videoUrl ?? "",
      beltLevel: movement.beltLevel,
    });
    setIsCreatingBeltLevel(false);
    setNewBeltLevel("");
    setIsCreateOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm("Tem certeza que deseja excluir este movimento?")) {
      try {
        await deleteMutation.mutateAsync(id);
        toast({ title: "Excluído", description: "Movimento removido." });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha ao excluir.";
        toast({ title: "Erro", description: message, variant: "destructive" });
      }
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-primary">Biblioteca de Movimentos</h1>
          <p className="text-muted-foreground mt-1">Explore e domine as técnicas do Aikido.</p>
        </div>
        
        {user && (
          <Dialog open={isCreateOpen} onOpenChange={open => {
            setIsCreateOpen(open);
            if (!open) {
              discardVoiceRecording();
              setEditingMovement(null);
              setFormData({
                name: "",
                description: "",
                category: "fundacional",
                videoUrl: "",
                beltLevel: DEFAULT_BELT_LEVELS[0],
              });
              setIsCreatingBeltLevel(false);
              setNewBeltLevel("");
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4 mr-2" />
                Adicionar Movimento
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingMovement ? "Editar Movimento" : "Adicionar Novo Movimento"}
                </DialogTitle>
              </DialogHeader>
              <div className="max-h-[calc(100dvh-8rem)] space-y-4 overflow-y-auto py-2 sm:py-4">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input 
                    value={formData.name} 
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    placeholder="ex: Ikkyo Omote"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select 
                    value={formData.category} 
                    onValueChange={val => setFormData({...formData, category: val})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(c => (
                        <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Faixa / nível</Label>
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
                      <SelectValue placeholder="Selecione a faixa" />
                    </SelectTrigger>
                    <SelectContent>
                      {beltLevels.map(level => (
                        <SelectItem key={level} value={level}>{level}</SelectItem>
                      ))}
                      <SelectItem value={NEW_BELT_LEVEL_VALUE}>Criar novo nível...</SelectItem>
                    </SelectContent>
                  </Select>
                  {isCreatingBeltLevel && (
                    <Input
                      value={newBeltLevel}
                      onChange={event => setNewBeltLevel(event.target.value)}
                      placeholder="Ex.: Faixa azul (2º kyu)"
                      aria-label="Nome do novo nível"
                      maxLength={80}
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>URL do Vídeo</Label>
                  <Input 
                    value={formData.videoUrl} 
                    onChange={e => setFormData({...formData, videoUrl: e.target.value})}
                    placeholder="YouTube, Vimeo ou URL do arquivo"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Gravação do nome do movimento (opcional)</Label>
                  <p className="text-sm text-muted-foreground">
                    Grave até 30 segundos. A gravação será usada como anúncio no treino.
                  </p>
                  {editingMovement?.voiceAudioUrl && !recordedVoice && (
                    <audio
                      aria-label="Gravação atual da voz"
                      controls
                      src={editingMovement.voiceAudioUrl}
                      className="w-full"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {isRecordingVoice ? (
                      <Button type="button" variant="destructive" onClick={stopVoiceRecording}>
                        <Square className="h-4 w-4" />
                        Parar gravação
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
                          ? "Aguardando microfone..."
                          : recordedVoice ? "Gravar novamente" : "Gravar voz"}
                      </Button>
                    )}
                    {recordedVoice && !isRecordingVoice && (
                      <Button type="button" variant="ghost" onClick={discardVoiceRecording}>
                        <Trash2 className="h-4 w-4" />
                        Descartar
                      </Button>
                    )}
                  </div>
                  {voicePreviewUrl && !isRecordingVoice && (
                    <audio
                      aria-label="Prévia da gravação da voz"
                      controls
                      src={voicePreviewUrl}
                      className="w-full"
                    />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Textarea 
                    value={formData.description} 
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    placeholder="Pontos chave e detalhes..."
                  />
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleSaveMovement}
                  disabled={
                    createMutation.isPending ||
                    updateMutation.isPending ||
                    isStartingVoiceRecording ||
                    isRecordingVoice ||
                    !formData.name.trim() ||
                    (isCreatingBeltLevel && !newBeltLevel.trim())
                  }
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Salvando..."
                    : editingMovement ? "Salvar alterações" : "Salvar Movimento"}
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
            placeholder="Buscar movimentos..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground hidden sm:block" />
          <Button 
            variant={filterBeltLevel === "all" ? "default" : "ghost"}
            size="sm"
            onClick={() => setFilterBeltLevel("all")}
            className="rounded-full"
          >
            Todos
          </Button>
          {beltLevels.map(level => (
            <Button
              key={level}
              variant={filterBeltLevel === level ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilterBeltLevel(level)}
              className="rounded-full whitespace-nowrap"
            >
              {level}
            </Button>
          ))}
        </div>
      </div>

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
                />
              </motion.div>
            ))}
          </AnimatePresence>
          
          {filteredMovements?.length === 0 && (
            <div className="col-span-full text-center py-20 text-muted-foreground">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 opacity-50" />
              </div>
              <p className="text-lg font-medium">Nenhum movimento encontrado</p>
              <p className="text-sm">Tente ajustar seus filtros ou adicionar um novo movimento.</p>
            </div>
          )}
        </div>
      )}

      {/* Video Modal */}
      <Dialog open={!!activeVideo} onOpenChange={(open) => !open && setActiveVideo(null)}>
        <DialogContent className="sm:max-w-4xl p-0 overflow-hidden bg-black border-none">
          <DialogTitle className="sr-only">Video Player</DialogTitle>
          <div className="aspect-video w-full">
            {activeVideo && (
              <ReactPlayer 
                url={activeVideo} 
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
