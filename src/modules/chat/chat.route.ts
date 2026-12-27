import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { createRateLimiter } from '../../middlewares/rateLimit';
import { validateRequest } from '../../middlewares/validateRequest';
import { zodValidator } from '../../middlewares/validateZod';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { ChatService } from './chat.service';
import { ChatInput, chatSchema } from './chat.validation';

const router = Router();

// Signed-in users: 12 messages per minute per user. Kept authenticated so the private API key
// cannot be abused anonymously; the public website uses the stricter IP-limited route below.
const chatLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 12,
  message: 'You are sending messages too quickly. Please wait a moment.',
});

// Public assistant for visitors on /assistant: 8 messages per minute per IP.
const publicChatLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 8,
  message: 'You are sending messages too quickly. Please wait a moment.',
});

const reply = catchAsync(async (req, res) => {
  const message = await ChatService.reply(req.validated?.body as ChatInput);
  sendResponse(res, { statusCode: 200, message: 'Assistant replied', data: { reply: message } });
});

router.post(
  '/public',
  publicChatLimiter,
  validateRequest({ body: zodValidator(chatSchema) }),
  reply
);

router.post(
  '/',
  authenticate,
  chatLimiter,
  validateRequest({ body: zodValidator(chatSchema) }),
  reply
);

export const ChatRoutes = router;
