import { AgentRequestError } from '@fal-ai/client';
import { Router } from 'express';
import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { MAX_PROMPT_LENGTH } from '../shared/turn.ts';
import { agent, falKey, imageRequest, presentTurn } from './agent.ts';

const id = z.string().min(1).max(200);
const create = z.object({
  key: z.uuid(),
  prompt: z.string().trim().min(1).max(MAX_PROMPT_LENGTH),
  conversationId: id.optional(),
  artifactId: id.optional(),
  imagePolicy: z.literal('assignment-v1').optional(),
}).refine((command) => !command.artifactId || !!command.conversationId);

const answer = z.object({
  key: z.uuid(),
  inputRequestId: id,
  answer: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('approval'), decision: z.enum(['approve', 'reject']) }),
    z.object({ kind: z.literal('answers'), answers: z.array(z.object({
      question_id: id,
      selected_option_ids: z.array(id).max(20),
      text: z.string().trim().min(1).max(MAX_PROMPT_LENGTH).optional(),
    }).refine((item) => !!item.text || !!item.selected_option_ids.length)).min(1).max(20) }),
  ]),
});

export const api = Router();

api.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (falKey) next();
  else res.status(503).json({ error: 'Set FAL_KEY in .env and restart the app to generate images.' });
});

api.post('/turns', async (req, res) => {
  const command = create.parse(req.body);
  const response = await agent.responses.create(imageRequest(command), {
    idempotencyKey: command.key,
    timeoutMs: 12_000,
  });
  res.status(202).json(await presentTurn(response));
});

api.get('/turns/:id', async (req, res) => {
  const response = await agent.responses.retrieve(id.parse(req.params.id), { timeoutMs: 12_000 });
  res.json(await presentTurn(response));
});

api.post('/turns/:id/answers', async (req, res) => {
  const responseId = id.parse(req.params.id);
  const command = answer.parse(req.body);
  const response = await agent.responses.answer(responseId, {
    input_request_id: command.inputRequestId,
    answer: command.answer,
  }, { idempotencyKey: command.key, timeoutMs: 12_000 });

  res.json(await presentTurn(response));
});

api.use((_req, res) => res.status(404).json({ error: 'This API route does not exist.' }));

export const apiError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof z.ZodError || error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Check the prompt or answer and try again.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'This request is too large. Shorten your prompt or answer.' });
  }
  if (error instanceof AgentRequestError) {
    const status = error.status;
    if (status === 403 && /account is locked/i.test(error.message)) {
      return res.status(403).json({ error: 'The fal account is locked. Check its credit balance or contact the account owner.' });
    }
    if (status === 401 || status === 403) {
      return res.status(502).json({ error: 'fal rejected the server key. Check its Agent permissions.' });
    }
    if (status === 402) return res.status(402).json({ error: 'Check the fal account balance and try again.' });
    if (status === 404) return res.status(404).json({ error: 'fal could not find this run or conversation.' });
    if (status === 429) return res.status(429).json({ error: 'fal is rate limiting requests. Wait a moment and retry.' });
    if (status && status >= 400 && status < 500) {
      return res.status(status).json({ error: 'fal could not accept this request. Check the current run or start a new session.' });
    }
    return res.status(502).json({ error: 'Could not connect to fal. Reconnect to check the same run.' });
  }

  console.error('Unexpected turn API error:', error instanceof Error ? error.name : 'Unknown error');
  return res.status(500).json({ error: 'The app could not complete the request. Try again.' });
};
