const BUILTIN_SCENES = [
  {
    id: 'fireplace',
    mode: 'atmosphere',
    name: 'Камін',
    theme: 'warm',
    artwork: 'assets/images/fireplace.jpg',
    localLoop: 'assets/videos/fireplace.mp4',
    youtubeId: '3sL0omwElxw',
    startSeconds: 10,
    mix: { music: 0.45, rain: 0.1, fire: 0.55, vinyl: 0.25 },
  },
  {
    id: 'library',
    mode: 'atmosphere',
    name: 'Бібліотека',
    theme: 'warm',
    artwork: 'assets/images/library.jpg',
    localLoop: 'assets/videos/library.mp4',
    youtubeId: 'CHFif_y2TyM',
    startSeconds: 10,
    mix: { music: 0.5, rain: 0.15, fire: 0.2, vinyl: 0.3 },
  },
  {
    id: 'rain',
    mode: 'atmosphere',
    name: 'Дощ',
    theme: 'rain',
    artwork: 'assets/images/rain.jpg',
    localLoop: 'assets/videos/rain.mp4',
    youtubeId: 'sTGeUZzXSjM',
    startSeconds: 10,
    mix: { music: 0.45, rain: 0.6, fire: 0.08, vinyl: 0.25 },
  },
  {
    id: 'tokyo',
    mode: 'atmosphere',
    name: 'Токіо',
    theme: 'tokyo',
    artwork: 'assets/images/tokyo.jpg',
    localLoop: 'assets/videos/tokyo.mp4',
    youtubeId: 'zzu5bPR2aWE',
    startSeconds: 10,
    mix: { music: 0.55, rain: 0.08, fire: 0.0, vinyl: 0.3 },
  },
  {
    id: 'train',
    mode: 'atmosphere',
    name: 'Потяг',
    theme: 'train',
    artwork: 'assets/images/train.jpg',
    localLoop: 'assets/videos/train.mp4',
    youtubeId: 'j5BFnX3n7kw',
    startSeconds: 135,
    mix: { music: 0.48, rain: 0.12, fire: 0.0, vinyl: 0.2 },
  },
  {
    id: 'cafe',
    mode: 'atmosphere',
    name: "Кав'ярня",
    theme: 'warm',
    artwork: 'assets/images/cafe.jpg',
    localLoop: 'assets/videos/cafe.mp4',
    youtubeId: 'MYPVQccHhAQ',
    startSeconds: 10,
    mix: { music: 0.45, rain: 0.1, fire: 0.1, vinyl: 0.3 },
  },
  {
    id: 'ocean',
    mode: 'atmosphere',
    name: 'Океан',
    theme: 'ocean',
    artwork: 'assets/images/ocean.jpg',
    localLoop: 'assets/videos/ocean.mp4',
    youtubeId: 'hw32XIVdHCU',
    startSeconds: 10,
    mix: { music: 0.45, rain: 0.0, fire: 0.0, vinyl: 0.15 },
  },
  {
    id: 'snow',
    mode: 'atmosphere',
    name: 'Сніг',
    theme: 'snow',
    artwork: 'assets/images/snow.jpg',
    localLoop: 'assets/videos/snow.mp4',
    youtubeId: 'FslCeCp1GqM',
    startSeconds: 10,
    mix: { music: 0.45, rain: 0.0, fire: 0.45, vinyl: 0.2 },
  },
  {
    id: 'space',
    mode: 'atmosphere',
    name: 'Космос',
    theme: 'space',
    artwork: 'assets/images/space.jpg',
    localLoop: 'assets/videos/space.mp4',
    youtubeId: 'B5unCXpegAw',
    startSeconds: 10,
    mix: { music: 0.52, rain: 0.0, fire: 0.0, vinyl: 0.15 },
  },
  {
    id: 'candle',
    mode: 'challenge',
    name: 'Свічка',
    theme: 'warm',
    icon: '🕯️',
    artwork: 'assets/images/candle.jpg',
    localVideo: 'assets/videos/candle_timelapse.mp4',
    mix: { music: 0.45, rain: 0.15, fire: 0.25, vinyl: 0.2 },
  },
  {
    id: 'ice',
    mode: 'challenge',
    name: 'Лід',
    theme: 'ice',
    icon: '🧊',
    artwork: 'assets/images/ice.jpg',
    localVideo: 'assets/videos/ice_timelapse.mp4',
    mix: { music: 0.45, rain: 0.1, fire: 0.05, vinyl: 0.2 },
  },
];

const LOFI_TRACKS = [
  { id: 'lofi_1am', title: '1 A.M Study', artist: 'Lofi Girl', src: 'assets/audio/lofi_1am.mp3' },
  { id: 'minecraft_rain', title: 'Minecraft & Rain', artist: 'C418 Ambience', src: 'assets/audio/minecraft_rain.mp3' },
  { id: 'ghibli_piano', title: 'Ghibli Piano', artist: 'Studio Ghibli', src: 'assets/audio/ghibli_piano.mp3' },
  { id: 'ghibli_cafe', title: 'Ghibli Coffee Shop', artist: 'Lo-Fi Mix', src: 'assets/audio/ghibli_cafe.mp3' },
];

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

function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
