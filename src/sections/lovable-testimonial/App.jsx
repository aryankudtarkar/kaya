import React from 'react';
import {useState} from 'react';

const quotes = [
  {
    text: '“In the early days at Lovable, Featurebase became a cornerstone of our efforts to centralize and make sense of product feedback!”',
    name: 'The Lovable team',
    logo: '/capture/b74ab15d1-lovable.svg',
  },
  {
    text: '“We have a ton of feedback coming into Featurebase, and the team has loved having one central platform to manage it all.”',
    name: 'Dianne McEwan',
    role: 'Engineering Manager at Raycast',
    logo: '/capture/5766c380b-raycast.svg',
  },
  {
    text: '“Featurebase gives us clarity on what our users need and which topics keep coming back. That’s huge for us.”',
    name: 'Eline Henriksen',
    role: 'Head of Product at Telenor',
    logo: '/capture/f6b418ac6-telenor.svg',
  },
];

export default function App() {
  const [active, setActive] = useState(0);
  return (
    <main>
      <section className="testimonial" aria-label="Customer testimonials">
        <div className="quote-strip">
          <div className="quotes" aria-live="polite">
            {quotes.map((quote, index) => (
              <p key={quote.name} className={`quote${active === index ? ' is-active' : ''}`} aria-hidden={active !== index}>
                {quote.text}
                <span className="attribution">
                  <span className="logo" aria-hidden="true"><img src={quote.logo} width="22" height="22" alt="" /></span>
                  <b>{quote.name}</b>
                  {quote.role && <><span className="separator">, </span><span>{quote.role}</span></>}
                </span>
              </p>
            ))}
          </div>
          <div className="dots" role="group" aria-label="Customer quotes">
            {quotes.map((quote, index) => (
              <button key={quote.name} type="button" className={`dot${active === index ? ' is-active' : ''}`} aria-label={quote.name} aria-pressed={active === index} onClick={() => setActive(index)} />
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
