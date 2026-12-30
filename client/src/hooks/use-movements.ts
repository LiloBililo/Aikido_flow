import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  buildUrl,
  type CreateMovementInput,
  type UpdateMovementInput,
} from "@shared/routes";
import { localizedFetch } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

async function responseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const error: unknown = await response.json();
    if (typeof error === "object" && error !== null && "message" in error) {
      return String(error.message);
    }
  } catch {
    // Use the localized fallback when the server does not return JSON.
  }
  return `${fallback} (${response.status})`;
}

export function useMovements() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: [api.movements.list.path],
    queryFn: async () => {
      const res = await localizedFetch(api.movements.list.path, { credentials: "include" });
      if (!res.ok) {
        if (res.status === 401) return []; // Handle unauthorized gracefully
        throw new Error(await responseErrorMessage(res, t("error.loadMovements")));
      }
      return api.movements.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateMovement() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async (data: CreateMovementInput) => {
      const validated = api.movements.create.input.parse(data);
      const res = await localizedFetch(api.movements.create.path, {
        method: api.movements.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        throw new Error(await responseErrorMessage(res, t("library.saveFailed")));
      }
      return api.movements.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}

export function useDeleteMovement() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.movements.delete.path, { id });
      const res = await localizedFetch(url, {
        method: api.movements.delete.method,
        credentials: "include" 
      });
      
      if (!res.ok) {
        throw new Error(await responseErrorMessage(res, t("library.deleteFailed")));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}

export function useUpdateMovement() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: number } & UpdateMovementInput) => {
      const url = buildUrl(api.movements.update.path, { id });
      const validated = api.movements.update.input.parse(updates);
      const res = await localizedFetch(url, {
        method: api.movements.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(await responseErrorMessage(res, t("library.saveFailed")));
      }
      return api.movements.update.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}

export function useUpdateMovementOrder() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async ({ id, order }: { id: number; order: number }) => {
      const url = buildUrl(api.movements.updateOrder.path, { id });
      const validated = api.movements.updateOrder.input.parse({ order });
      const res = await localizedFetch(url, {
        method: api.movements.updateOrder.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(await responseErrorMessage(res, t("library.saveFailed")));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}
