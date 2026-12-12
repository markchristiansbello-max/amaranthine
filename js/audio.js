const MUSIC_FILE = '../assets/music/Hindi Ako Mawawala (c) El Manu (Official Lyric Video) - El Manu.mp3';

export class Music {
  constructor() {
    this.on = false;
    this.audio = new Audio(new URL(MUSIC_FILE, import.meta.url).href);
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = 0.75;
  }

  async toggle() {
    if (this.on) {
      this.audio.pause();
      this.on = false;
      return false;
    }

    try {
      await this.audio.play();
      this.on = true;
      return true;
    } catch (error) {
      console.warn('Music playback could not start:', error);
      this.on = false;
      return false;
    }
  }
}
