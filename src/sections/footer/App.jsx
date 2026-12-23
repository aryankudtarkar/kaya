import React, {useEffect, useState} from 'react';
import data from './footer-data.json';
function Icon({html, viewBox='0 0 24 24'}) {return <svg viewBox={viewBox} aria-hidden="true" dangerouslySetInnerHTML={{__html:html}}/>;}
export default function App() {
 const [theme,setTheme]=useState(()=>{try {const saved=localStorage.getItem('footer-theme');return ['light','dark','system'].includes(saved)?saved:'system';}catch{return 'system';}});
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('footer-theme',theme);}catch{}},[theme]);
 return <footer className="footer"><div className="wrap footer-main"><div className="footer-brand">
 <a className="brand" href="https://www.featurebase.app/" aria-label="Featurebase home"><span className="tile"><Icon html={data.icons[0]} viewBox="0 0 22 22"/></span><span className="wordmark">Featurebase</span></a>
 <p className="tagline">AI support across every channel, built for modern software companies.</p>
 <div className="themes" role="radiogroup" aria-label="Theme">{['Light','Dark','System'].map((label,i)=><button key={label} type="button" role="radio" aria-label={label} title={label} aria-checked={theme===label.toLowerCase()} onClick={()=>setTheme(label.toLowerCase())}><Icon html={i===2?data.system:data.icons[i+1]}/></button>)}</div>
 </div><nav className="columns" aria-label="Footer">{data.cols.map(col=><div key={col.title}><p className="column-title">{col.title}</p><ul>{col.links.map(([text,href])=><li key={text}><a href={href}>{text}</a></li>)}</ul></div>)}</nav></div>
 <div className="wrap footer-bottom"><ul className="legal" aria-label="Legal"><li><p>© 2026 Featurebase</p></li>{data.legal.map(([text,href])=><li key={text}><a href={href}>{text}</a></li>)}</ul><ul className="social" aria-label="Featurebase elsewhere">{data.social.map(item=><li key={item.label}><a href={item.href} aria-label={item.label} title={item.label} dangerouslySetInnerHTML={{__html:item.svg}}/></li>)}</ul></div></footer>;
}
