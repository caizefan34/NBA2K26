const paths={
  film:"M3 4h18v16H3z M7 4v16m10-16v16M3 9h4M3 15h4M17 9h4m-4 6h4M10 9l4 3-4 3z",
  bin:"M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7",
  left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",down:"M5 9l7 7 7-7",back:"M20 12H4M11 5l-7 7 7 7",
  arrow:"M3 12h17M13 5l7 7-7 7",next:"M4 5l7 7-7 7 M13 5l7 7-7 7",cross:"M5 5l14 14M19 5L5 19",
  full:"M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",muted:"M3 9h4l5-5v16l-5-5H3zM16 9l6 6M16 15l6-6",
  audio:"M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14",
  settings:"M5 3v4m0 4v10M12 3v10m0 4v4M19 3v3m0 4v11M2.5 7h5v4h-5zM9.5 13h5v4h-5zM16.5 6h5v4h-5z",
  play:"M6 3l15 9-15 9z",pause:"M7 4v16M17 4v16",check:"M3 12l6 6L21 5",
  replay:"M5 7a9 9 0 1 1-1 10m1-15v6h6M14 8v8l-6-4z",
  search:"M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0Zm-2 5 6 6",
  route:"M4 21a2.5 2.5 0 1 1 .1 0M7 18.5h9.2a3.7 3.7 0 0 0 0-7.4H8a3.7 3.7 0 0 1 0-7.4h10.5M16 1l3.3 2.7L16 7",
  shuffle:"M2 5h4c5 0 7 14 12 14h4m-4-4 4 4-4 3M2 19h4c2 0 3-2 4-4M14 8c2-3 3-3 4-3h4m-4-3 4 3-4 4",
  info:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5M12 7v.4",
  key:"M2 5h20v14H2zM5 9h.4M8 9h.4M11 9h.4M14 9h.4M17 9h.4M5 12h.4M8 12h.4M11 12h.4M14 12h.4M17 12h.4M8 15h8",
  pad:"M5 6h14q2 0 3 11c0 2-2 3-4 1l-3-3H9l-3 3c-2 2-4 1-4-1Q3 6 5 6ZM8 9v4M6 11h4M15 12h.3M18 10h.3",
  exit:"M12 3v9M7 5a9 9 0 1 0 10 0",
  cup:"M6 3h12v5a6 6 0 0 1-12 0zM5 5H2v2q0 5 5 5M18 5h4v2q0 5-5 5M12 14v6M7 21h10",
  star:"M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
  lock:"M4 10h16v11H4zM7 10V6a5 5 0 0 1 10 0v4M12 14v3",
  swap:"M4 7h16l-4-4m4 14H4l4 4",
  court:"M3 4h18v16H3zM12 4v16M3 9h4v6H3M21 9h-4v6h4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  eye:"M2 12q10-15 20 0-10 15-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  rotate:"M5 9l-3 3 3 3M2 12c0-4 20-4 20 0 0 2-3 3-8 3M12 2v5M12 17v5",
  basket:"M2 4h20M4 4l3 16h10l3-16M5 5l12 15M19 5 7 20M11 4l8 10M13 4 5 14",
  stats:"M4 20V9h4v11M10 20V4h4v16M16 20V13h4v7",
  shirt:"M4 3l5-2c0 4 6 4 6 0l5 2c-1 3 0 6 2 7l-1 12H3L2 10c2-1 3-4 2-7zM8 9h8M9 12h6l-4 7",
  camera:"M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z"
};
export const icon=(name,size=22)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.right}"/></svg>`;
export const key=s=>`<kbd>${s}</kbd>`;
export const logo=`<div class="brand" aria-label="Courtline 27"><img src="assets/mark.svg" alt=""><strong>COURTLINE<span>27</span></strong></div>`;
export function esc(v){return String(v??"").replace(/[<>&"']/g,k=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"}[k]))}
export const el=id=>document.getElementById(id);
export const pad=n=>String(n).padStart(2,"0");
export const click=(id,txt,cls="",attr="")=>`<button type="button" class="${cls}" data-do="${id}" ${attr}>${txt}</button>`;
export const ico=(id,img,title,more="")=>click(id,icon(img),"ico "+more,`title="${title}" aria-label="${title}"`);
export const go=(id,txt,cls="")=>click(id,`<span>${txt}</span>${icon("next")}`,"go "+cls);
export const nav=(heading,english,tools="")=>`<header class="heading"><div>${ico("back","back","返回")}<h1>${heading}</h1><small>${english}</small></div><div class="tools">${tools}</div></header>`;
export const choice=(label,id,value,buttons,cls="")=>`<div class="choice ${cls}"><span>${label}</span><div>${buttons.map(([v,t])=>click(id+":"+v,t,v===value?"selected":"",`aria-pressed="${v===value}"`)).join("")}</div></div>`;
export const colorVars=t=>`--team:${t.color};--trim:${t.trim}`;
export const percent=(a,b)=>b?Math.round(100*a/b)+"%":"—";
export const money=n=>n?("$"+n.toFixed(2)+"M"):"—";
export const bar=(k,n)=>`<span class="rating"><label>${k}</label><i><b style="width:${Math.max(0,Math.min(100,n))}%"></b></i><strong>${n}</strong></span>`;
export const hint=(k,t)=>`<span class="hint-key">${key(k)}${t}</span>`;
export const platform=!!window.chrome?.webview;
export const phases=["快速比赛","王朝经理","球员档案","训练馆","球员生涯"];
