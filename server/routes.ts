import type { Express } from "express";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import passport from "./auth";
import bcrypt from "bcrypt";
import { users } from "@shared/schema";

export async function registerRoutes(
  app: Express
): Promise<void> {

  // === Auth Routes ===

  app.post('/api/auth/login', passport.authenticate('local'), (req, res) => {
    res.json(req.user);
  });

  app.post('/api/auth/signup', async (req, res, next) => {
    try {
      const { email, password, firstName, lastName } = req.body;
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await storage.createUser({ email, password: hashedPassword, firstName, lastName });
      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(user);
      });
    } catch (err) {
      res.status(500).json({ message: "Error creating user" });
    }
  });


  app.get('/api/auth/user', (req, res) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).json({ message: 'Unauthorized' });
    }
  });

  app.post('/api/logout', (req, res) => {
    req.logout((err) => {
        if (err) {
            return res.status(500).json({ message: "Error logging out" });
        }
        res.redirect('/');
    });
});


  // === Movements Routes ===

  app.get("/api/movements/:id/audio", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId)) {
      return res.status(404).json({ message: "Audio not found" });
    }

    try {
      const movement = await storage.getMovement(movementId);
      const userId = (req.user as any).id;
      if (
        !movement ||
        movement.userId !== userId ||
        !movement.audioData ||
        !movement.audioMimeType
      ) {
        return res.status(404).json({ message: "Audio not found" });
      }

      res.setHeader("Content-Type", movement.audioMimeType);
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(movement.audioData);
    } catch (error) {
      return res.status(500).json({ message: "Unable to load movement audio" });
    }
  });

  // List Movements
  app.get(api.movements.list.path, async (req, res) => {
    const userId = req.user ? (req.user as any).id : undefined;
    try {
        const movements = await storage.getMovements(userId);
        res.json(movements);
    } catch (e) {
        res.status(500).json({ message: "Internal Server Error" });
    }
  });

  // Create Movement
  app.post(api.movements.create.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    try {
      const input = api.movements.create.input.parse(req.body);
      const userId = (req.user as any).id;
      const {
        voiceAudioBase64,
        voiceAudioMimeType,
        ...movementInput
      } = input;
      const audioData = voiceAudioBase64
        ? Buffer.from(voiceAudioBase64, "base64")
        : null;

      if (audioData && audioData.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          message: "Voice recording must be no larger than 3 MB",
          field: "voiceAudioBase64",
        });
      }

      const movement = await storage.createMovement({
        ...movementInput,
        userId,
        audioData,
        audioMimeType: voiceAudioMimeType ?? null,
      });
      res.status(201).json({
        id: movement.id,
        name: movement.name,
        description: movement.description,
        category: movement.category,
        videoUrl: movement.videoUrl,
        userId: movement.userId,
        order: movement.order,
        beltLevel: movement.beltLevel,
        voiceAudioUrl: movement.audioMimeType
          ? `/api/movements/${movement.id}/audio`
          : null,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      res.status(500).json({ message: "Internal Server Error" });
    }
  });

  // Delete Movement
  app.delete(api.movements.delete.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId) || movementId < 1) {
      return res.status(404).json({ message: "Movement not found" });
    }

    try {
      const deleted = await storage.deleteMovement(movementId, (req.user as any).id);
      if (!deleted) {
        return res.status(404).json({ message: "Movement not found" });
      }
      return res.status(204).end();
    } catch (error) {
      console.error("Failed to delete movement", error);
      return res.status(500).json({ message: "Unable to delete movement" });
    }
  });
    
  app.patch(api.movements.update.path, async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movementId = Number(req.params.id);
    if (!Number.isInteger(movementId) || movementId < 1) {
      return res.status(404).json({ message: "Movement not found" });
    }

    try {
      const input = api.movements.update.input.parse(req.body);
      const {
        voiceAudioBase64,
        voiceAudioMimeType,
        ...movementUpdates
      } = input;
      const audioData = voiceAudioBase64
        ? Buffer.from(voiceAudioBase64, "base64")
        : undefined;

      if (audioData && audioData.length > 3 * 1024 * 1024) {
        return res.status(400).json({
          message: "Voice recording must be no larger than 3 MB",
          field: "voiceAudioBase64",
        });
      }

      const updatedMovement = await storage.updateMovement(
        movementId,
        (req.user as any).id,
        {
          ...movementUpdates,
          ...(audioData && voiceAudioMimeType
            ? { audioData, audioMimeType: voiceAudioMimeType }
            : {}),
        },
      );
      if (!updatedMovement) {
        return res.status(404).json({ message: "Movement not found" });
      }

      return res.json({
        id: updatedMovement.id,
        name: updatedMovement.name,
        description: updatedMovement.description,
        category: updatedMovement.category,
        videoUrl: updatedMovement.videoUrl,
        userId: updatedMovement.userId,
        order: updatedMovement.order,
        beltLevel: updatedMovement.beltLevel,
        voiceAudioUrl: updatedMovement.audioMimeType
          ? `/api/movements/${updatedMovement.id}/audio`
          : null,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: error.errors[0].message,
          field: error.errors[0].path.join("."),
        });
      }
      console.error("Failed to update movement", error);
      return res.status(500).json({ message: "Unable to update movement" });
    }
  });

  await storage.seedMovements();
}
