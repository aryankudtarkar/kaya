import {
  Children,
  isValidElement,
  useId,
  useState,
  useRef,
  useEffect,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import {
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
  useClick,
  useDismiss,
  useInteractions,
  FloatingFocusManager,
  FloatingPortal,
} from "@floating-ui/react";
import { tabbable } from "tabbable";
import { Check, ChevronDown, Search } from "lucide-react";

function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((n) =>
      isValidElement<{ children: ReactNode }>(n)
        ? text(n.props.children)
        : String(n),
    )
    .join("");
}

// Keep native form validation and submission, including uncontrolled owner fields.
export function Picker({
  children,
  display,
  searchable,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  display?: ReactNode;
  searchable?: boolean;
}) {
  const id = useId(),
    select = useRef<HTMLSelectElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const options = Children.toArray(children).flatMap((n) => {
    if (
      !isValidElement<{
        children: ReactNode;
        value?: string | number;
        disabled?: boolean;
      }>(n)
    )
      return [];
    const label = text(n.props.children);
    return [
      {
        label,
        value: String(n.props.value ?? label),
        disabled: n.props.disabled,
      },
    ];
  });
  const [local, setLocal] = useState(
    String(props.defaultValue ?? options[0]?.value ?? ""),
  );
  const value = String(props.value ?? local),
    selected = options.find((o) => o.value === value);
  const [open, setOpen] = useState(false),
    [query, search] = useState(""),
    [index, move] = useState(0),
    [invalid, flag] = useState(false);
  const name = props["aria-label"] || props.name || "Selection";
  const results = options.filter((o) =>
    o.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const filter = searchable || options.length > 7;
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange(next) {
      setOpen(next);
      search("");
      move(
        Math.max(
          0,
          options.findIndex((o) => o.value === value),
        ),
      );
    },
    strategy: "fixed",
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(5),
      flip({ padding: 12 }),
      shift({ padding: 12 }),
      size({
        padding: 12,
        apply({ availableHeight, availableWidth, rects, elements }) {
          Object.assign(elements.floating.style, {
            width:
              Math.min(
                availableWidth,
                Math.max(filter ? 272 : 208, rects.reference.width),
              ) + "px",
            maxHeight: Math.max(0, Math.min(350, availableHeight)) + "px",
          });
        },
      }),
    ],
  });
  const click = useClick(context),
    dismiss = useDismiss(context, { escapeKey: false });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    click,
    dismiss,
  ]);
  useEffect(() => {
    if (open)
      panel.current
        ?.querySelector('[data-active="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [open, index, query]);
  function choose(i: number) {
    const option = results[i];
    if (!option || option.disabled || !select.current || props.disabled) return;
    select.current.value = option.value;
    select.current.dispatchEvent(new Event("change", { bubbles: true }));
    setOpen(false);
  }
  const active = results[index] ? id + "-" + index : undefined;
  const keys = (e: React.KeyboardEvent) => {
    // A portalled list is outside its trigger's DOM tab order.
    if (e.key === "Tab") {
      const trigger = refs.domReference.current as HTMLElement;
      const root =
        trigger.closest<HTMLElement>('dialog,[role="dialog"]') ?? document.body;
      const stops = tabbable(root).filter((el) => !el.closest(".pickerPanel"));
      const next = stops[stops.indexOf(trigger) + (e.shiftKey ? -1 : 1)];
      if (next) {
        e.preventDefault();
        next.focus();
      } else trigger.focus();
      setOpen(false);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" || (!filter && e.key === " ")) {
      e.preventDefault();
      choose(index);
      return;
    }
    if (!filter && (e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      move(e.key === "Home" ? 0 : Math.max(0, results.length - 1));
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(
        (index + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
          (results.length || 1),
      );
    } else if (!filter && e.key.length === 1) {
      const next = results.findIndex((o) =>
        o.label.toLowerCase().startsWith(e.key.toLowerCase()),
      );
      if (next >= 0) move(next);
    }
  };
  return (
    <>
      <select
        {...props}
        className="formValue"
        aria-hidden="true"
        aria-label={undefined}
        tabIndex={-1}
        ref={select}
        onInvalid={(e) => {
          e.preventDefault();
          flag(true);
          (refs.domReference.current as HTMLElement)?.focus();
        }}
        onChange={(e) => {
          flag(false);
          setLocal(e.target.value);
          props.onChange?.(e);
        }}
      >
        {children}
      </select>
      <button
        type="button"
        ref={refs.setReference}
        className={display ? "profile" : "picker"}
        disabled={props.disabled || !options.length}
        aria-label={
          display
            ? undefined
            : !selected || selected.label === name
              ? name
              : name + " · " + selected.label
        }
        title={selected?.label || name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-invalid={invalid || undefined}
        {...getReferenceProps({
          onKeyDown(e) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              context.onOpenChange(true);
            }
          },
        })}
      >
        {display && <span className="sr-only">Demo identity </span>}
        {display ?? (
          <span>
            {selected?.label ??
              (options.length ? "Choose an option" : "No options available")}
          </span>
        )}
        <ChevronDown />
      </button>
      {invalid && (
        <small role="alert">Choose {name.toLowerCase()} to continue.</small>
      )}
      {open && (
        <FloatingPortal
          preserveTabOrder={false}
          root={
            refs.domReference.current?.closest<HTMLElement>(
              'dialog,[role="dialog"]',
            ) ?? document.body
          }
        >
          <FloatingFocusManager
            context={context}
            modal={false}
            guards={false}
            returnFocus
          >
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              className="pickerPanel"
              {...getFloatingProps({ onKeyDown: keys })}
            >
              {filter && (
                <div className="pickerFind">
                  <Search />
                  <input
                    role="combobox"
                    aria-label={"Search " + name}
                    aria-expanded
                    aria-controls={id}
                    aria-activedescendant={active}
                    placeholder="Search options"
                    value={query}
                    onChange={(e) => {
                      search(e.target.value);
                      move(0);
                    }}
                  />
                </div>
              )}
              <div
                id={id}
                className="pickerOptions"
                ref={panel}
                role="listbox"
                aria-label={name}
                tabIndex={filter ? -1 : 0}
                aria-activedescendant={filter ? undefined : active}
              >
                {results.map((o, i) => (
                  <div
                    role="option"
                    aria-disabled={o.disabled}
                    id={id + "-" + i}
                    key={i}
                    data-active={index === i}
                    aria-selected={o.value === value}
                    onClick={() => choose(i)}
                  >
                    <span>{o.label}</span>
                    {o.value === value && <Check />}
                  </div>
                ))}
              </div>
              {!results.length && (
                <p role="status">No matches. Try another name.</p>
              )}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
