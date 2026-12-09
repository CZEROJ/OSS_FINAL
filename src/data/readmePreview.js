export function readmePreview(markdown, base) {
  const source = markdown.replace(/```[\s\S]*?```|<!--[\s\S]*?-->/g, "");
  const candidates = [];
  for (const match of source.matchAll(/<img\b[^>]*>|!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))/gi)) {
    const tag = match[0];
    const path = match[2] || match[3] || tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!path || /shields\.io|badge|codecov|img\.shields|\/workflows\/|\.svg(?:[?#]|$)|favicon|emoji/i.test(path)) continue;
    const width = tag.match(/\bwidth=["']?(\d+)(?![\d%])/i)?.[1];
    if (width && Number(width) < 128) continue;
    try {
      const url = new URL(path.replaceAll("&amp;", "&"), base);
      if (url.protocol !== "https:") continue;
      if (url.hostname === "github.com" && url.pathname.includes("/blob/")) {
        url.hostname = "raw.githubusercontent.com";
        url.pathname = url.pathname.replace("/blob/", "/");
      }
      candidates.push({url:url.href, preferred:/screenshot|preview|banner|demo|cover|hero/i.test(tag)});
    } catch { /* Skip malformed README links. */ }
  }
  return (candidates.find(item => item.preferred) || candidates[0])?.url;
}
