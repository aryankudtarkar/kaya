import React from 'react';
/** The testimonial content and assets can be edited independently of its layout. */
export default function App() {
  return (
    <main>
      <section className="testimonial" aria-label="Customer quote">
        <figure className="testimonial-content">
          <span className="elementor-logo" role="img" aria-label="Elementor" />
          <blockquote>
            “Featurebase has become <b>an essential part of how we build</b> at Elementor, and I couldn’t imagine going back to the way things were before.”
          </blockquote>
          <figcaption>
            <img className="portrait" src="/capture/3f942bfd5-ido-navarro.jpeg" alt="" width="40" height="40" />
            <span className="author">
              <b>Ido Navarro</b>
              <span>Product Manager at Elementor</span>
            </span>
          </figcaption>
        </figure>
      </section>
    </main>
  );
}
