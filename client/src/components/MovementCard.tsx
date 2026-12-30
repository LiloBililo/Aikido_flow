import { Play, Trash2, Edit, Video, ListOrdered } from "lucide-react";
import { type MovementSummary } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import {
  translateBeltLevel,
  translateMovementCategory,
  translateMovementDescription,
  useTranslation,
} from "@/lib/i18n";

interface MovementCardProps {
  movement: MovementSummary;
  onPlay: (movement: MovementSummary) => void;
  onDelete?: (id: number) => void;
  onEdit?: (movement: MovementSummary) => void;
  onEditOrder?: (movement: MovementSummary) => void;
  isSelectable?: boolean;
  isSelected?: boolean;
  isDisabled?: boolean;
  onToggleSelect?: (id: number) => void;
}

export function MovementCard({ 
  movement, 
  onPlay, 
  onDelete, 
  onEdit,
  onEditOrder,
  isSelectable,
  isSelected,
  isDisabled,
  onToggleSelect 
}: MovementCardProps) {
  const { user } = useAuth();
  const { locale, t } = useTranslation();
  const isOwner = user && movement.userId === user.id;

  return (
    <Card 
      className={`
        relative overflow-hidden group transition-all duration-300 border-border/50
        ${isSelected 
          ? "ring-2 ring-primary border-primary bg-primary/5 shadow-md" 
          : "hover:shadow-lg hover:-translate-y-1 bg-white/60 backdrop-blur-sm"
        }
        ${isDisabled ? "cursor-not-allowed opacity-70" : ""}
      `}
      aria-disabled={isSelectable && isDisabled ? true : undefined}
      onClick={() => isSelectable && !isDisabled && onToggleSelect?.(movement.id)}
    >
      <div className="p-5">
        <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
          <Badge variant="outline" className="text-[10px] font-semibold">
            {translateBeltLevel(movement.beltLevel, locale)}
          </Badge>
          <Badge variant="outline" className="uppercase tracking-wider text-[10px] font-semibold bg-secondary/50">
            {translateMovementCategory(movement.category, locale)}
          </Badge>
          {movement.videoUrl && (
            <div className="p-1 rounded-full bg-primary/10 text-primary">
              <Video className="w-3 h-3" />
            </div>
          )}
        </div>
        
        <h3 className="font-display font-bold text-lg leading-tight mb-2 text-primary">
          {movement.name}
        </h3>
        
        <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
          {movement.description
            ? translateMovementDescription(movement.description, locale)
            : t("movement.noDescription")}
        </p>

        <div className="flex items-center justify-between mt-auto gap-2">
          {isSelectable ? (
             <div className={`
               w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors
               ${isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"}
             `}>
               {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
             </div>
          ) : (
            <Button 
              size="sm" 
              className={`${onEditOrder ? "flex-1" : "w-full"} bg-primary/90 hover:bg-primary text-xs font-semibold shadow-sm`}
              aria-label={t("movement.watchVideo")}
              title={t("movement.watchVideo")}
              onClick={(e) => {
                e.stopPropagation();
                onPlay(movement);
              }}
            >
              <Play className="w-3 h-3 mr-2 fill-current" />
              Watch Video
            </Button>
          )}

          {!isSelectable && onEditOrder && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-primary"
              aria-label={t("library.setOrder")}
              title={t("library.setOrder")}
              onClick={event => {
                event.stopPropagation();
                onEditOrder(movement);
              }}
            >
              <ListOrdered className="w-4 h-4" />
            </Button>
          )}

          {!isSelectable && isOwner && (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-primary"
                aria-label={t("movement.edit")}
                title={t("movement.edit")}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit?.(movement);
                }}
              >
                <Edit className="w-3 h-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                aria-label={t("movement.delete")}
                title={t("movement.delete")}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete?.(movement.id);
                }}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          )}
        </div>
      </div>
      
      {/* Decorative background element */}
      <div className="pointer-events-none absolute -right-4 -bottom-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl transition-colors group-hover:bg-primary/10" />
    </Card>
  );
}
