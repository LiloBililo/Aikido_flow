import { useEffect, useState } from "react";
import type { PublicUser } from "@shared/schema";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type UserAvatarProps = {
  user: Pick<PublicUser, "avatarUrl" | "gravatarUrl" | "firstName" | "email">;
  className?: string;
};

export function UserAvatar({ user, className }: UserAvatarProps) {
  const [imageSource, setImageSource] = useState<string | null>(user.avatarUrl);

  useEffect(() => {
    setImageSource(user.avatarUrl);
  }, [user.avatarUrl]);

  const handleImageError = () => {
    setImageSource(current => current === user.avatarUrl ? user.gravatarUrl : null);
  };

  return (
    <Avatar className={className}>
      {imageSource && (
        <img
          src={imageSource}
          alt=""
          className="h-full w-full object-cover"
          onError={handleImageError}
        />
      )}
      {!imageSource && (
        <AvatarFallback className="border border-primary/20 bg-primary/10 font-bold text-primary">
          {(user.firstName?.[0] || user.email?.[0] || "U").toUpperCase()}
        </AvatarFallback>
      )}
    </Avatar>
  );
}
