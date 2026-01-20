import { useState } from "react";
import { useMovements, useCreateMovement, useDeleteMovement, useUpdateMovement } from "@/hooks/use-movements";
import { useAuth } from "@/hooks/use-auth";
import { MovementCard } from "@/components/MovementCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Filter, Loader2, Video as VideoIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "framer-motion";

export default function Library() {
  const { data: movements, isLoading } = useMovements();
  const createMutation = useCreateMovement();
  const deleteMutation = useDeleteMovement();
  const updateMutation = useUpdateMovement();
  const { user } = useAuth();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    category: "fundacional",
    videoUrl: ""
  });

  const categories = ["fundacional", "imobilização", "projeção", "rolamento", "atemi"];

  const filteredMovements = movements?.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "all" || m.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const handleCreate = async () => {
    try {
      await createMutation.mutateAsync(formData);
      setIsCreateOpen(false);
      setFormData({ name: "", description: "", category: "fundacional", videoUrl: "" });
      toast({ title: "Movimento Criado", description: "Seu movimento foi adicionado à biblioteca." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao criar movimento.";
      toast({ title: "Erro", description: message, variant: "destructive" });
    }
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
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4 mr-2" />
                Adicionar Movimento
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar Novo Movimento</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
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
                  <Label>URL do Vídeo</Label>
                  <Input 
                    value={formData.videoUrl} 
                    onChange={e => setFormData({...formData, videoUrl: e.target.value})}
                    placeholder="YouTube, Vimeo ou URL do arquivo"
                  />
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
                  onClick={handleCreate}
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? "Criando..." : "Salvar Movimento"}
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
        <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
          <Filter className="w-4 h-4 text-muted-foreground hidden sm:block" />
          <Button 
            variant={filterCategory === "all" ? "default" : "ghost"}
            size="sm"
            onClick={() => setFilterCategory("all")}
            className="rounded-full"
          >
            Todos
          </Button>
          {categories.map(cat => (
            <Button
              key={cat}
              variant={filterCategory === cat ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilterCategory(cat)}
              className="rounded-full capitalize"
            >
              {cat}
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
