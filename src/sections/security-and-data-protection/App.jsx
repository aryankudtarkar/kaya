import React from 'react';
const badges = [
  {label: 'SOC 2 Type II', icon: '/capture/df51a2310-badge-0.svg'},
  {label: 'GDPR', icon: '/capture/065fb2a5e-badge-1.svg'},
  {label: 'CCPA', icon: '/capture/d6d1930b6-badge-2.svg'},
];

export default function App() {
  return <main>
    <section className="security" aria-labelledby="security-title">
      <div className="security-band">
        <div className="security-copy">
          <h1 id="security-title">Your customer data, protected</h1>
          <div className="security-actions">
            <a className="pill pill-main" href="https://www.featurebase.app/security">Explore security<img src="/capture/8c1cae77a-arrow.svg" alt="" /></a>
            <a className="pill pill-line" href="https://www.featurebase.app/demo">Talk to sales</a>
          </div>
        </div>
        <ul className="badges" aria-label="Security and data protection standards">
          {badges.map(badge => <li className="badge" key={badge.label}>
            <img src={badge.icon} alt="" /><span>{badge.label}</span>
          </li>)}
        </ul>
      </div>
    </section>
  </main>;
}
