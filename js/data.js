/* ==========================================================================
   data.js — База всех сцен, локальных треков и вспомогательные функции.
   Чтобы добавить новую постоянную сцену в GitHub — просто допишите объект
   в массив BUILTIN_SCENES ниже.
   ========================================================================== */

const BUILTIN_SCENES = [
  // --- Режим «Атмосфера» (YouTube-фоны + арт-подложка) ---
  {
    id: 'fireplace',
    mode: 'atmosphere',
    name: 'Камин',
    artwork: 'assets/images/fireplace.jpg',
    youtubeId: '3sL0omwElxw',
    startSeconds: 0,
    mix: { music: 0.45, rain: 0.1, fire: 0.55, vinyl: 0.25 },
  },
  {
    id: 'library',
    mode: 'atmosphere',
    name: 'Библиотека',
    artwork: 'assets/images/library.jpg',
    youtubeId: 'CHFif_y2TyM',
    startSeconds: 0,
    mix: { music: 0.5, rain: 0.15, fire: 0.2, vinyl: 0.3 },
  },
  {
    id: 'rain',
    mode: 'atmosphere',
    name: 'Дождь',
    artwork: 'assets/images/rain.jpg',
    youtubeId: 'sTGeUZzXSjM',
    startSeconds: 0,
    mix: { music: 0.45, rain: 0.6, fire: 0.08, vinyl: 0.25 },
  },
  {
    id: 'tokyo',
    mode: 'atmosphere',
    name: 'Токио',
    artwork: 'assets/images/tokyo.jpg',
    youtubeId: 'zzu5bPR2aWE',
    startSeconds: 0,
    mix: { music: 0.55, rain: 0.08, fire: 0.0, vinyl: 0.3 },
  },
  {
    id: 'train',
    mode: 'atmosphere',
    name: 'Поезд',
    artwork: 'assets/images/train.jpg',
    youtubeId: 'j5BFnX3n7kw',
    startSeconds: 135, // Сразу начинаем с туманных Карпат и виадуков
    mix: { music: 0.48, rain: 0.12, fire: 0.0, vinyl: 0.2 },
  },
  {
    id: 'cafe',
    mode: 'atmosphere',
    name: 'Кофейня',
    artwork: 'assets/images/cafe.jpg',
    youtubeId: 'MYPVQccHhAQ',
    startSeconds: 0,
    mix: { music: 0.45, rain: 0.1, fire: 0.1, vinyl: 0.3 },
  },
  {
    id: 'ocean',
    mode: 'atmosphere',
    name: 'Океан',
    artwork: 'assets/images/ocean.jpg',
    youtubeId: 'hw32XIVdHCU',
    startSeconds: 0,
    mix: { music: 0.45, rain: 0.0, fire: 0.0, vinyl: 0.15 },
  },
  {
    id: 'snow',
    mode: 'atmosphere',
    name: 'Снег',
    artwork: 'assets/images/snow.jpg',
    youtubeId: 'FslCeCp1GqM',
    startSeconds: 0,
    mix: { music: 0.45, rain: 0.0, fire: 0.45, vinyl: 0.2 },
  },
  {
    id: 'space',
    mode: 'atmosphere',
    name: 'Космос',
    artwork: 'assets/images/space.jpg',
    youtubeId: 'B5unCXpegAw',
    startSeconds: 0,
    mix: { music: 0.52, rain: 0.0, fire: 0.0, vinyl: 0.15 },
  },

  // --- Режим «Свеча и Лёд» (локальные MP4-таймлапсы, привязанные к таймеру) ---
  {
    id: 'candle',
    mode: 'challenge',
    name: 'Свеча',
    icon: '🕯️',
    artwork: 'assets/images/candle.jpg',
    localVideo: 'assets/videos/candle_timelapse.mp4',
    mix: { music: 0.45, rain: 0.15, fire: 0.25, vinyl: 0.2 },
  },
  {
    id: 'ice',
    mode: 'challenge',
    name: 'Лёд',
    icon: '🧊',
    artwork: 'assets/images/ice.jpg',
    localVideo: 'assets/videos/ice_timelapse.mp4',
    mix: { music: 0.45, rain: 0.1, fire: 0.05, vinyl: 0.2 },
  },
];

// Локальные MP3-треки (работают даже без интернета)
const LOFI_TRACKS = [
  { id: 'lofi_1am', title: '1 A.M Study', artist: 'Lofi Girl', src: 'assets/audio/lofi_1am.mp3' },
  { id: 'minecraft_rain', title: 'Minecraft & Rain', artist: 'C418 Ambience', src: 'assets/audio/minecraft_rain.mp3' },
  { id: 'ghibli_piano', title: 'Ghibli Piano', artist: 'Studio Ghibli', src: 'assets/audio/ghibli_piano.mp3' },
  { id: 'ghibli_cafe', title: 'Ghibli Coffee Shop', artist: 'Lo-Fi Mix', src: 'assets/audio/ghibli_cafe.mp3' },
];

/**
 * Достаёт 11-символьный ID видео из любой ссылки YouTube
 * (watch?v=, youtu.be/, embed/, shorts/, live/ или просто ID).
 */
function extractYouTubeId(input) {
  const text = (input || '').trim();
  const idPattern = /^[a-zA-Z0-9_-]{11}$/;
  if (!text) return null;
  if (idPattern.test(text)) return text;

  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const part = url.pathname.split('/').filter(Boolean)[0] || '';
      return idPattern.test(part) ? part : null;
    }

    if (host.endsWith('youtube.com') || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && idPattern.test(v)) return v;

      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live'].includes(parts[0])) {
        return idPattern.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Форматирует секунды в красивый вид MM:SS или H:MM:SS.
 */
function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
