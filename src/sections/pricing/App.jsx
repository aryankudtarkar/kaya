import React from "react";

const defaults = [
  {
    value: "$29",
    prefix: "From",
    label: "per seat / month, billed yearly",
    detail: "10-day free trial. No credit card required.",
  },
  {
    value: "$0.49",
    label: "per AI resolution",
    detail: "Once, only when Fibi fully resolves it by itself.",
  },
  {
    value: "Unlimited",
    label: "customers & tickets",
    detail: "On every plan.",
  },
];

export default function App({ facts = defaults, heading, link }) {
  return (
    <>
      <section className="pricing" aria-labelledby="pricing-title">
        <div className="pricing-wrap">
          <div className="pricing-head">
            <h2 id="pricing-title">
              {heading || (
                <>
                  Simple, transparent pricing.{" "}
                  <span>No sales calls. Start today.</span>
                </>
              )}
            </h2>
            {link || (
              <a
                className="pricing-link"
                href="https://www.featurebase.app/pricing"
              >
                See pricing
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 12H4" />
                  <path d="M15 17s5-3.682 5-5-5-5-5-5" />
                </svg>
              </a>
            )}
          </div>
          <dl className="pricing-facts">
            {facts.map((fact) => (
              <div className="pricing-fact" key={fact.value}>
                <dt>
                  <b>{fact.label}</b>
                  <span>{fact.detail}</span>
                </dt>
                <dd>
                  {fact.prefix && <small>{fact.prefix}</small>}
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
