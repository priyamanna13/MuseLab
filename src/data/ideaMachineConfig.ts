import catMusic from '../assets/idea-machine/cat-music.webp';
import catMusicVideo from '../assets/idea-machine/cat-music-video.webp';
import catShortFilm from '../assets/idea-machine/cat-short-film.webp';
import moodDreamy from '../assets/idea-machine/mood-dreamy.webp';
import moodMelancholic from '../assets/idea-machine/mood-melancholic.webp';
import moodEnergetic from '../assets/idea-machine/mood-energetic.webp';
import moodMysterious from '../assets/idea-machine/mood-mysterious.webp';
import moodNostalgic from '../assets/idea-machine/mood-nostalgic.webp';
import moodUplifting from '../assets/idea-machine/mood-uplifting.webp';
import moodRomantic from '../assets/idea-machine/mood-romantic.webp';
import moodDark from '../assets/idea-machine/mood-dark.webp';
import moodPeaceful from '../assets/idea-machine/mood-peaceful.webp';

import type {
  AudienceOption,
  CategoryOption,
  CreativeDirectionOption,
  GenreOption,
  MoodOption,
  ProjectCategory
} from '../types/ideaMachine';

export const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    id: 'music',
    label: 'Music',
    subtitle: 'Singles, EPs, albums and audio releases',
    image: catMusic,
    alt: 'Analog vinyl record grooves and vintage condenser microphone lit by a warm shaft of light.'
  },
  {
    id: 'music-video',
    label: 'Music Video',
    subtitle: 'Visualizers, narrative videos and live sessions',
    image: catMusicVideo,
    alt: 'Lone performer silhouette illuminated by hazy warm backlight on a dark soundstage.'
  },
  {
    id: 'short-film',
    label: 'Short Film',
    subtitle: 'Narrative cinema, essays and atmospheric shorts',
    image: catShortFilm,
    alt: 'Rain droplets on a dark car window at night with glowing soft streetlights.'
  }
];

export const GENRES_BY_CATEGORY: Record<ProjectCategory, GenreOption[]> = {
  music: [
    { id: 'indie', label: 'Indie' },
    { id: 'pop', label: 'Pop' },
    { id: 'hip-hop', label: 'Hip-hop' },
    { id: 'rock', label: 'Rock' },
    { id: 'electronic', label: 'Electronic' },
    { id: 'classical', label: 'Classical' },
    { id: 'r-and-b', label: 'R&B' },
    { id: 'folk', label: 'Folk' },
    { id: 'jazz', label: 'Jazz' },
    { id: 'ambient', label: 'Ambient' }
  ],
  'music-video': [
    { id: 'pop', label: 'Pop' },
    { id: 'indie', label: 'Indie' },
    { id: 'hip-hop', label: 'Hip-hop' },
    { id: 'electronic', label: 'Electronic' },
    { id: 'rock', label: 'Rock' },
    { id: 'cinematic', label: 'Cinematic' },
    { id: 'performance', label: 'Performance' },
    { id: 'abstract', label: 'Abstract' },
    { id: 'lo-fi', label: 'Lo-Fi' }
  ],
  'short-film': [
    { id: 'drama', label: 'Drama' },
    { id: 'romance', label: 'Romance' },
    { id: 'thriller', label: 'Thriller' },
    { id: 'horror', label: 'Horror' },
    { id: 'comedy', label: 'Comedy' },
    { id: 'documentary', label: 'Documentary' },
    { id: 'sci-fi', label: 'Sci-fi' },
    { id: 'experimental', label: 'Experimental' },
    { id: 'coming-of-age', label: 'Coming of Age' }
  ]
};

