import { Router } from 'express';
import { authService } from '../../../container';
import { registerSchema } from '../schemas/auth';
import { parseBody } from '../validation';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const input = parseBody(registerSchema, req.body);
  const result = await authService.register(input);

  res.status(201).json(result);
});
