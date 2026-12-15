# Stillroom

A text-to-image creative chat for people who need a product image they can iterate on.

## Version 1

- Generate a still image from a text prompt and show it in the conversation.
- Refine a generated image in the same conversation and compare it with the original using the Before / After slider.
- Show queued, generating, input, and failure states. Let users answer agent questions and approvals in context.
- Reopen sessions saved in this browser, resume an active run after refreshing, and retry uncertain submissions with the same idempotency key.

## Version 2, in priority order

1. **Reference image uploads** let creators work with the products and brand assets they already have.
2. **Cross-device session history** lets creators continue the same work on another device.
3. **Video generation** lets creators turn a finished still into motion assets.

## Run locally

You need Node.js 22.22 or later and a fal account with Agent access and generation credit.

1. Run `npm ci`.
2. Copy `.env.example` to `.env` and set `FAL_KEY` to a fal key with the **AGENT** permission preset. Keep it in the server environment. Generation can use account credits. [fal Agent quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart)
3. Run `npm run dev` and open [the local app](http://127.0.0.1:5173).

For the production build, run `npm run build` then `npm start` and open [the built app](http://127.0.0.1:3001). The production server defaults to loopback. `HOST` and `PORT` are optional server settings. The Vite development proxy uses the default API port. V1 is a local, single-user app. A shared deployment would require access controls and per-user response ownership.

## Quick walkthrough

1. Choose **Cobalt ceramic mug**, then **Generate**.
2. Refresh while the job is queued or generating. The app checks that same response after reload.
3. If the agent asks a question or requests approval, respond in the thread.
4. When an image appears, choose **Refine image** and enter *Make the lighting warmer*. Open **Before / After** on the refined image and move the slider to compare the two versions.
5. **New session** starts a fresh thread. The sidebar keeps earlier sessions available in the same browser.

## How it works

The React client sends one turn at a time to the Express server. The server uses the fal Agent SDK to create a background response, retrieve its current state, and answer pending input. The browser polls every two seconds while the response is active and keeps sessions and pending commands in browser storage. An uncertain write can be replayed with the same request body and idempotency key. A refinement starts a new response with the existing conversation and artifact IDs. fal holds execution state, and the browser displays the returned image URLs.

- `server/` contains the fal integration, response mapping, and HTTP routes.
- `src/` contains the chat UI and browser-side submission, polling, and recovery logic.
- `shared/turn.ts` defines the request and response shapes used by both sides.

[Responses and recovery](https://fal.ai/docs/documentation/agent/sdk/responses) · [Media and costs](https://fal.ai/docs/documentation/agent/sdk/media)

## Assignment write-up

See [WRITEUP.md](WRITEUP.md) for the user problem, scope decisions, and lessons.
