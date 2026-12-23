/// <reference types="vite/client" />
import { createRoot } from "react-dom/client";
import { App } from "./app";
const identities = [
  "Ananya · Manager",
  "Rahul · Field",
  "Sneha · Field",
  "Amit · Field",
  "Meera · Caller",
  "Vikram · Caller",
  "Arjun · Executive",
];
const ai = (op: string, body: object, signal?: AbortSignal) =>
  fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, op }),
    signal,
  });
createRoot(document.getElementById("root")!).render(
  <App
    identities={identities}
    {...(import.meta.env.KAYA_LIVE_AI
      ? {
          detectTurn: async (prompt: string, previous?: string) =>
            (await ai("turn", { prompt, previous })).json(),
          speech: async (audio: string, language: string) => {
            const r = await ai("speech", { audio, language });
            const data = await r.json();
            if (!r.ok) throw Error(data.error);
            return data;
          },
          intent: async (prompt: string, context?: object) =>
            (await ai("intent", { prompt, context })).json(),
        }
      : {})}
  />,
);
