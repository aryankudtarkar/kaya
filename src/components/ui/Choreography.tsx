import { useLayoutEffect, useRef, type CSSProperties } from "react";

// Corbel's masked title reveal, restricted to short interface headings.
// Leave complex scripts intact so shaping and combining marks stay together.
export function Title({ children: text }: { children: string }) {
  if (!/^[\x20-\x7e’]+$/.test(text)) return <h1>{text}</h1>;
  let index = 0;
  return (
    <h1 className="revealTitle" aria-label={text}>
      {text.split(" ").map((word, i) => (
        <span aria-hidden="true" key={text + i}>
          <span className="wordMask">
            {Array.from(word).map((letter, j) => (
              <span key={j} style={{ animationDelay: Math.min(index++, 20) * 9 + "ms" }}>
                {letter}
              </span>
            ))}
          </span>
          {i < text.split(" ").length - 1 ? " " : ""}
        </span>
      ))}
    </h1>
  );
}

// One continuous ink layer carries the inverted labels. Its leading and
// trailing edges travel independently, even on an interrupted selection.
export function InkTabs({
  labels,
  selected,
  choose,
}: {
  labels: string[];
  selected: number;
  choose: (index: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(-1);
  useLayoutEffect(() => {
    const bar = root.current!;
    const ink = bar.querySelector<HTMLElement>(".tabInk")!;
    function place(animate: boolean) {
      const button = bar.querySelectorAll("button")[selected];
      if (!button || !button.offsetWidth) {
        ink.style.opacity = "0";
        previous.current = -1;
        return;
      }
      const left = button.offsetLeft,
        right = bar.clientWidth - left - button.offsetWidth;
      const toRight = selected > previous.current;
      const quick = "225ms cubic-bezier(.22,1,.36,1)",
        slow = "330ms cubic-bezier(.65,0,.35,1)";
      ink.style.transition =
        animate && previous.current >= 0
          ? "--cut-left " +
            (toRight ? slow : quick) +
            ", --cut-right " +
            (toRight ? quick : slow)
          : "none";
      ink.style.setProperty("--cut-left", left + "px");
      ink.style.setProperty("--cut-right", right + "px");
      ink.style.opacity = "1";
      previous.current = selected;
    }
    place(true);
  }, [selected, labels.join("|")]);
  useLayoutEffect(() => {
    const bar = root.current!;
    const observer = new ResizeObserver(() => {
      const button = bar.querySelector<HTMLButtonElement>(
        'button[aria-current="page"]',
      );
      const ink = bar.querySelector<HTMLElement>(".tabInk")!;
      if (!button?.offsetWidth) return;
      ink.style.transition = "none";
      ink.style.setProperty("--cut-left", button.offsetLeft + "px");
      ink.style.setProperty(
        "--cut-right",
        bar.clientWidth - button.offsetLeft - button.offsetWidth + "px",
      );
      ink.style.opacity = "1";
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={root}
      className="primaryTabs"
      role="navigation"
      aria-label="Primary"
    >
      {labels.map((name, i) => (
        <button
          title={name}
          key={name}
          aria-current={selected === i ? "page" : undefined}
          onClick={() => choose(i)}
        >
          {name}
        </button>
      ))}
      <div aria-hidden="true" className="tabInk">
        {labels.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
    </div>
  );
}

// A window per column keeps unchanged digits still. Only the real number
// enters the accessibility tree, copied text and exports.
export function RollingCount({ value }: { value: number }) {
  const s = String(value);
  return (
    <strong className="rollCount">
      {s}
      <i aria-hidden="true">
        {Array.from(s).map((n, i) => (
          <i
            key={s.length - i}
            style={{ "--digit": n, "--lag": i * 45 + "ms" } as CSSProperties}
          >
            <i />
          </i>
        ))}
      </i>
    </strong>
  );
}
