import { createPortal } from "react-dom";
import {
  Mic,
  Pause,
  Play,
  ChevronDown,
  ChevronUp,
  Square,
  AudioLines,
  MicOff,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Tools } from "./domain";
import processor from "./capture.js?url&no-inline";

type Props = {
  detectTurn?: Tools["detectTurn"];
  previous?: string;
  activeChanged?: (on: boolean) => void;
  initialChoice?: boolean;
  fromSide?: () => void;
  dock: React.RefObject<HTMLDivElement | null>;
  route: (text: string) => "manual" | "handle" | "classify";
  revision: string;
  result?: string;
  scopePending: boolean;
  screen?: string;
  openAnswer: () => void;
  scope: string;
  focusDraft: () => void;
  speech: NonNullable<Tools["speech"]>;
  language: string;
  busy: boolean;
  text: string;
  write: (value: string) => void;
  read: (value: string) => Promise<void>;
};
export function Voice(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const [state, status] = useState(""),
    [lines, caption] = useState<string[]>([]),
    [mini, minimise] = useState(false),
    [mode, select] = useState("");
  useEffect(() => {
    if (props.initialChoice) select("choose");
  }, [props.initialChoice]);
  const once = mode === "once";
  const panel = mode === "live" || mode === "paused";
  const modeRef = useRef(false);
  useEffect(() => {
    if (!panel || !props.activeChanged) return;
    props.activeChanged(true);
    return () => props.activeChanged?.(false);
  }, [panel, props.activeChanged]);
  useEffect(() => {
    if (panel && props.screen) minimise(true);
  }, [props.screen]);
  useEffect(() => {
    if (panel && props.scopePending) minimise(true);
  }, [props.scopePending]);
  const toggle = useRef<HTMLButtonElement>(null),
    meter = useRef<HTMLDivElement>(null),
    chooser = useRef<HTMLDivElement>(null),
    launch = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if ((panel || once) && !props.screen) {
      toggle.current?.focus({ preventScroll: true });
      props.dock.current?.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
    }
  }, [panel, once, mini]);
  useEffect(() => {
    if (mode !== "choose") return;
    const box = chooser.current;
    box
      ?.querySelector<HTMLButtonElement>(".voiceOptions button")
      ?.focus({ preventScroll: true });
    box?.scrollIntoView({ block: "nearest", behavior: "instant" });
    const dismiss = (e: Event) => {
      if (!box?.contains(e.target as Node)) select("");
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [mode]);
  useEffect(() => {
    if (!panel || !props.screen || mini) return;
    const collapse = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".voicePanel")) minimise(true);
    };
    document.addEventListener("pointerdown", collapse);
    return () => document.removeEventListener("pointerdown", collapse);
  }, [panel, props.screen, mini]);
  function finish(edit = false) {
    stop();
    requestAnimationFrame(() => {
      if (edit) props.focusDraft();
      else launch.current?.focus({ preventScroll: true });
    });
  }
  const session = useRef(0),
    close = useRef(() => {}),
    flush = useRef(() => {});
  useEffect(() => {
    const hide = () => {
      if (document.hidden && modeRef.current)
        stop("Microphone stopped while the tab was hidden.");
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      session.current++;
      close.current();
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  function stop(message = "", pause = false) {
    modeRef.current = false;
    session.current++;
    close.current();
    select(pause ? "paused" : "");
    if (!pause) caption([]);
    status(message);
  }
  async function start(continuous: boolean) {
    modeRef.current = true;
    const id = ++session.current;
    select(continuous ? "live" : "once");
    if (!continuous) flush.current = () => {};
    status("Starting microphone…");
    if (mode !== "paused") {
      caption([]);
      minimise(false);
    }
    const active = () => session.current === id;
    try {
      const ctx = new AudioContext({ sampleRate: 16000 });
      let stream: MediaStream | undefined;
      close.current = () => {
        close.current = () => {};
        stream?.getTracks().forEach((t) => t.stop());
        if (ctx.state !== "closed") void ctx.close();
      };
      await ctx.resume();
      if (!active()) return;
      await ctx.audioWorklet.addModule(processor);
      if (!active()) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          noiseSuppression: true,
          echoCancellation: true,
        },
      });
      if (!active()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const node = new AudioWorkletNode(ctx, "kaya-capture");
      ctx
        .createMediaStreamSource(stream)
        .connect(node)
        .connect(ctx.destination);
      stream.getAudioTracks()[0].onended = () => {
        if (active())
          stop("Microphone disconnected. Check your last sentence.");
      };
      status("Listening");
      let partial = "";
      let frames: Int16Array[] = [],
        voiced = 0,
        quiet = 0,
        queued = 0,
        chain = Promise.resolve();
      function seal() {
        if (!active()) return;
        const chunk = frames;
        const cut = frames.length >= 250 && quiet < 20;
        const valid = voiced >= 3;
        frames = [];
        quiet = voiced = 0;
        if (!valid) {
          if (!continuous) stop("No speech detected. Try again.");
          return;
        }
        if (!continuous) close.current();
        if (++queued > 3) {
          stop("Audio queue full. Repeat your last instruction.");
          return;
        }
        status("Transcribing…");
        chain = chain
          .then(async () => {
            if (!active()) return;
            const audio = btoa(
              chunk
                .map((f) => String.fromCharCode(...new Uint8Array(f.buffer)))
                .join(""),
            );
            const { text } = await props.speech(
              audio,
              props.language.slice(0, 2),
            );
            if (!active()) return;
            caption((old) => [text, ...old].slice(0, 6));
            const p = latest.current;
            const sentence = [p.text.trim(), text].filter(Boolean).join(" ");
            let next = "Listening";
            if (
              continuous &&
              !p.busy &&
              p.text.trim() === partial &&
              p.detectTurn
            ) {
              status("Listening · Checking instruction");
              const route = p.route(sentence);
              const turn = cut
                ? { decision: "WAIT", unavailable: false }
                : route === "manual"
                  ? { decision: "MANUAL", unavailable: false }
                  : route === "handle"
                    ? { decision: "READ", unavailable: false }
                    : await p.detectTurn(sentence, p.previous).catch(() => ({
                        decision: "REVIEW",
                        unavailable: true,
                      }));
              if (!active()) return;
              const current = latest.current;
              if (
                current.text !== p.text ||
                current.busy ||
                current.revision !== p.revision ||
                current.scope !== p.scope
              ) {
                stop(
                  "Draft changed. Review your text and repeat the last phrase.",
                );
                return;
              }
              partial = turn.decision === "WAIT" ? sentence : "";
              if (turn.decision === "MANUAL") {
                if (p.text) current.write("");
                next = "No changes made. Review manually.";
              } else if (turn.decision === "READ") {
                status("Listening · Checking question");
                await current.read(sentence);
                await new Promise((resolve) =>
                  requestAnimationFrame(() => resolve(null)),
                );
              } else {
                current.write(sentence);
                next = partial
                  ? "Listening · Continue your thought"
                  : turn.unavailable
                    ? "Detection unavailable · Review and send"
                    : "Listening · Review before sending";
              }
            } else {
              partial = "";
              p.write(sentence);
            }
            if (!active()) return;
            if (!continuous) {
              finish(true);
              return;
            }
            status(--queued ? "Transcribing…" : next);
          })
          .catch((e) => {
            if (active())
              stop(
                e.message ||
                  "Transcription failed. Repeat your last instruction.",
              );
          });
      }
      flush.current = seal;
      node.port.onmessage = ({ data: f }: { data: Int16Array }) => {
        if (!active() || (!continuous && queued)) return;
        frames.push(f);
        const rms = Math.sqrt(f.reduce((sum, v) => sum + v * v, 0) / f.length);
        if (meter.current) {
          const level = Math.min(1, rms / 4500);
          meter.current.setAttribute(
            "aria-valuenow",
            String(Math.round(level * 100)),
          );
          meter.current.style.setProperty(
            "--level",
            String(0.18 + level * 0.82),
          );
        }
        const loud = rms > 350;
        if (loud) {
          voiced++;
          quiet = 0;
        } else if (!voiced) {
          if (frames.length > 3) frames.shift();
        } else quiet++;
        if (quiet >= 20 || frames.length >= 250) seal();
      };
    } catch {
      if (active())
        stop("Microphone unavailable. Check permission or type instead.");
    }
  }
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current) history.current.scrollTop = 0;
    if (lines.length && !props.screen && window.innerHeight <= 520)
      props.dock.current?.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
  }, [lines]);
  const language =
    props.language === "mr-IN"
      ? "मराठी"
      : props.language === "hi-IN"
        ? "हिन्दी"
        : "English";
  if (mode === "choose")
    return createPortal(
      <div
        className="voiceChoice"
        ref={chooser}
        role="group"
        aria-label="Voice options"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            finish();
          }
        }}
      >
        <div className="voiceHeading">
          <strong>Speak to Kaya</strong>
          <span>{language}</span>
          <button aria-label="Cancel" onClick={() => finish()}>
            <X />
          </button>
        </div>
        <div className="voiceOptions">
          <button aria-label="Voice mode" onClick={() => start(true)}>
            <AudioLines />
            <span>
              <strong>Voice mode</strong>Pause for two seconds to send. Keep
              talking as you work.
            </span>
          </button>
          <button aria-label="Dictate" onClick={() => start(false)}>
            <Mic />
            <span>
              <strong>Dictate</strong>Edit your words before sending.
            </span>
          </button>
        </div>
        <p>Groq transcribes your audio. Leave out personal details.</p>
      </div>,
      props.dock.current ?? document.body,
    );
  if (panel || once) {
    const paused = mode === "paused";
    return createPortal(
      <div
        role="region"
        className={
          "voiceTools voicePanel" +
          (mini ? " voiceMini" : "") +
          (props.screen ? " voiceAway" : "")
        }
        aria-label={once ? "Dictation" : "Kaya voice mode"}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            if (once) {
              finish(true);
              return;
            }
            minimise(true);
            toggle.current?.focus();
          }
        }}
      >
        <div className="voiceHeading">
          {paused ? (
            <MicOff />
          ) : (
            <div
              className="voiceWave"
              role="meter"
              aria-label="Microphone level"
              aria-valuenow={0}
              ref={meter}
            >
              {[7, 14, 21, 12, 24, 17, 10].map((h) => (
                <i key={h} style={{ height: h }} />
              ))}
            </div>
          )}
          <div className="voiceState">
            <strong role="status">{paused ? "Microphone off" : state}</strong>
            {!mini && (
              <span>
                {once ? "Dictation" : props.screen || props.scope} · {language}
              </span>
            )}
          </div>
          {!once && (
            <button
              ref={toggle}
              aria-label={mini ? "Expand voice" : "Minimise voice"}
              aria-expanded={!mini}
              onClick={() => minimise(!mini)}
            >
              {mini ? <ChevronUp /> : <ChevronDown />}
            </button>
          )}
        </div>
        {once ? (
          <p className="dictationHint">
            Your words will be added to the draft for review.
          </p>
        ) : (
          !mini && (
            <div
              className="voiceHistory"
              role="region"
              aria-label="Recent speech"
              tabIndex={0}
              ref={history}
            >
              {lines.length ? (
                lines.map((line, i) => <p key={i}>{line}</p>)
              ) : (
                <p>
                  {paused
                    ? "Resume when you’re ready."
                    : "Start speaking. Pause for two seconds to send."}
                </p>
              )}
            </div>
          )
        )}
        {props.screen && props.result && (
          <button
            className="voiceAnswer"
            onClick={() => {
              props.openAnswer();
              minimise(true);
            }}
          >
            <span>{props.result}</span>
            <span aria-hidden>↗</span>
          </button>
        )}
        <div className="voiceActions">
          {once ? (
            <>
              <button ref={toggle} onClick={() => finish(true)}>
                Cancel
              </button>
              <button
                disabled={state !== "Listening"}
                onClick={() => flush.current()}
              >
                Finish
              </button>
            </>
          ) : (
            <>
              {props.text.trim() && !props.busy && (
                <button onClick={() => finish(true)}>Edit draft</button>
              )}
              <button
                aria-label={paused ? "Resume" : "Pause"}
                onClick={() => (paused ? start(true) : stop("", true))}
              >
                {paused ? <Play /> : <Pause />}
                <span>{paused ? "Resume" : "Pause"}</span>
              </button>
              <button
                aria-label={paused ? "End" : "Stop"}
                onClick={() => finish()}
              >
                <Square />
                <span>{paused ? "End" : "Stop"}</span>
              </button>
            </>
          )}
        </div>
      </div>,
      (props.screen
        ? document.getElementById("voiceShelf")
        : props.dock.current) ?? document.body,
    );
  }
  return (
    <div className="voiceTools">
      <button
        ref={launch}
        disabled={props.busy}
        onClick={() => {
          if (props.fromSide) {
            props.fromSide();
            return;
          }
          select("choose");
          status("");
        }}
      >
        <Mic size={17} /> Voice
      </button>
      {state && <span role="status">{state}</span>}
    </div>
  );
}
