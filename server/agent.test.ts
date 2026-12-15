import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AgentArtifact, AgentOperation, AgentResponseView } from '@fal-ai/client';
import { imageRequest, presentTurn } from './agent.ts';

const failedOperation: AgentOperation = {
  id: 'operation', type: 'fal.operation', kind: 'generation', name: 'Image model',
  status: 'failed', artifact_ids: [], error: { code: 'unavailable', message: 'Model unavailable' },
};

const image: AgentArtifact = {
  id: 'image', type: 'fal.artifact', kind: 'media', media_type: 'image', revision: 1,
  files: [{ role: 'original', mime_type: 'image/png', url: 'https://example.com/result.png' }],
};

const response: AgentResponseView = {
  id: 'response', status: 'completed', output: [failedOperation, image],
  error: null, usage: null,
  fal: { conversation_id: 'conversation', phase: 'finished', sequence_number: 1,
    pending_input_ids: [], final_artifact_ids: [] },
  output_text: 'Trying a different model because your preferred model is unavailable. This is a paid run.',
  artifacts: [image], final_artifacts: [], pending_inputs: [],
};

test('a usable image is a clean success even after a failed operation', async () => {
  const turn = await presentTurn(response);
  assert.equal(turn.state, 'ready');
  assert.deepEqual(turn.images, [{ artifactId: image.id, url: image.files?.[0].url }]);
  assert.equal(turn.detail, undefined);
  assert.equal('text' in turn, false);
});

test('a failed operation with no image gives an actionable failure', async () => {
  const turn = await presentTurn({ ...response, artifacts: [], output: [failedOperation] });
  assert.equal(turn.state, 'failed');
  assert.match(turn.detail ?? '', /edit it/);
});

test('new prompts constrain model selection while stored requests keep their original body', () => {
  const command = { key: 'key', prompt: 'Create a studio product photo.' };
  assert.doesNotMatch(String(imageRequest(command).input), /fal-ai\/flux/);
  const request = imageRequest({ ...command, imagePolicy: 'assignment-v1' });
  assert.match(String(request.input), /fal-ai\/flux\/schnell/);
  assert.match(String(request.input), /Request one output in one generation call/);
});
