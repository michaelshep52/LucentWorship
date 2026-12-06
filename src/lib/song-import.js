const SECTION_NAME_MAP = {
  verse: "verse",
  chorus: "chorus",
  bridge: "bridge",
  tag: "tag",
  intro: "intro",
  outro: "outro",
  interlude: "interlude",
  "pre-chorus": "pre-chorus",
  prechorus: "pre-chorus",
};

const SECTION_HEADER_REGEX = /^(?:\[[ \t]{0,8})?(verse|chorus|bridge|tag|intro|outro|interlude|pre-chorus|prechorus)(?:[ \t]{0,8}([0-9]{1,3}|[a-z]))?(?:[ \t]{0,8}\])?(?:[ \t]{0,8}:)?(?:[ \t]{0,8}(\([^()\r\n]{0,60}\)|\|[^\r\n]{0,100}))?$/i;
const CHORD_TOKEN_REGEX = /^[A-G](?:#|b|♯|♭)?(?:maj|min|m|sus|add|dim|aug|no|Δ|ø|°|\+|-)?(?:[0-9]{1,2})?(?:(?:sus|add|no|[#b])[0-9]{1,2})*(?:\([^()\s]{1,16}\))?(?:\/[0-9]{1,2})?(?:\/[A-G](?:#|b|♯|♭)?)?$/i;

function normalizeText(text) {
  return text.replace(/\r/g, "").replace(/\u00a0/g, " ").replace(/^(?:[ \t]*\n)+/, '').trimEnd();
}

function titleFromFileName(fileName) {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanupSectionLyrics(text) {
  return text
    .replace(/^(?:[ \t]*\n)+/, "").trimEnd();
}

function isChordToken(token) {
  let cleaned = token.replace(/^[\[{'"`]+|[\]}",.:;!?'"`]+$/g, "");
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) cleaned = cleaned.slice(1, -1);
  if (!cleaned || cleaned.length > 64) return false;
  if (/^N\.?C\.?$/i.test(cleaned)) return true;
  return CHORD_TOKEN_REGEX.test(cleaned);
}

function isChordLine(line) {
  const tokens = line.replace(/\|:?|:\|/g, ' ').split(/\s+/).filter(Boolean).filter(token => !/^\(?x\d+\)?$/i.test(token));
  if (tokens.length === 0) return false;
  return tokens.every(isChordToken);
}

function stripInlineChordMarkers(line) {
  return line
    .replace(/\[([^\[\]\r\n]{1,64})\]/g, (match, chord) => (isChordToken(chord.trim()) ? "" : match))
    .replace(/\(([A-G][^()\r\n]{0,63})\)/gi, (match, chord) => (isChordToken(chord.trim()) ? "" : match))
    .replace(/\s{2,}/g, " ")
    .trimEnd();
}

export function stripChordsFromLyrics(text) {
  return cleanupSectionLyrics(
    text
      .split("\n")
      .map(line => line.replace(/\{[^{}\r\n]{0,2000}\}/g, ''))
      .filter((line) => !isChordLine(line.trim()))
      .map((line) => stripInlineChordMarkers(line))
      .join("\n")
  );
}

function parseMetadataLine(line, metadata) {
  const match = line.match(/^(title|artist|author|key|tempo|bpm|ccli|ccli number|tags)\s*:\s*(.+)$/i);
  if (!match) return false;

  const [, rawKey, rawValue] = match;
  const value = rawValue.trim();
  const key = rawKey.toLowerCase();

  if (key === "title") metadata.title = value;
  if (key === "artist" || key === "author") metadata.artist = value;
  if (key === "key") metadata.key = value;
  if (key === "tempo" || key === "bpm") metadata.tempo = Number(value) || undefined;
  if (key === "ccli" || key === "ccli number") metadata.ccli_number = value;
  if (key === "tags") metadata.tags = value.split(",").map((tag) => tag.trim()).filter(Boolean);

  return true;
}

function parseSectionHeader(line) {
  if(line.length>200)return null;
  const match = line.match(SECTION_HEADER_REGEX);
  if (!match) return null;

  const [, rawType, suffix, annotation] = match;
  const type = SECTION_NAME_MAP[rawType.toLowerCase()];
  if (!type) return null;

  return {
    type,
    suffix: suffix || "",
    ...(annotation?{label:line}:{}),
  };
}

function sectionLabel(type, suffix, counts) {
  if (type === "verse") {
    if (suffix) {
      if (/^\d+$/.test(suffix)) counts.verse = Math.max(counts.verse, Number(suffix));
      return `Verse ${suffix.toUpperCase()}`;
    }
    counts.verse += 1;
    return `Verse ${counts.verse}`;
  }

  if (suffix) {
    return `${type.charAt(0).toUpperCase() + type.slice(1)} ${suffix.toUpperCase()}`;
  }

  return type.charAt(0).toUpperCase() + type.slice(1);
}

function buildSections(rawSections) {
  const counts = { verse: 0 };

  return rawSections
    .map((section) => {
      const lyricsWithChords = cleanupSectionLyrics(section.lyrics);
      const lyrics = stripChordsFromLyrics(lyricsWithChords);

      if (!lyricsWithChords) return null;

      return {
        type: section.type,
        label: section.label || sectionLabel(section.type, section.suffix, counts),
        lyrics,
        lyricsWithChords,
      };
    })
    .filter(Boolean);
}

export function parseSongContent(text, fileName = "Imported Song.txt") {
  const normalized = normalizeText(text).replace(/\{(title|t|artist|subtitle|st|key|tempo):([^{}\r\n]{1,400})\}/gi, (_all, key, value) => `${({ t: 'Title', st: 'Artist', subtitle: 'Artist' })[key.toLowerCase()] || key}: ${value.trim()}`)
    .replace(/\{(?:start_of_chorus|soc)\}/gi, 'Chorus').replace(/\{(?:start_of_verse|sov)(?::([^{}\r\n]{1,200}))?\}/gi, (_all, label) => label?.trim() || 'Verse')
    .replace(/\{(?:end_of_chorus|eoc|end_of_verse|eov)\}/gi, '');
  const lines = normalized.split("\n");
  const metadata = { tags: [] };
  const rawSections = [];
  let currentSection = null;
  let titleCaptured = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      if (currentSection) currentSection.lyrics.push("");
      continue;
    }

    if (!currentSection && parseMetadataLine(line, metadata)) {
      if (metadata.title) titleCaptured = true;
      continue;
    }

    const sectionHeader = parseSectionHeader(line);

    if (!titleCaptured && !currentSection && !sectionHeader && !isChordLine(line)) {
      metadata.title = metadata.title || line;
      titleCaptured = true;
      continue;
    }

    if (sectionHeader) {
      currentSection = {
        type: sectionHeader.type,
        suffix: sectionHeader.suffix,
        label: sectionHeader.label,
        lyrics: [],
      };
      rawSections.push(currentSection);
      continue;
    }

    if (!currentSection) {
      currentSection = {
        type: "verse",
        suffix: "",
        lyrics: [],
      };
      rawSections.push(currentSection);
    }

    currentSection.lyrics.push(rawLine);
  }

  const sections = buildSections(
    rawSections.map((section) => ({
      ...section,
      lyrics: section.lyrics.join("\n"),
    }))
  );

  const lyricSections = sections.map(({ lyricsWithChords: _drop, ...section }) => section);
  const musicianSections = sections.map(({ lyricsWithChords, ...section }) => ({
    ...section,
    lyrics: lyricsWithChords,
  }));

  return {
    title: metadata.title || titleFromFileName(fileName),
    artist: metadata.artist || "",
    key: metadata.key || "",
    tempo: metadata.tempo,
    ccli_number: metadata.ccli_number || "",
    tags: metadata.tags || [],
    sections: lyricSections,
    musicianSections,
  };
}

export async function parseSongFile(file) {
  const lowerName = file.name.toLowerCase();
  let text = "";

  if (lowerName.endsWith(".docx")) {
    const { inspectOfficeSongFile } = await import('./office-song-import.js');
    return (await inspectOfficeSongFile(file)).song;
  } else {
    text = await file.text();
  }

  return parseSongContent(text, file.name);
}

function extractGoogleDocId(url) {
  const match = url.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] || null;
}

export async function parseGoogleDoc(url) {
  if (!extractGoogleDocId(url)) throw new Error('Invalid Google Docs link.');
  throw new Error('Private Google selection is not configured. In Google Docs, choose File → Download → Microsoft Word (.docx), then import the file in Songs. You do not need to change sharing permissions.');
}
