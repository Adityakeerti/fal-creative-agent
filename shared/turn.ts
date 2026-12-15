export const MAX_PROMPT_LENGTH = 2_000;

export type ImageResult = { artifactId: string; url: string };

type ApprovalDecision = 'approve' | 'reject';

export type InputRequest = {
  id: string;
  prompt: string;
} & ({
  kind: 'clarification';
  questions: Array<{
    id: string;
    text: string;
    multiple: boolean;
    allow_text: boolean;
    options: Array<{ id: string; label: string; description?: string }>;
  }>;
} | {
  kind: 'approval';
  accepted_answers: ApprovalDecision[];
});

export type InputAnswer = {
  kind: 'answers';
  answers: Array<{ question_id: string; selected_option_ids: string[]; text?: string }>;
} | {
  kind: 'approval';
  decision: ApprovalDecision;
};

export type Turn = {
  id: string;
  conversationId: string;
  state: 'queued' | 'generating' | 'needs_input' | 'ready' | 'failed';
  images: ImageResult[];
  inputs: InputRequest[];
  detail?: string;
  retryInputId?: string;
};

export type CreateTurn = {
  key: string;
  prompt: string;
  conversationId?: string;
  artifactId?: string;
  imagePolicy?: 'assignment-v1';
};

export type AnswerTurn = { key: string; inputRequestId: string; answer: InputAnswer };
