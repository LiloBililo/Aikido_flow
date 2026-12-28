import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import type { PublicUser } from "@shared/schema";
import { useTranslation } from "@/lib/i18n";
import { localizedFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

async function fetchUser(): Promise<PublicUser | null> {
  try {
    const response = await localizedFetch("/api/auth/user", {
      credentials: "include",
    });

    if (response.status === 401) {
      return null; // User not authenticated, this is normal
    }

    if (!response.ok) {
      // For other errors (500, 404, etc.), we still want to throw
      throw new Error(`${response.status}: ${response.statusText}`);
    }

    return response.json();
  } catch (error) {
    // Network errors or other fetch failures - return null to indicate not authenticated
    console.warn("Auth check failed:", error);
    return null;
  }
}

async function logout(): Promise<void> {
  const response = await localizedFetch("/api/logout", {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(response.statusText);
  }
}

export function useAuth() {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { setLocale, t } = useTranslation();
  const { toast } = useToast();
  
  const { data: user, isLoading } = useQuery<PublicUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  useEffect(() => {
    if (user) setLocale(user.preferredLocale);
  }, [setLocale, user?.preferredLocale]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      setLocation("/login");
    },
    onError: () => {
      toast({
        title: t("common.error"),
        description: t("auth.logoutFailed"),
        variant: "destructive",
      });
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
