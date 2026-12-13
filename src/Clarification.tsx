import { useState } from 'react';
import type { InputAnswer, InputRequest } from '../shared/turn.ts';
import { MAX_PROMPT_LENGTH } from '../shared/turn.ts';

type Props = { request: InputRequest; disabled: boolean; onAnswer: (answer: InputAnswer) => void };

export function Clarification({ request, disabled, onAnswer }: Props) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [written, setWritten] = useState<Record<string, string>>({});

  if (request.kind === 'approval') {
    return <section className="question-card">
      <h3>Approval requested</h3>
      <p>{request.prompt}</p>
      <div className="actions">
        {request.accepted_answers.map((decision) => (
          <button key={decision} className={decision === 'approve' ? 'primary' : 'secondary'} type="button"
            disabled={disabled} onClick={() => onAnswer({ kind: 'approval', decision })}>
            {decision === 'approve' ? 'Approve' : 'Decline'}
          </button>
        ))}
      </div>
    </section>;
  }

  const answers = request.questions.map((question) => ({
    question_id: question.id,
    selected_option_ids: selected[question.id] ?? [],
    text: written[question.id]?.trim() || undefined,
  }));

  return <form className="question-card" onSubmit={(event) => {
    event.preventDefault();
    onAnswer({ kind: 'answers', answers });
  }}>
    <h3>A quick question</h3>
    {request.prompt && <p>{request.prompt}</p>}
    {request.questions.map((question) => (
      <fieldset key={question.id} disabled={disabled}>
        <legend>{question.text}</legend>
        {question.options.map((option) => (
          <label className="option" key={option.id}>
            <input type={question.multiple ? 'checkbox' : 'radio'} name={request.id + '-' + question.id}
              checked={selected[question.id]?.includes(option.id) ?? false}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setSelected((current) => {
                  const previous = current[question.id] ?? [];
                  if (!question.multiple) return { ...current, [question.id]: [option.id] };
                  return { ...current, [question.id]: checked
                    ? [...previous, option.id]
                    : previous.filter((id) => id !== option.id) };
                });
              }} />
            <span>{option.label}{option.description && <small>{option.description}</small>}</span>
          </label>
        ))}
        {question.allow_text && <label className="write-answer">
          Your answer
          <input value={written[question.id] ?? ''} maxLength={MAX_PROMPT_LENGTH}
            onChange={(event) => setWritten({ ...written, [question.id]: event.target.value })} />
        </label>}
      </fieldset>
    ))}
    <button className="primary" type="submit" disabled={disabled || !answers.length
      || answers.some((item) => !item.text && !item.selected_option_ids.length)}>
      Send answer <span aria-hidden="true">→</span>
    </button>
  </form>;
}
