// Homepage chapters for the ChapterProgress scroll indicator. Ids are the
// sections' own ids (LazyUnit keeps zero-size anchors with the same ids while
// a section is unmounted, so these always resolve); titles mirror each
// section's section-label. The gauge sorts them by page position.
export const HOME_CHAPTERS = [
  { id: 'home', title: 'Home' },
  { id: 'overview', title: 'Overview' },
  { id: 'about', title: 'About Me' },
  { id: 'process', title: 'Design Process' },
  { id: 'tech-stack', title: 'Tech Stack' },
  { id: 'my-skills', title: 'How I Use AI' },
  // My Skills sits inside #my-skills, after the AI part.
  { id: 'skills-showcase', title: 'My Skills' },
  // #portfolio is sticky and scaled inside its zoom track; the track's own
  // box is the stable start.
  { id: 'portfolio', title: 'Portfolio', measure: '.portfolio-scroll' },
  { id: 'for-you', title: 'For You' },
  { id: 'contact', title: 'Contact' },
];
