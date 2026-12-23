import { clickedBackdrop, dismissPanel } from "../../motion";
import { useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
type Values = Record<string, string>;
export function Filters<T extends Values>({
  values,
  apply,
  children,
}: {
  values: T;
  apply: (v: T) => void;
  children: (v: T, set: (change: Partial<T>) => void) => ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [draft, set] = useState(values);
  const dismiss = () => dismissPanel(ref.current, () => ref.current?.close());
  const active = Object.values(values)
    .filter(Boolean)
    .map((value) =>
      value === "Unassigned"
        ? "Ready to assign"
        : value === "Due today"
          ? "Promises due"
          : value === "Broken"
            ? "Broken promises"
            : value,
    );
  const invalid = !!(draft.from && draft.to && draft.from > draft.to);
  return (
    <>
      <div className="wideFilters">
        {children(values, (c) => apply({ ...values, ...c }))}
      </div>
      <button
        className="btn phoneFilters"
        type="button"
        onClick={() => {
          set(values);
          ref.current?.showModal();
        }}
      >
        <SlidersHorizontal />
        Filters{active.length ? " (" + active.length + ")" : ""}
      </button>
      {active.length > 0 && (
        <small className="phoneFilters applied">{active.join(" · ")}</small>
      )}
      <dialog
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClick={(e) => {
          if (clickedBackdrop(e)) dismiss();
        }}
        className="filterSheet"
        aria-label="Filters"
        ref={ref}
      >
        <h2>Filters</h2>
        <div className="filterBody">
          {children(draft, (c) => set({ ...draft, ...c }))}
          {invalid && <p role="alert">Through must be on or after From.</p>}
        </div>
        <footer>
          <button
            type="button"
            className="textAction"
            onClick={() =>
              set(
                Object.fromEntries(
                  Object.keys(values).map((k) => [k, ""]),
                ) as T,
              )
            }
          >
            Clear
          </button>
          <button type="button" className="btn" onClick={dismiss}>
            Cancel
          </button>
          <button
            type="button"
            disabled={invalid}
            className="primary"
            onClick={() => {
              apply(draft);
              ref.current?.close();
            }}
          >
            Apply
          </button>
        </footer>
      </dialog>
    </>
  );
}
