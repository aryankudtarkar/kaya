import React from 'react';
import { useState } from 'react';

// Each quote remains in the grid so switching never changes the strip's height.
const testimonials = [
  { quote: 'Featurebase solves more than 80% of our support queries with AI. The answers are so perfect it feels like magic.', name: 'Umar Khan', company: 'SocialBu', portrait: '/capture/f0ffd7e79-umar.webp' },
  { quote: "Featurebase's AI bot is amazing - it handles more than 60% of our support requests without needing a human agent to step in.", name: 'Ruba Aramouny', company: 'Voxiplan', portrait: '/capture/40207572b-ruba.webp' },
  { quote: 'Having all of our support in one place and automating responses, saves us and our customers a ton of time.', name: 'Clayton Combe', company: 'Scenario', portrait: '/capture/5183fd31b-clayton.webp' },
];

export default function App() {
  const [selected, setSelected] = useState(0);
  return <main className="testimonial-section" aria-label="Customer testimonials">
    <div className="qst">
      <div className="qst-strip">
        <div className="qst-qs">
          {testimonials.map((item, index) => <p key={item.name} className={`qst-q${selected === index ? ' is-on' : ''}`} aria-hidden={selected !== index}>
            “{item.quote}”
            <span className="qst-by">
              <i className="qst-av" aria-hidden="true"><img src={item.portrait} width="64" height="64" alt="" /></i>
              <b>{item.name}</b><i className="qst-sep">, </i><i>Co-founder at {item.company}</i>
            </span>
          </p>)}
        </div>
        <div className="qst-dots" role="group" aria-label="Customer quotes">
          {testimonials.map((item, index) => <button key={item.name} type="button" className={`qst-d${selected === index ? ' is-on' : ''}`} aria-label={item.name} aria-pressed={selected === index} onClick={() => setSelected(index)} />)}
        </div>
      </div>
    </div>
  </main>;
}
