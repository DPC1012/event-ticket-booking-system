import { Router } from 'express';
import { authService } from '../../../container';
import { AuthRequest, requireAuth } from '../middleware/auth';
import { loginSchema, registerSchema } from '../schemas/auth';
import { parseBody } from '../validation';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const input = parseBody(registerSchema, req.body);
  const result = await authService.register(input);

  res.status(201).json(result);
});

authRouter.post('/login', async (req, res) => {
  const input = parseBody(loginSchema, req.body);
  const result = await authService.login(input);

  res.status(200).json(result);
});

authRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await authService.me(req.user!.id);

  res.status(200).json({ user });
});
