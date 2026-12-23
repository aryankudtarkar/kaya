import React from 'react';
import {useEffect,useRef,useState} from 'react';
import BlueField from './BlueField';
const logos=[
 [{name:'Nature',src:'/capture/2af338636-nature.svg'},{name:'Polymarket',src:'/capture/35eee452b-polymarket.svg'},{name:'Wix',src:'/capture/b37410d3d-wix.svg'}],
 [{name:'Raycast',src:'/capture/f49363f8c-raycast.svg'},{name:'n8n',src:'/capture/7c2fc2fe1-n8n.svg'},{name:'beehiiv',src:'/capture/cb62e99bb-beehiiv.svg'}],
 [{name:'Elementor',src:'/capture/a8e6d0a83-elementor.svg'},{name:'Ghost',src:'/capture/b07f70e92-ghost.svg'},{name:'Wispr Flow',src:'/capture/e725f0e7b-wispr-flow.svg'}]
];
export default function App(){
 const [active,setActive]=useState([0,0,0]);const ref=useRef(null);
 useEffect(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let interval,slot=0;const observer=new IntersectionObserver(([e])=>{clearInterval(interval);if(e.isIntersecting)interval=setInterval(()=>{const next=slot++%3;setActive(a=>a.map((v,i)=>i===next?(v+1)%3:v));},2400);});observer.observe(ref.current);return()=>{observer.disconnect();clearInterval(interval)};},[]);
 return <main><section className="closing" aria-labelledby="closing-title"><div className="cta-card"><BlueField/><div className="veil"/><div className="cta-copy"><ul className="customer-logos" aria-label="Customers" ref={ref}>{logos.map((group,i)=><li key={i}>{group.map((logo,j)=><img key={logo.name} src={logo.src} alt={logo.name} className={active[i]===j?'logo visible':'logo'}/>)}</li>)}</ul><h1 id="closing-title">Double your customers. <span>Not your support team.</span></h1><p>Join 1700+ modern software companies automating their support with Featurebase across all channels.</p><div className="actions"><a className="pill primary" href="https://auth.featurebase.app/register">Start for free</a><a className="pill secondary" href="https://www.featurebase.app/demo">Get a demo</a></div></div></div></section></main>;
}
