// ---------------------------------------------------------------------------
// Site content. Edit the values here – everything marked PLACEHOLDER should be
// replaced with real details before going live.
// ---------------------------------------------------------------------------

export const FRAMES = {
  count: 190, // number of files in /public/frames
  // BASE_URL keeps the path right when the site is served from a sub-folder (GitHub Pages)
  path: (i) => `${import.meta.env.BASE_URL}frames/frame_${String(i + 1).padStart(4, '0')}.webp`,
};

// Scroll length of the intro video, in viewport heights. Lower = faster.
export const INTRO_LENGTH = 3.2;

export const CONTACT = {
  // International format, digits only (used for wa.me links)
  whatsapp: '918454864941',
  phoneDisplay: '+91 84548 64941',
  phoneHref: '+918454864941',
  email: 'homesbysamaeshta@gmail.com',
  // Add a studio address here and restore the "Studio" row in index.html to show it
  address: '',
  hours: 'Mon – Sat · 10:00 – 19:00', // PLACEHOLDER
  instagram: 'https://www.instagram.com/homes.by.samaeshta/',
  instagramHandle: '@homes.by.samaeshta',
};
