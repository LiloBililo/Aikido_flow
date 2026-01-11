import type { Express } from "express";
import { registerUser, authenticateUser, getUserById } from "../../auth-local";
import { z } from "zod";

const signUpSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export function setupSimpleAuth(app: Express) {
  // Sign up endpoint
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const data = signUpSchema.parse(req.body);
      const user = await registerUser(data.email, data.password, data.firstName, data.lastName);

      // Set user in session
      (req as any).user = {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      };

      res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid request";
      res.status(400).json({ message });
    }
  });

  // Login endpoint
  app.post("/api/auth/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const user = await authenticateUser(data.email, data.password);

      // Set user in session
      (req as any).user = {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      };

      res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Authentication failed";
      res.status(401).json({ message });
    }
  });

  // Logout endpoint
  app.post("/api/auth/logout", (req, res) => {
    (req as any).user = null;
    res.json({ message: "Logged out" });
  });

  // Get current user endpoint
  app.get("/api/auth/user", (req, res) => {
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
    });
  });
}