export const MOOD_OPTIONS: MoodOption[] = [
  {
    id: 'dreamy',
    label: 'Dreamy',
    tone: 'Soft · Ethereal',
    accentTint: 'rgba(168, 184, 206, 0.55)',
    image: moodDreamy,
    alt: 'Soft-focus moonlight filtering through translucent silk curtains in mist.'
  },
  {
    id: 'melancholic',
    label: 'Melancholic',
    tone: 'Reflective · Blue',
    accentTint: 'rgba(126, 146, 168, 0.55)',
    image: moodMelancholic,
    alt: 'Empty rain-slicked city street at night reflecting dim streetlamps.'
  },
  {
    id: 'energetic',
    label: 'Energetic',
    tone: 'Warm · Kinetic',
    accentTint: 'rgba(218, 164, 108, 0.58)',
    image: moodEnergetic,
    alt: 'Long-exposure warm stage light trails sweeping diagonally through dark air.'
  },
  {
    id: 'mysterious',
    label: 'Mysterious',
    tone: 'Veiled · Quiet',
    accentTint: 'rgba(148, 158, 166, 0.5)',
    image: moodMysterious,
    alt: 'Dim misty corridor with a narrow vertical sliver of warm light from a ajar door.'
  },
  {
    id: 'nostalgic',
    label: 'Nostalgic',
    tone: 'Sepia · Analog',
    accentTint: 'rgba(202, 172, 128, 0.58)',
    image: moodNostalgic,
    alt: 'Golden afternoon sunlight across vintage cassette tapes beside a window.'
  },
  {
    id: 'uplifting',
    label: 'Uplifting',
    tone: 'Horizon · Dawn',
    accentTint: 'rgba(228, 198, 148, 0.58)',
    image: moodUplifting,
    alt: 'Warm dawn light piercing layered clouds above quiet mountain ridges.'
  },
  {
    id: 'romantic',
    label: 'Romantic',
    tone: 'Candlelight · Intimate',
    accentTint: 'rgba(196, 144, 142, 0.52)',
    image: moodRomantic,
    alt: 'Soft candlelight bokeh behind sheer dark curtains on a quiet table.'
  },
  {
    id: 'dark',
    label: 'Dark',
    tone: 'Stark · Chiaroscuro',
    accentTint: 'rgba(120, 122, 128, 0.45)',
    image: moodDark,
    alt: 'Minimalist dark concrete architecture sliced by pale moonlight.'
  },
  {
    id: 'peaceful',
    label: 'Peaceful',
    tone: 'Still · Mist',
    accentTint: 'rgba(154, 174, 166, 0.52)',
    image: moodPeaceful,
    alt: 'Still dark lake water at twilight catching pale sky reflections and distant pines.'
  }
];

export const AUDIENCE_OPTIONS: AudienceOption[] = [
  {
    id: 'general-audience',
    label: 'General Audience',
    description: 'Broad, accessible appeal across everyday viewers and listeners'
  },
  {
    id: 'young-adults',
    label: 'Young Adults',
    description: 'Curious 18–29 cultural explorers discovering new releases'
  },
  {
    id: 'music-enthusiasts',
    label: 'Music Enthusiasts',
    description: 'Dedicated listeners who value craft, production and storytelling'
  },
  {
    id: 'indie-music-listeners',
    label: 'Indie Music Listeners',
    description: 'Fans of independent artists, alternative scenes and playlists'
  },
  {
    id: 'film-lovers',
    label: 'Film Lovers',
    description: 'Viewers drawn to cinematography, pacing and visual narrative'
  },
  {
    id: 'pop-culture-audience',
    label: 'Pop Culture Audience',
    description: 'Trend-aware viewers engaged with contemporary releases and hooks'
  },
  {
    id: 'niche-communities',
    label: 'Niche Communities',
    description: 'Dedicated subcultures united by a specific sound or aesthetic'
  }
];

export const OTHER_DIRECTION_ID = 'other';

export const CREATIVE_DIRECTION_OPTIONS: CreativeDirectionOption[] = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'emotional', label: 'Emotional' },
  { id: 'bold', label: 'Bold' },
  { id: 'mysterious', label: 'Mysterious' },
  { id: 'story-driven', label: 'Story-driven' },
  { id: 'artistic', label: 'Artistic' },
  { id: 'commercial', label: 'Commercial' },
  { id: OTHER_DIRECTION_ID, label: 'Other' }
];
