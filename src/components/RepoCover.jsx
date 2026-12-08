import { useEffect, useRef, useState } from "react";
import { readmePreview } from "../data/readmePreview";

const previews = new Map();
async function loadCover(slug) {
  for (const name of ["README.md", "readme.md", "README.rst"]) {
    const base = "https://raw.githubusercontent.com/" + slug + "/HEAD/" + name;
    const response = await fetch(base, {signal:AbortSignal.timeout(6000),referrerPolicy:"no-referrer"});
    if (response.status === 404) continue;
    if (!response.ok) break;
    return readmePreview(await response.text(), base);
  }
}

export function RepoCover({ item }) {
  const ref = useRef(null);
  const [image,setImage] = useState(null);
  useEffect(() => {
    let active = true;
    const slug = new URL(item.url).pathname.slice(1).replace(/\/$/,"");
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      if (!previews.has(slug)) previews.set(slug, loadCover(slug).catch(() => undefined));
      previews.get(slug).then(src => { if (active) setImage(src); });
    },{rootMargin:"220px"});
    observer.observe(ref.current);
    return () => { active = false; observer.disconnect(); };
  },[item.url]);
  return <a ref={ref} className="repo-cover" href={item.url} target="_blank" rel="noreferrer" aria-label={item.title + " 저장소 열기"}>
    {image ? <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer"
      onLoad={e=>{if (e.currentTarget.naturalWidth < 120 || e.currentTarget.naturalHeight < 50) setImage(null);}}
      onError={()=>setImage(null)} /> : <span aria-hidden="true">{item.title.split("/").at(-1).slice(0,2).toUpperCase()}</span>}
  </a>;
}
