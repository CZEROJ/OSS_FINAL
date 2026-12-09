import { XMLParser } from "fast-xml-parser";

const cache = new Map();
export default async function trends(req,res) {
  const params = new URL(req.url,"http://localhost").searchParams;
  const news = params.get("view") === "news";
  const lang = params.get("lang") || "";
  res.setHeader("Content-Type","application/json; charset=utf-8");
  if (!["","JavaScript","TypeScript","Python","Java"].includes(lang)) {
    res.statusCode = 400; return res.end(JSON.stringify({error:"지원하지 않는 언어예요."}));
  }
  const key = news ? "news" : "repos:" + lang;
  const cached = cache.get(key);
  if (cached?.until > Date.now()) return res.end(cached.body);
  try {
    const since = new Date(Date.now()-30*86400000).toISOString().slice(0,10);
    const query = new URLSearchParams({ q:"created:>=" + since + " fork:false" + (lang ? " language:" + lang : ""), sort:"stars", order:"desc", per_page:"10" });
    const response = await fetch(news ? "https://github.blog/changelog/feed/" : "https://api.github.com/search/repositories?" + query,
      {headers:{"User-Agent":"Twodolist"}, signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error();
    let items;
    if (news) {
      const feed = new XMLParser().parse(await response.text());
      items = [].concat(feed.rss.channel.item || []).slice(0,20).map(item => {
        const summary = String(item.description || "").split(/<p[^>]*>The post /i)[0]
          .replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim();
        return {url:item.link,title:item.title,meta:String(item.pubDate).slice(0,16),description:summary};
      });
    } else {
      items = (await response.json()).items.map(repo => ({url:repo.html_url,title:repo.full_name,description:repo.description,meta:[repo.language,"★ "+repo.stargazers_count.toLocaleString("en-US")].filter(Boolean).join(" · ")}));
    }
    const body = JSON.stringify(items.filter(item => /^https:\/\//.test(item.url)));
    cache.set(key,{body,until:Date.now()+600000}); res.end(body);
  } catch {
    if (cached) return res.end(cached.body);
    res.statusCode=502; res.end(JSON.stringify({error:"GitHub 소식을 불러오지 못했어요."}));
  }
}
