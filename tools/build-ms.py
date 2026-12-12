"""Build the Bahasa Malaysia pages in /ms/ from the English pages.

Run after any change to the English pages:  python3 tools/build-ms.py
Text comes from tools/ms.json (exact English string -> Malay). Headings with an
italic accent word and the big stage headlines are translated whole below, because
Malay word order differs. Anything not translated is listed at the end.
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.vinayakbhardwaj.com"
PAGES = {  # English file -> clean URL path
    "index.html": "/",
    "about.html": "/about",
    "projects.html": "/projects",
    "ai-automation-kuala-lumpur.html": "/ai-automation-kuala-lumpur",
    "web-design-kuala-lumpur.html": "/web-design-kuala-lumpur",
}
T = json.loads((ROOT / "tools/ms.json").read_text(encoding="utf-8"))
S = lambda w: f'<span class="ev-serif">{w}</span>'

# Section headings: plain English text -> Malay inner HTML
HEADINGS = {
    "Selected work": f"Kerja {S('pilihan')}",
    "What I make": f"Apa yang saya {S('buat')}",
    "Play 12 Taneh": f"{S('Main')} 12 Taneh",
    "One loop for everything I make": f"Satu kitaran untuk {S('semua')} yang saya buat",
    "Recent episodes": f"Episod {S('terkini')}",
    "Questions people ask": f"Soalan yang orang {S('tanya')}",
    "Tell me what keeps breaking.": f"Beritahu saya apa yang selalu {S('bermasalah.')}",
    "What I'm building now": f"Apa yang saya bina {S('sekarang')}",
    "Engineering background": f"Latar belakang {S('kejuruteraan')}",
    "How I work": f"Cara saya {S('bekerja')}",
    "Have a process that keeps breaking?": f"Ada proses yang selalu {S('bermasalah?')}",
    "Want something like this for your business?": f"Mahu sesuatu seperti ini untuk {S('perniagaan anda?')}",
    "Processes worth automating first": f"Proses yang patut diautomasikan {S('dahulu')}",
    "How a project runs": f"Bagaimana projek {S('berjalan')}",
    "Questions about AI automation": f"Soalan tentang {S('automasi AI')}",
    "This site is the sample": f"Laman ini ialah {S('contohnya')}",
    "What every site gets": f"Apa yang setiap laman {S('dapat')}",
    "How a website project runs": f"Bagaimana projek laman web {S('berjalan')}",
    "Questions about websites": f"Soalan tentang {S('laman web')}",
    "Need a site that brings in enquiries?": f"Perlukan laman web yang membawa {S('pertanyaan?')}",
}

# Stage headlines: (big back word, hidden prefix, front words with the serif word marked *)
STAGES = {
    "index.html": ("Dibina,", "Dibina, ", ["bukan", "sekadar", "*direka."]),
    "about.html": ("Vinayak", "Vinayak. ", ["Saya", "buat", "sesuatu", "yang", "orang", "*guna."]),
    "projects.html": ("Kerja.", "Kerja. ", ["Tujuh", "projek.", "Hasil", "*didokumenkan."]),
    "ai-automation-kuala-lumpur.html": ("Automasi.", "Automasi. ", ["Automasi", "AI", "dengan", "*langkah", "*pemeriksaan."]),
    "web-design-kuala-lumpur.html": ("Laman", "Laman web ", ["Laman", "web", "yang", "pantas", "dan", "*mudah", "*ditemui."]),
}


def plain(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def ms_url(path):
    return "/ms/" if path == "/" else "/ms" + path


def hreflang_block(path):
    en, ms = SITE + path, SITE + ms_url(path)
    return (f'<link rel="alternate" hreflang="en" href="{en}">\n'
            f'    <link rel="alternate" hreflang="ms" href="{ms}">\n'
            f'    <link rel="alternate" hreflang="x-default" href="{en}">')


def add_hreflang(s, path):
    s = re.sub(r'\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">', "", s)
    return re.sub(r'(<link rel="canonical" href="[^"]*">)', lambda m: m.group(1) + "\n    " + hreflang_block(path), s, count=1)


def add_switch(s, target, label, lang, name):
    s = re.sub(r'\s*<a class="ev-lang"[^>]*>[^<]*</a>', "", s)
    link = f'<a class="ev-lang" href="{target}" hreflang="{lang}" lang="{lang}" aria-label="{name}">{label}</a>'
    s = s.replace('<a class="ev-desk-cta"', link + '\n                    <a class="ev-desk-cta"', 1)
    s = s.replace('<div class="mobile-meta-text">', link + '\n                <div class="mobile-meta-text">', 1)
    return s


def translate_text(s, missing):
    head, body = s.split("<body", 1)
    parts = re.split(r"(<script\b.*?</script>|<style\b.*?</style>)", body, flags=re.S)

    def node(m):
        raw = m.group(1)
        core = html.unescape(raw.strip())
        if not core or not re.search(r"[A-Za-z]{2}", core):
            return m.group(0)
        if core in T:
            lead = raw[: len(raw) - len(raw.lstrip())]
            trail = raw[len(raw.rstrip()):]
            return ">" + lead + html.escape(T[core], quote=False) + trail + "<"
        missing.add(core)
        return m.group(0)

    for i in range(0, len(parts), 2):
        parts[i] = re.sub(r">([^<>]+)<", node, parts[i])
    body = "".join(parts)

    def attr(m):
        v = html.unescape(m.group(2))
        if v in T:
            return f'{m.group(1)}="{html.escape(T[v])}"'
        if re.search(r"[A-Za-z]{3} [A-Za-z]", v):
            missing.add(v)
        return m.group(0)

    body = re.sub(r'\b(alt|aria-label|title|placeholder|data-steps|data-done)="([^"]*)"', attr, body)
    title = re.search(r"<title>(.*?)</title>", head)
    if title and html.unescape(title.group(1)) in T:
        head = head.replace(title.group(0), f"<title>{html.escape(T[html.unescape(title.group(1))], quote=False)}</title>")
    for key in ("description", "og:description", "twitter:description", "og:title", "twitter:title", "og:image:alt", "twitter:image:alt"):
        def meta(m):
            v = html.unescape(m.group(2))
            return f'{m.group(1)}{html.escape(T[v])}"' if v in T else m.group(0)
        head = re.sub(rf'(<meta (?:name|property)="{re.escape(key)}" content=")([^"]*)"', meta, head)
    return head + "<body" + body


def build(name, path):
    s = (ROOT / name).read_text(encoding="utf-8")
    missing = set()
    s = re.sub(r'<html lang="en[^"]*"', '<html lang="ms-MY"', s, count=1)

    back, hidden, words = STAGES[name]
    chars = "".join(f'<span class="ev-char" style="--i:{i}">{html.escape(c)}</span>' for i, c in enumerate(back))
    s = re.sub(r'(<span class="ev-stage-back" aria-hidden="true">).*?(</span></span>\s*<span class="ev-stage-front">)',
               lambda m: m.group(1) + chars + "</span>\n                " + '<span class="ev-stage-front">', s, count=1, flags=re.S)
    s = re.sub(r'style="--len:\d+"', f'style="--len:{len(back)}"', s, count=1)
    front, j = [], 0
    for w in words:
        serif = w.startswith("*")
        w = w.lstrip("*")
        inner = S(w) if serif else w
        front.append(f'<span class="ev-word" style="--i:{j}">{inner}</span>')
        j += 1
    s = re.sub(r'(<span class="ev-stage-front">).*?(</span>\s*</h1>)',
               lambda m: m.group(1) + f'<span class="visually-hidden">{hidden}</span>' + " ".join(front) + m.group(2), s, count=1, flags=re.S)

    def h2(m):
        key = plain(m.group(2))
        return m.group(1) + HEADINGS[key] + m.group(3) if key in HEADINGS else m.group(0)
    s = re.sub(r"(<h2\b[^>]*>)(.*?)(</h2>)", h2, s, flags=re.S)

    s = translate_text(s, missing)

    # Structured data stays on the English page; the Malay page states its language and points back
    ld = {"@context": "https://schema.org", "@type": "WebPage", "url": SITE + ms_url(path), "inLanguage": "ms",
          "name": plain(re.search(r"<title>(.*?)</title>", s).group(1)),
          "about": {"@id": SITE + "/#person"}, "isPartOf": {"@id": SITE + "/#website"},
          "translationOfWork": {"@id": SITE + path}}
    s = re.sub(r'<script type="application/ld\+json">.*?</script>',
               '<script type="application/ld+json">\n' + json.dumps(ld, indent=2, ensure_ascii=False) + "\n    </script>", s, count=1, flags=re.S)

    # Addresses: this page and its siblings live under /ms/; assets stay at the root
    s = re.sub(r'(<link rel="canonical" href=")[^"]*(")', lambda m: m.group(1) + SITE + ms_url(path) + m.group(2), s, count=1)
    s = re.sub(r'(<meta property="og:url" content=")[^"]*(")', lambda m: m.group(1) + SITE + ms_url(path) + m.group(2), s, count=1)
    s = s.replace('<meta property="og:locale" content="en_MY">', '<meta property="og:locale" content="ms_MY">')
    for en_path in PAGES.values():
        if en_path == "/":
            s = re.sub(r'href="/(#[^"]*)?"', lambda m: f'href="/ms/{m.group(1) or ""}"', s)
        else:
            s = re.sub(rf'href="{re.escape(en_path)}(#[^"]*)?"', lambda m, p=en_path: f'href="/ms{p}{m.group(1) or ""}"', s)
    s = re.sub(r'(\b(?:src|href|srcset|imagesrcset)=")((?:assets|css|js)/)', r"\1/\2", s)
    s = re.sub(r'(, )((?:assets)/)', r"\1/\2", s)
    s = re.sub(r"url\((assets/)", r"url(/\1", s)
    s = re.sub(r'href="(site\.webmanifest|favicon)', r'href="/\1', s)

    s = add_hreflang(s, path)
    s = add_switch(s, path, "EN", "en", "Read this page in English")
    out = ROOT / "ms" / ("index.html" if name == "index.html" else name)
    out.parent.mkdir(exist_ok=True)
    out.write_text(s, encoding="utf-8")
    return missing


def main():
    left = {}
    for name, path in PAGES.items():
        en = (ROOT / name).read_text(encoding="utf-8")
        en = add_hreflang(en, path)
        en = add_switch(en, ms_url(path), "BM", "ms", "Baca halaman ini dalam Bahasa Malaysia")
        (ROOT / name).write_text(en, encoding="utf-8")
        for m in build(name, path):
            left.setdefault(m, name)
    keep = re.compile(r"^(https?://|[\w.+-]+@[\w.-]+$|index|width=|black-|MY-|en_|ms_|summary|website|profile|yes$)")
    shown = sorted(k for k in left if not keep.search(k))
    print(f"built {len(PAGES)} pages in /ms/; {len(shown)} strings left in English")
    for k in shown:
        print(f"  [{left[k]}] {k[:110]}")


if __name__ == "__main__":
    sys.exit(main())
