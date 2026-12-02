export type BroadcastPriority = 'normal' | 'hype' | 'alert';

export interface BroadcastLine {
  tag: string;
  text: string;
  priority: BroadcastPriority;
  color: string;
}

/**
 * Live Sunday-Afternoon TV Sports Chyron & optional Web Speech Commentary Booth.
 * Always keeps non-intrusive visual ticker energy along the bottom edge of the HUD,
 * with voice synthesis strictly opt-in via Settings.
 */
export class BroadcastChyron {
  private readonly el: HTMLElement;
  private readonly tagEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private hideTimer = 0;
  private voiceEnabled = false;
  private lastVoiceMs = 0;
  private lastMessageKey = '';
  private lastMessageMs = 0;

  constructor(hudRoot: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'broadcast-chyron hidden';
    this.el.id = 'hud-broadcast-chyron';
    this.el.innerHTML = `
      <span class="chyron-live-dot" aria-hidden="true">●</span>
      <span class="chyron-tag" id="chyron-tag">MIDLIFE SPORTS</span>
      <span class="chyron-text" id="chyron-text"></span>
    `;
    hudRoot.appendChild(this.el);
    this.tagEl = this.el.querySelector('#chyron-tag') as HTMLElement;
    this.textEl = this.el.querySelector('#chyron-text') as HTMLElement;
  }

  public setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public clear() {
    this.hideTimer = 0;
    this.el.classList.add('hidden');
  }

  public post(tag: string, text: string, priority: BroadcastPriority = 'normal', color = '#38bdf8', duration = 3.6) {
    const now = performance.now();
    const key = `${tag}:${text}`;
    if (key === this.lastMessageKey && now - this.lastMessageMs < 1800) return;
    if (priority === 'normal' && this.hideTimer > 1.2 && this.el.dataset.priority === 'alert') return;

    this.lastMessageKey = key;
    this.lastMessageMs = now;
    this.hideTimer = duration;
    this.el.dataset.priority = priority;
    this.el.style.setProperty('--chyron-accent', color);
    this.tagEl.textContent = tag;
    this.textEl.textContent = text;

    this.el.classList.remove('hidden', 'chyron-pop');
    void this.el.offsetWidth;
    this.el.classList.add('chyron-pop');

    if (this.voiceEnabled && priority !== 'normal' && now - this.lastVoiceMs > 2800) {
      this.speak(text);
      this.lastVoiceMs = now;
    }
  }

  public update(dt: number) {
    if (this.hideTimer > 0) {
      this.hideTimer -= dt;
      if (this.hideTimer <= 0) {
        this.el.classList.add('hidden');
      }
    }
  }

  private speak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[^\w\s!'’.,-]/g, ''));
      utter.rate = 1.15;
      utter.pitch = 1.05;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore unsupported TTS environments
    }
  }
}

export const CHYRON_QUIPS = {
  takeLead: (name: string) => `${name.toUpperCase()} SEIZES 1ST PLACE — THE NEIGHBORHOOD IS ON ITS FEET!`,
  comeback: (name: string) => `UNBELIEVABLE COMEBACK! ${name.toUpperCase()} SURGES FROM THE BACK OF THE PACK!`,
  snipe: (attacker: string, victim: string) => `LONG-RANGE SNIPE! ${attacker.toUpperCase()} TAGS ${victim.toUpperCase()} FROM DOWNTOWN!`,
  glide: (name: string) => `${name.toUpperCase()} TAKES FLIGHT ON THE SKYWAY GLIDER!`,
  skyRing: (name: string) => `THREADED THE NEEDLE! ${name.toUpperCase()} NAILS THE SKY BOOST RING!`,
  seatSwap: (driver: string, coPilot: string) => `TANDEM HOT-SWAP! ${driver.toUpperCase()} TAKES THE WHEEL, ${coPilot.toUpperCase()} ON DECK!`,
  photoFinish: (winner: string, marginSec: number) =>
    `PHOTO FINISH! ${winner.toUpperCase()} WINS BY JUST ${marginSec.toFixed(2)} SECONDS!`,
  ultimate: (name: string, ultName: string) => `${name.toUpperCase()} UNLEASHES ${ultName} — TOTAL MAYHEM ON TRACK!`,
  mutation: (title: string, subtitle: string) => `FINAL-LAP MUTATION: ${title} — ${subtitle}`,
  mutationHit: (name: string, hazard: string) => `OUCH! ${name.toUpperCase()} JUST TANGLED WITH ${hazard.toUpperCase()}!`,
  chaosRoll: (name: string, desc: string) => `CHAOS ROULETTE LOCKED: ${name.toUpperCase()} (${desc})!`,
  blueShell: (leader: string) => `SPINY BLUE SHELL DETONATION! ${leader.toUpperCase()} TAKES A DIRECT HIT IN 1ST!`,
};
