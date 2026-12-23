import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api,
  buildUrl,
  type CreateMovementInput,
  type UpdateMovementInput,
} from "@shared/routes";

export function useMovements() {
  return useQuery({
    queryKey: [api.movements.list.path],
    queryFn: async () => {
      const res = await fetch(api.movements.list.path, { credentials: "include" });
      if (!res.ok) {
        if (res.status === 401) return []; // Handle unauthorized gracefully
        throw new Error("Failed to fetch movements");
      }
      return api.movements.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateMovementInput) => {
      const validated = api.movements.create.input.parse(data);
      const res = await fetch(api.movements.create.path, {
        method: api.movements.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        const message = typeof errorData === 'object' && errorData !== null && 'message' in errorData
          ? String(errorData.message)
          : "Failed to create movement";
        throw new Error(message);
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
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.movements.delete.path, { id });
      const res = await fetch(url, { 
        method: api.movements.delete.method,
        credentials: "include" 
      });
      
      if (!res.ok) throw new Error(`${res.status}: Failed to delete movement`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}

export function useUpdateMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: number } & UpdateMovementInput) => {
      const url = buildUrl(api.movements.update.path, { id });
      const validated = api.movements.update.input.parse(updates);
      const res = await fetch(url, {
        method: api.movements.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) throw new Error(`${res.status}: Failed to update movement`);
      return api.movements.update.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.movements.list.path] });
    },
  });
}
