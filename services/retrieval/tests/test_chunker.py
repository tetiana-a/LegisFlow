def by_id(chunks):
    return {c.id: c for c in chunks}


def test_cz_paragraphs_keep_section_number_and_path(cz_chunks):
    chunks = by_id(cz_chunks)
    c = chunks["cz-test:§ 35(1)"]
    assert c.section == "§ 35"
    assert c.paragraph == "1"
    assert c.heading == "Zkušební doba"
    assert c.path == ["ČÁST PRVNÍ OBECNÁ USTANOVENÍ", "HLAVA II ZKUŠEBNÍ DOBA"]
    assert c.text.startswith("Zkušební doba nesmí být delší než 3 měsíce")
    assert c.url == "https://example.test/cz#p35"


def test_cz_continuation_lines_join_their_paragraph(cz_chunks):
    assert by_id(cz_chunks)["cz-test:§ 1(2)"].text == "Zákon se vztahuje na všechny testy a jejich výsledky."


def test_cz_section_without_paragraphs_is_one_chunk(cz_chunks):
    chunks = by_id(cz_chunks)
    assert chunks["cz-test:§ 52"].text.startswith("Zaměstnavatel může dát")
    assert "b) přemísťuje-li se zaměstnavatel." in chunks["cz-test:§ 52"].text
    assert chunks["cz-test:§ 52"].path == ["ČÁST DRUHÁ SKONČENÍ"]  # new part resets HLAVA


def test_cz_letter_suffix_sections(cz_chunks):
    c = by_id(cz_chunks)["cz-test:§ 35a"]
    assert c.section == "§ 35a" and c.paragraph is None and c.heading is None


def test_cz_preamble_is_skipped(cz_chunks):
    assert all("SYNTHETIC" not in c.text and "ze dne" not in c.text for c in cz_chunks)
    assert [c.id for c in cz_chunks][0] == "cz-test:§ 1(1)"


def test_eu_articles_paragraphs_and_points(eu_chunks):
    chunks = by_id(eu_chunks)
    c = chunks["eu-test:Article 6(1)"]
    assert c.heading == "Lawfulness of processing"
    assert c.path == ["CHAPTER II Principles", "Section 1 Lawfulness"]
    assert "(a) the data subject has given consent;" in c.text
    assert "(b) processing is necessary for a contract." in c.text
    assert chunks["eu-test:Article 6(2)"].text == "Member States may maintain more specific provisions."


def test_eu_recitals_are_not_chunks(eu_chunks):
    assert not any("Recitals" in c.text for c in eu_chunks)
    assert {c.section for c in eu_chunks} == {"Article 1", "Article 6", "Article 17"}


def test_every_chunk_has_a_section_and_unique_id(cz_chunks, eu_chunks):
    all_chunks = cz_chunks + eu_chunks
    assert all(c.section for c in all_chunks)
    assert len({c.id for c in all_chunks}) == len(all_chunks)
