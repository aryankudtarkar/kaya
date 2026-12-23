import React from 'react';
const customers = [
  {name: "Raycast", id: "raycast", scale: 1.28, color: "/capture/c351a713e-raycast-color.svg"},
  {name: "Polymarket", id: "polymarket", scale: 1.25},
  {name: "Wispr Flow", id: "wispr-flow", scale: 1.05},
  {name: "n8n", id: "n8n", scale: 1.32, color: "/capture/b68d662bc-n8n-color.svg"},
  {name: "beehiiv", id: "beehiiv", scale: 1.35, color: "/capture/01ae04f66-beehiiv-color.svg"},
  {name: "Ghost", id: "ghost", scale: 1.5},
  {name: "Mercor", id: "mercor", scale: 1, color: "/capture/54b5aeffb-mercor-color.svg"},
  {name: "Elementor", id: "elementor", scale: 1, color: "/capture/c9497410d-elementor-color.svg"},
  {name: "AssemblyAI", id: "assembly", scale: 1, color: "/capture/f19365567-assembly-color.svg"},
  {name: "Wix", id: "wix", scale: 1.15},
  {name: "HackerRank", id: "hackerrank", scale: 0.8, color: "/capture/a141308e1-hackerrank-color.svg"},
];

export default function App() {
  return (
    <main>
      <section className="customer-logos" aria-label="Customers">
        <div className="logo-container">
          <ul className="logo-grid">
            {customers.map(customer => (
              <li className="logo-tile" key={customer.id} style={{'--scale': customer.scale}}>
                <span className={`logo-mask logo-${customer.id}${customer.color ? ' has-color' : ''}`} role="img" aria-label={customer.name} />
                {customer.color && <span className="logo-color"><img src={customer.color} alt="" aria-hidden="true" /></span>}
              </li>
            ))}
            <li className="logo-tile customer-link">
              <a href="https://www.featurebase.app/customers">See customers <span aria-hidden="true">→</span></a>
            </li>
          </ul>
        </div>
      </section>
    </main>
  );
}
