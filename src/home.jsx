import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  Menu,
  X,
  LockKeyhole,
  MessagesSquare,
  History,
  ClipboardCheck,
} from "lucide-react";
import { KayaMark } from "./KayaMark";
import { Decision, Visit, Showcase, LightField } from "./Showcase";
import "@fontsource-variable/inter";
import "./home.css";

const email = "aryansk1408@gmail.com";
const mail =
  "mailto:" +
  email +
  "?subject=" +
  encodeURIComponent("Kaya AI demo request") +
  "&body=" +
  encodeURIComponent(
    "Hi Aryan,\n\nI’d like to arrange a Kaya demo for our collections team.\n\nOrganisation: \nWhat we’d like to see: \nPreferred time (IST): \n",
  );
function Request() {
  return (
    <a className="request" href={mail}>
      Request a demo <ArrowUpRight size={17} />
    </a>
  );
}
function Brand() {
  return (
    <a className="brand" href="#top" aria-label="Kaya home">
      <KayaMark />
      Kaya
    </a>
  );
}
function Header() {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const header = useRef(null);
  useEffect(() => {
    if (!open) return;
    toggle.current?.focus({ preventScroll: true });
    const desktop = matchMedia("(min-width:821px)");
    const dismiss = (e) => {
      if (!header.current?.contains(e.target)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      desktop.removeEventListener("change", close);
    };
  }, [open]);
  return (
    <header
      ref={header}
      onClick={(e) => {
        if (e.target.closest("a")) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          toggle.current.focus();
        }
      }}
    >
      <Brand />
      <nav
        id="primary"
        aria-label="Main navigation"
        className={open ? "expanded" : ""}
      >
        <a href="#demo">How it works</a>
        <a href="#workflow">Collections workflow</a>
        <a href="#controls">Controls</a>
        <a href="/app" className="login">
          Log in
        </a>
      </nav>
      <Request />
      <button
        className="menu"
        ref={toggle}
        aria-controls="primary"
        aria-label="Toggle navigation"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
const handoffs = [
  [
    "Field visits",
    "An agent opens the assigned visit on a phone, records the outcome and adds any promise to pay.",
  ],
  [
    "Calls and follow-ups",
    "The caller sees the previous visit and the promised date before deciding whether to call.",
  ],
  [
    "Exceptions",
    "A manager can review a missed promise or investigate a dispute without piecing together separate reports.",
  ],
];
const controls = [
  [
    LockKeyhole,
    "Access by role",
    "Agents see their assigned cases with masked borrower details. Managers and executives work within their own permissions.",
  ],
  [
    MessagesSquare,
    "Contact checks",
    "Kaya checks contact windows, frequency limits and active holds before outreach. A dispute or hardship hold blocks contact.",
  ],
  [
    ClipboardCheck,
    "Human approval",
    "A manager can inspect the proposed owners, exclusions and workload changes before accepting or rejecting an allocation.",
  ],
  [
    History,
    "Decision history",
    "Find who acted, when they acted and which cases changed. Rejected proposals remain visible for review.",
  ],
];
function Home() {
  useEffect(() => {
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <div className="home" id="top">
      <div className="hero">
        <LightField />
        <Header />
        <div className="intro" role="region" aria-labelledby="headline">
          <h1 id="headline">
            AI for collections teams at
            <br />
            <span>Indian banks and NBFCs</span>
          </h1>
          <p>
            See which loans need attention, coordinate calls and visits, and
            review every assignment Kaya proposes.
          </p>
          <div>
            <Request />
          </div>
        </div>
        <Showcase />
      </div>
      <main>
        <section className="workflow" id="workflow">
          <div>
            <small>Collections workflow</small>
            <h2>When a case changes hands, its history goes with it.</h2>
            <dl>
              {handoffs.map(([title, text]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="phone">
            <Visit />
          </div>
        </section>
        <section className="controlsSection" id="controls">
          <div>
            <small>Oversight</small>
            <h2>From a proposed assignment to an audit record</h2>
            <p>
              A manager reviews the proposed owners and their workloads. If the
              manager declines, the decision stays on record and the loans stay
              with their current owners.
            </p>
            <Decision />
          </div>
          <div className="checks">
            {controls.map(([Icon, title, desc]) => (
              <div key={title}>
                <Icon size={21} />
                <div>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="closing" id="contact">
          <LightField />
          <small>For collections leaders</small>
          <h2>See how Kaya fits your portfolio.</h2>
          <p>
            Tell us how your team assigns loans and handles exceptions. We’ll
            tailor a walkthrough to your process using sample cases.
          </p>
          <Request />
          <a className="email" href={mail}>
            {email}
          </a>
        </section>
      </main>
      <footer>
        <Brand />
        <a href="#demo">How it works</a>
        <a href="#workflow">Workflow</a>
        <a href="#controls">Controls</a>
        <a href="/app">Log in</a>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Home />);
