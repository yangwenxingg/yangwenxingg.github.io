"""Refresh the site news snapshot from the publishers' RSS feeds."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

SOURCES = {
    "少数派": "https://sspai.com/feed",
    "GitHub Blog": "https://github.blog/feed/",
    "Hacker News": "https://hnrss.org/frontpage",
}
OUTPUT = Path("site/content/news.json")


def fetch_source(source):
    name, url = source
    try:
        request = Request(url, headers={"User-Agent": "Personal Homepage RSS Reader/1.0"})
        with urlopen(request, timeout=12) as response:
            feed = ET.fromstring(response.read(2_000_000))

        results = []
        for entry in feed.findall("./channel/item"):
            title = unescape((entry.findtext("title") or "").strip())
            link = (entry.findtext("link") or "").strip()
            raw_date = entry.findtext("pubDate")
            if not title or urlsplit(link).scheme != "https" or not raw_date:
                continue
            try:
                published = parsedate_to_datetime(raw_date).astimezone(timezone.utc)
            except (OverflowError, TypeError, ValueError):
                continue
            if published > datetime.now(timezone.utc):
                continue
            results.append({
                "title": title,
                "url": link,
                "source": name,
                "date": published.isoformat(),
            })
        return name, results[:12]
    except (ET.ParseError, OSError, ValueError) as error:
        print(f"{name}: {error}")
        return name, []


def main():
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {"sources": {}}
    sources = previous["sources"]
    with ThreadPoolExecutor() as pool:
        for name, results in pool.map(fetch_source, SOURCES.items()):
            if results:
                sources[name] = {
                    "updated": datetime.now(timezone.utc).isoformat(),
                    "items": results,
                }
    OUTPUT.write_text(json.dumps({"sources": sources}, ensure_ascii=False, indent=2) + "\n")
    print("RSS sources available:", ", ".join(sources))


if __name__ == "__main__":
    main()
