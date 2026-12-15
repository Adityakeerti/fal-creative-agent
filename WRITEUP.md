# Stillroom · Product engineering write-up

## Version 1

- Generate a still image from a text prompt and display it in the chat.
- Refine an existing result in the same thread and compare it with the original.
- Show generation progress, agent questions and approvals, and actionable errors.
- Reopen sessions saved in the same browser, recover an active run after refresh, and reuse an uncertain submission when retrying.

## Version 2, in priority order

1. **Reference image uploads** let users start with a real product photo and show the agent which details to preserve.
2. **Cross-device session history** lets users resume a shoot on another device.
3. **Video generation** lets users turn a finished creative direction into a motion asset.

## User problem

An independent seller often starts with a rough idea for a product photo and sharpens it after seeing the first result. Stillroom makes that first step a single prompt and keeps revision in the same conversation. Example prompts show what kinds of detail to specify, and the image card gives users a direct way to refine a result.

## Scope and trade-offs

The V1 concentrates on the path from a blank prompt to a useful image and one revision. The server lets fal coordinate generation and keeps the credential behind an API. Submitting and observing a run are separate operations. The browser checks progress periodically and keeps session history locally. That covers a refresh during a slow generation with a small amount of application state.

I prioritized recoverable generation and clarification over account setup, media uploads, or a model picker. Uploads would make the app useful for real products with a fixed appearance and are the first V2 item. The initial workflow is text-to-image and is intended for local review.

## What I learned

A fal response can pause for input or finish without a renderable image. The UI needs to show each outcome clearly. A conversation ID carries context across turns, a response ID tracks one turn, and an artifact ID lets a user build on an image. Keeping those three IDs distinct makes a retry, a clarification, and a refinement behave as the user expects.
