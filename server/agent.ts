import { createFalClient, isAgentTerminal } from '@fal-ai/client';
import type { AgentArtifact, AgentRequest, AgentResponseView } from '@fal-ai/client';
import type { CreateTurn, ImageResult, Turn } from '../shared/turn.ts';

export const falKey = process.env.FAL_KEY?.trim();
export const agent = createFalClient({ credentials: falKey, retry: { maxRetries: 1 } }).agent;

export function imageRequest(command: CreateTurn): AgentRequest {
  // A saved request from an earlier browser session must keep its original fal body.
  const assignmentPolicy = command.imagePolicy === 'assignment-v1';
  const instruction = [
    'Create or refine one still image only. Use the conversation and any attached image as context.',
    'If a request is for another medium, explain that this workspace creates still images.',
    ...(assignmentPolicy ? [
      'Use only these text-to-image endpoints: fal-ai/flux/schnell, fal-ai/flux/dev, google/nano-banana-2.1, openai/gpt-image-2.',
      'Use only these editing endpoints: google/nano-banana-2.1/edit, openai/gpt-image-2/edit.',
      'Default to fal-ai/flux/schnell for a new image and google/nano-banana-2.1/edit for a referenced image. Use a different permitted model only if the user requests it.',
      'Request one output in one generation call. If that call fails, stop. Ask necessary questions through structured input requests.',
    ] : []),
    `User request: ${command.prompt}`,
  ].join('\n');

  return {
    conversation: command.conversationId,
    input: command.artifactId
      ? [{ role: 'user', content: [
        { type: 'input_text', text: instruction },
        { type: 'fal.input_artifact', artifact_id: command.artifactId },
      ] }]
      : instruction,
  };
}

function imageFile(artifact: AgentArtifact): ImageResult | undefined {
  const file = artifact.files?.find((candidate) => candidate.mime_type.startsWith('image/')
    && candidate.url.startsWith('https://')
    && (!candidate.url_expires_at || Date.parse(candidate.url_expires_at) > Date.now()));
  if (file) return { artifactId: artifact.id, url: file.url };
}

export async function presentTurn(response: AgentResponseView): Promise<Turn> {
  const finished = isAgentTerminal(response);
  const finalImages = response.final_artifacts.filter((artifact) => artifact.media_type === 'image');
  const artifacts = (finalImages.length ? finalImages : response.artifacts)
    .filter((artifact) => artifact.media_type === 'image' || (!artifact.media_type && artifact.kind === 'media'));
  const images = (await Promise.all(artifacts.map(async (artifact) => {
    const file = imageFile(artifact);
    if (file || !finished) return file;

    try {
      return imageFile(await agent.artifacts.retrieve(artifact.id, {
        revision: artifact.revision,
        signal: AbortSignal.timeout(5_000),
      }));
    } catch {
      return undefined;
    }
  }))).filter((file) => file !== undefined);

  const retryInputId = response.fal.pending_submission?.input_request_id;
  const inputs = response.pending_inputs;
  const failedOperation = response.output.some((item) =>
    item.type === 'fal.operation' && item.status === 'failed');

  const turn: Turn = {
    id: response.id,
    conversationId: response.fal.conversation_id,
    state: response.fal.phase === 'queued' ? 'queued' : 'generating',
    inputs,
    images,
  };

  if (retryInputId) {
    turn.state = 'needs_input';
    turn.retryInputId = retryInputId;
    turn.detail = 'Your answer was saved. Send it again to resume generation.';
  } else if (!finished && (inputs.length || response.fal.phase === 'waiting_for_input')) {
    turn.state = 'needs_input';
    if (!inputs.length) turn.detail = 'The agent paused without a question. Check this run again.';
  } else if (finished && images.length) {
    turn.state = 'ready';
  } else if (finished) {
    turn.state = 'failed';
    if (response.status === 'cancelled') turn.detail = 'Generation was cancelled.';
    else if (failedOperation || response.status === 'failed') turn.detail = 'The image couldn’t be generated. Try the same prompt again or edit it.';
    else turn.detail = 'No image came back for this prompt. Try describing the subject and lighting, or choose an example prompt.';
  }

  return turn;
}
