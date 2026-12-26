/** The words around the videos on the app and the visitors' website. */
export const APP_VIDEOS_COPY_EN = {
  tabs: { app: 'The app and the website', build: 'Building work' },
  back: 'All the videos',
  play: 'Play',
  size: (mb: string) => `${mb} MB`,
  language: 'Language of the video',
  captionsOnly: 'No voice in this one yet: read the words on the screen.',
  loading: 'Getting the video',
  cancel: 'Cancel',
  offline: 'No signal: the video needs the internet. You can read it below.',
  failed: 'The video didn’t arrive. Try again, or read it below.',
  retry: 'Try again',
  words: 'Read it instead',
  previous: 'Previous video',
  next: 'Next video',
  notFound: 'There is no such video.',
};
export type AppVideosCopy = typeof APP_VIDEOS_COPY_EN;
