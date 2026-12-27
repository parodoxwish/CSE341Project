// Both sounds load with the app, so an answer never waits for a file to be fetched.
function preload(name: string) {
  const sound = new Audio('/audio/' + name + '.wav');
  sound.preload = 'auto';
  return sound;
}
const correctSound = preload('correct');
const retrySound = preload('try-again');

// Resolves with the time the browser starts playback, or null if it could not play.
export function playFeedback(correct: boolean): Promise<number | null> {
  const sound = correct ? correctSound : retrySound;
  sound.pause();
  sound.currentTime = 0;
  return new Promise((resolve) => {
    const finish = (startedAt: number | null) => {
      sound.removeEventListener('playing', onPlaying);
      resolve(startedAt);
    };
    const onPlaying = () => finish(performance.now());
    sound.addEventListener('playing', onPlaying);
    sound.play().catch(() => finish(null));
  });
}
