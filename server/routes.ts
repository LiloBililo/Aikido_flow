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
      
      const movement = await storage.createMovement({
        ...input,
        userId,
      });
      res.status(201).json(movement);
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
    
    const userId = (req.user as any).id;
    const movementId = Number(req.params.id);
    
    await storage.deleteMovement(movementId, userId);
    res.status(204).end();
  });
    
  // Update Movement (Optional, but good to have)
  app.patch(api.movements.update.path, async (req, res) => {
     if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }
     res.status(404).json({ message: "Not implemented yet" });
  });

  await storage.seedMovements();
}
