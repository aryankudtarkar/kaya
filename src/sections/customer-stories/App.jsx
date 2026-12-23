import React from 'react';
import Silk from './Silk.jsx';
import './style.css';
const logos = {
 amplemarket: {src:'/capture/2783a3101-amplemarket.svg',label:'Amplemarket',w:162,h:21},
 profound: {src:'/capture/40a991636-profound.svg',label:'Profound',w:124,h:21},
 raycast: {src:'/capture/3db5140e3-raycast.svg',label:'Raycast',w:100,h:26},
 hedra: {src:'/capture/ed933c741-hedra.svg',label:'Hedra',w:144,h:18},
 wispr: {src:'/capture/32fb7510c-wispr-flow.svg',label:'Wispr Flow',w:126,h:21},
 creem: {src:'/capture/d4cd87f28-creem.svg',label:'Creem',w:109,h:24}
};
function Logo({name}) {const l=logos[name];return <span className="logo" role="img" aria-label={l.label} style={{width:l.w,height:l.h,maskImage:`url("${l.src}")`}}/>;}
function Arrow(){return <svg className="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4M15 17s5-3.682 5-5-5-5-5-5"/></svg>}
function Byline({creem=false}){return <figcaption className="byline"><img src={creem?'/capture/709ff367f-gabriel.webp':'/capture/07ffba857-awni.webp'} alt="" width="40" height="40"/><span className="who"><b>{creem?'Gabriel Ferraz':'Awni Shamah'}</b><span>{creem?'Founder':'Staff Product Manager'}</span></span>{!creem&&<a className="story" href="https://www.featurebase.app/customers/amplemarket">Read the story<Arrow/></a>}</figcaption>}
export default function App(){return <main><section className="customer-stories" aria-labelledby="stories-title"><div className="wrap"><div className="section-head"><h2 id="stories-title">Trusted by fast-growing software companies.</h2><a className="discover" href="https://www.featurebase.app/customers">Read customer stories<Arrow/></a></div><div className="story-grid"><figure className="quote-card amplemarket"><Logo name="amplemarket"/><blockquote>“Featurebase completely changed how we work. Now everyone knows <b>what customers really need.</b>”</blockquote><Byline/></figure><div className="logo-card profound"><Logo name="profound"/></div><div className="logo-card raycast"><Logo name="raycast"/></div><div className="logo-card hedra"><Logo name="hedra"/></div><div className="logo-card wispr"><Silk/><Logo name="wispr"/></div><figure className="quote-card creem"><Logo name="creem"/><blockquote>“Featurebase helps us <b>turn customer support into actionable items</b> for our product roadmap, which has been very effective.”</blockquote><Byline creem/></figure></div></div></section></main>}
