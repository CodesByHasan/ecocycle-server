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

// Signed-in users only (protects the API key); 12 messages per minute per user.
const chatLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 12,
  message: 'You are sending messages too quickly. Please wait a moment.',
});

router.post(
  '/',
  authenticate,
  chatLimiter,
  validateRequest({ body: zodValidator(chatSchema) }),
  catchAsync(async (req, res) => {
    const message = await ChatService.reply(req.validated?.body as ChatInput);
    sendResponse(res, { statusCode: 200, message: 'Assistant replied', data: { reply: message } });
  })
);

export const ChatRoutes = router;
