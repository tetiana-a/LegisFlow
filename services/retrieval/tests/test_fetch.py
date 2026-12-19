from retrieval.chunker import chunk_law
from retrieval.fetch import render_esbirka, render_oj_xhtml

T = "https://opendata.eselpoint.gov.cz/esel-esb/cis-esb-typ-fragmentu/položka/"


def row(h, typ, text):
    return {"h": h, "typ": T + typ, "text": text}


# Shuffled on purpose: the endpoint returns fragments in no particular order.
ESBIRKA_ROWS = [
    row("/2/1/2/3/1/", "Odstavec_Dc", "<var>(1)</var> Zkušební doba nesmí být delší než"),
    row("/2/1/", "Cast", "<var>ČÁST PRVNÍ</var>"),
    row("/2/1/2/3/1/1/", "Pismeno_Lb", "<var>a)</var> 4 měsíce,"),
    row("/2/1/1/", "Nadpis_pod", "OBECNÁ USTANOVENÍ"),
    row("/2/1/2/", "Hlava", "<var>HLAVA II</var>"),
    row("/2/1/2/1/", "Nadpis_pod", "VZNIK"),
    row("/2/1/2/2/", "Nadpis_nad", "Společná ustanovení"),
    row("/2/1/2/3/", "Paragraf", "<var>§ 35</var>"),
    row("/2/1/2/3/1/2/", "Pokracovani_Text", "a to písemně.<a href='#'><sup>6</sup>)</a>"),
    row("/2/1/2/10/", "Paragraf", "<var>§ 36</var>"),
    row("/2/1/2/10/1/", "Nadpis_pod", "Doba trvání"),
    row("/2/1/2/10/2/", "Odstavec_Dc", "Pracovní poměr trvá &quot;neurčitě&quot;."),
]


def test_esbirka_fragments_render_in_hierarchy_order():
    text = render_esbirka(ESBIRKA_ROWS)
    assert text.splitlines()[:6] == [
        "ČÁST PRVNÍ",
        "OBECNÁ USTANOVENÍ",
        "HLAVA II",
        "VZNIK",
        "§ 35",
        "Společná ustanovení",  # group heading goes under the next section that has none
    ]
    assert "<" not in text and "6)" not in text  # tags and footnote markers stripped


def test_esbirka_render_chunks_with_cz_layout():
    chunks = {
        c.id: c for c in chunk_law(render_esbirka(ESBIRKA_ROWS), source_id="cz", layout="cz_statute", url="u")
    }
    c = chunks["cz:§ 35(1)"]
    assert c.heading == "Společná ustanovení"
    assert c.path == ["ČÁST PRVNÍ OBECNÁ USTANOVENÍ", "HLAVA II VZNIK"]
    assert c.text == "Zkušební doba nesmí být delší než a) 4 měsíce, a to písemně."
    assert chunks["cz:§ 36"].heading == "Doba trvání"
    assert chunks["cz:§ 36"].text == 'Pracovní poměr trvá "neurčitě".'


OJ_XHTML = """<html><body>
<p class="oj-normal">(1) A recital.</p>
<p class="oj-ti-section-1">CHAPTER II</p><p class="oj-ti-section-2">Principles</p>
<p class="oj-ti-art">Article 6</p><p class="oj-sti-art">Lawfulness of processing</p>
<p class="oj-normal">1.\u00a0\u00a0 Processing shall be lawful only if:<span class="oj-note-tag">(1)</span>
</p>
<table><tr><td><p class="oj-normal">(a)</p></td><td><p class="oj-normal">consent;</p></td></tr></table>
<p class="oj-normal">2.   Member States may maintain provisions.</p>
<p class="oj-note">(1) OJ L 281, 23.11.1995.</p>
<p class="oj-final">This Regulation shall be binding in its entirety.</p>
<p class="oj-signatory">For the European Parliament</p>
</body></html>"""


def test_oj_xhtml_points_join_and_tail_is_dropped():
    lines = render_oj_xhtml(OJ_XHTML).splitlines()
    assert "(a) consent;" in lines
    assert lines[-1] == "2. Member States may maintain provisions."
    assert not any("OJ L" in line or "binding" in line for line in lines)
    assert lines[3] == "Article 6"


def test_oj_render_chunks_with_eu_layout():
    chunks = {
        c.id: c for c in chunk_law(render_oj_xhtml(OJ_XHTML), source_id="eu", layout="eu_regulation", url="u")
    }
    assert set(chunks) == {"eu:Article 6(1)", "eu:Article 6(2)"}
    assert chunks["eu:Article 6(1)"].text == "Processing shall be lawful only if: (a) consent;"
    assert chunks["eu:Article 6(1)"].path == ["CHAPTER II Principles"]
