export interface TitleSuggestion {
  id: string;
  label: string;
  text: string;
  fitScore: string;
  note: string;
}

export interface ScrollScene {
  id: string;
  index: string;
  label: string;
  eyebrow: string;
}

/**
 * Consistent fictional sample song used across every scene of the
 * MuseLab scroll-driven CD player landing page.
 */
export const SAMPLE_SONG = {
  title: 'Midnight Reverie',
  artist: 'Elara',
  artistTag: 'Fictional Artist · Independent Release',
  genre: 'Indie / Dream Pop',
  mood: 'Melancholic, dreamy, atmospheric',
  moodTags: ['Melancholic', 'Dreamy', 'Atmospheric'],
  theme: 'Remembering someone after a relationship has ended.',
  fileName: 'Elara_Midnight_Reverie_Master.wav',
  fileSize: '38.4 MB',
  sampleRate: '48 kHz / 24-bit WAV',
  duration: '03:48',
  bpm: '84 BPM',
  musicalKey: 'F# min',
  takeLabel: 'Take 04 · Final Vocal Master',
  youtubeTitles: [
    {
      id: 'official-mv',
      label: 'Recommended · Official Video',
      text: 'Elara – Midnight Reverie (Official Music Video)',
      fitScore: '96% fit',
      note: 'Est. CTR 6.4% · Fictional preview'
    },
    {
      id: 'story-hook',
      label: 'Emotional Hook · Discovery',
      text: 'Midnight Reverie | A Dream Pop Song About Lost Love',
      fitScore: '92% fit',
      note: 'Est. CTR 5.9% · Fictional preview'
    },
    {
      id: 'official-audio',
      label: 'Minimal · Audio Release',
      text: 'Elara – Midnight Reverie | Official Audio',
      fitScore: '89% fit',
      note: 'Est. CTR 5.1% · Fictional preview'
    }
  ] as TitleSuggestion[],
  youtubeDescription:
    'Some memories never really leave. Midnight Reverie is a dreamy indie-pop journey through late-night thoughts, distant memories and the feeling of missing someone you once knew.\n\nPut on your headphones and get lost in the moment.',
  descriptionMeta: {
    draftStatus: 'YouTube-Ready Draft',
    credits: 'Written & performed by Elara · Mixed in late-night sessions (fictional)',
    fictionalViews: 'Sample projection: ~12.4K first-month impressions (fictional)'
  },
  hashtags: [
    '#MidnightReverie',
    '#Elara',
    '#DreamPop',
    '#IndieMusic',
    '#NewMusic',
    '#OfficialMusicVideo'
  ],
  coverAlt:
    'Original cinematic album artwork for Midnight Reverie by Elara, showing a lone woman standing beneath a warm streetlight on a rain-soaked midnight street.'
} as const;

export const SCROLL_SCENES: ScrollScene[] = [
  { id: 'opening', index: '—', label: 'Opening', eyebrow: 'Introducing MuseLab' },
  { id: 'record', index: '00', label: 'Record', eyebrow: '00 — Record' },
  { id: 'upload', index: '01', label: 'Upload', eyebrow: '01 — Upload' },
  { id: 'titles', index: '02', label: 'Title Ideas', eyebrow: '02 — Title Ideas' },
  { id: 'description', index: '03', label: 'Description', eyebrow: '03 — Description' },
  { id: 'hashtags', index: '04', label: 'Hashtags', eyebrow: '04 — Hashtags' },
  { id: 'reveal', index: '05', label: 'Reveal', eyebrow: '05 — Release Ready' },
  { id: 'cta', index: '06', label: 'Create', eyebrow: 'MuseLab' }
];

/**
 * Deterministic waveform bar heights (0.12 to 1.0) sculpted like a
 * dream-pop song: soft intro, blooming verse, soaring chorus, gentle outro.
 */
export const WAVEFORM_BARS: number[] = Array.from({ length: 68 }, (_, i) => {
  const t = i / 67;
  // Song dynamic envelope
  const intro = t < 0.14 ? 0.22 + (t / 0.14) * 0.28 : 1;
  const verse = t >= 0.14 && t < 0.34 ? 0.5 + 0.16 * Math.sin((t - 0.14) * 32) : 1;
  const chorus1 = t >= 0.34 && t < 0.54 ? 0.88 + 0.12 * Math.sin((t - 0.34) * 40) : 1;
  const bridge = t >= 0.54 && t < 0.66 ? 0.44 + 0.12 * Math.cos((t - 0.54) * 28) : 1;
  const chorus2 = t >= 0.66 && t < 0.86 ? 0.92 + 0.08 * Math.sin((t - 0.66) * 42) : 1;
  const outro = t >= 0.86 ? Math.max(0.14, 0.72 * (1 - (t - 0.86) / 0.14)) : 1;

  const env = intro * verse * chorus1 * bridge * chorus2 * outro;
  const texture =
    0.72 +
    0.18 * Math.sin(i * 1.9 + 0.4) +
    0.12 * Math.cos(i * 3.1 - 0.7) +
    0.06 * Math.sin(i * 7.3);

  return Math.max(0.14, Math.min(1, Number((env * texture).toFixed(3))));
});
