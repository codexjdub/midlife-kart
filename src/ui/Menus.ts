import { RACERS, RacerConfig } from '../data/racers';
import { TRACKS, TrackConfig } from '../data/tracks';
import { RaceResultEntry } from '../core/GameEngine';
import { formatTime, ordinalSuffix } from './HUD';

export type GameMode = 'grand_prix' | 'single_race';

export interface SavedRecords {
  bestLaps: Record<string, number>;
  trophies: Record<string, 'gold' | 'silver' | 'bronze'>; // keyed by '50' | '100' | '150'
}

export function loadRecords(): SavedRecords {
  try {
    const raw = localStorage.getItem('midlife_kart_records_v1');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return { bestLaps: {}, trophies: {} };
}

export function saveRecords(rec: SavedRecords) {
  try {
    localStorage.setItem('midlife_kart_records_v1', JSON.stringify(rec));
  } catch {
    // ignore
  }
}

export interface MenuCallbacks {
  onStartRace: (mode: GameMode, racer: RacerConfig, track: TrackConfig, cc: 50 | 100 | 150) => void;
  onNextGrandPrixRace: () => void;
  onRestartCurrentRace: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => boolean;
}

export class Menus {
  private readonly root: HTMLElement;
  private readonly callbacks: MenuCallbacks;

  private mode: GameMode = 'grand_prix';
  private selectedCC: 50 | 100 | 150 = 100;
  private selectedRacer: RacerConfig = RACERS[0];
  private selectedTrack: TrackConfig = TRACKS[0];

  constructor(container: HTMLElement, callbacks: MenuCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'menus-layer';
    this.root.className = 'menus-layer';
    container.appendChild(this.root);
    this.showTitle();
  }

  public hide() {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
  }

  public showTitle() {
    this.root.classList.remove('hidden');
    const records = loadRecords();
    const trophyBadge = (cc: 50 | 100 | 150) => {
      const t = records.trophies[String(cc)];
      if (t === 'gold') return '🏆';
      if (t === 'silver') return '🥈';
      if (t === 'bronze') return '🥉';
      return '';
    };

    this.root.innerHTML = `
      <div class="screen title-screen">
        <div class="title-card">
          <div class="checkered-ribbon">MIDLIFE GRAND PRIX SERIES</div>
          <h1 class="game-logo">MIDLIFE <span>KART</span></h1>
          <p class="game-subtitle">8 Unhinged Middle-Aged Legends • Classic Drift, Shells &amp; Chaos</p>

          <div class="cc-selector" role="group" aria-label="Engine Class">
            ${([50, 100, 150] as const)
              .map(
                (cc) => `
              <button class="cc-btn ${this.selectedCC === cc ? 'active' : ''}" data-cc="${cc}">
                <span class="cc-val">${cc}cc</span>
                <span class="cc-desc">${cc === 50 ? 'Cruisin’' : cc === 100 ? 'Classic' : 'Unhinged'} ${trophyBadge(cc)}</span>
              </button>
            `,
              )
              .join('')}
          </div>

          <div class="title-actions">
            <button id="btn-mode-gp" class="btn-primary btn-lg">🏆 Grand Prix (4-Track Cup)</button>
            <button id="btn-mode-single" class="btn-secondary btn-lg">🏁 Single Race</button>
          </div>

          <div class="roster-strip">
            ${RACERS.map((r) => `<img src="${r.portrait}" alt="${r.name}" title="${r.name} — ${r.nickname}" />`).join('')}
          </div>

          <div class="title-footer">
            <span><strong>WASD / Arrows</strong> Drive • <strong>Space</strong> Hop &amp; Drift • <strong>E / Shift</strong> Use Item • <strong>R</strong> Rear View</span>
            <button id="btn-title-mute" class="btn-ghost">🔊 Sound</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('.cc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedCC = Number((btn as HTMLElement).dataset.cc) as 50 | 100 | 150;
        this.showTitle();
      });
    });

    this.root.querySelector('#btn-mode-gp')!.addEventListener('click', () => {
      this.mode = 'grand_prix';
      this.showCharacterSelect();
    });

    this.root.querySelector('#btn-mode-single')!.addEventListener('click', () => {
      this.mode = 'single_race';
      this.showCharacterSelect();
    });

    const muteBtn = this.root.querySelector('#btn-title-mute')!;
    muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    });
  }

  public showCharacterSelect() {
    this.root.classList.remove('hidden');
    const r = this.selectedRacer;

    const statBar = (label: string, val: number, col: string) => `
      <div class="stat-row">
        <span class="stat-label">${label}</span>
        <div class="stat-track">
          <div class="stat-fill" style="width:${(val / 5) * 100}%; background:${col}"></div>
        </div>
        <span class="stat-num">${val}/5</span>
      </div>
    `;

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-title" class="btn-ghost">← Back</button>
            <div>
              <h2>SELECT YOUR RACER</h2>
              <p class="panel-sub">${this.mode === 'grand_prix' ? '4-Track Grand Prix Cup' : 'Single Race'} • ${this.selectedCC}cc</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="char-layout">
            <div class="char-grid">
              ${RACERS.map(
                (item) => `
                <button class="char-tile ${item.id === r.id ? 'selected' : ''}" data-id="${item.id}" style="--accent:${item.color}">
                  <img src="${item.portrait}" alt="${item.name}" />
                  <div class="char-tile-info">
                    <span class="char-name">${item.name}</span>
                    <span class="char-class">${item.weightClass}</span>
                  </div>
                </button>
              `,
              ).join('')}
            </div>

            <div class="char-spotlight" style="--accent:${r.color}">
              <div class="spotlight-top">
                <img src="${r.portrait}" alt="${r.name}" class="spotlight-img" />
                <div>
                  <span class="class-badge">${r.weightClass.toUpperCase()} CLASS • AGE ${r.age}</span>
                  <h3>${r.name}</h3>
                  <div class="spotlight-nick">“${r.nickname}”</div>
                </div>
              </div>
              <p class="spotlight-bio">${r.tagline}</p>

              <div class="stat-list">
                ${statBar('Top Speed', r.stats.speed, '#ef4444')}
                ${statBar('Acceleration', r.stats.accel, '#f59e0b')}
                ${statBar('Handling', r.stats.handling, '#10b981')}
                ${statBar('Weight', r.stats.weight, '#3b82f6')}
              </div>

              <button id="btn-confirm-racer" class="btn-primary btn-lg full-w">
                ${this.mode === 'grand_prix' ? '🏁 Start Grand Prix Cup →' : 'Choose Track →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-title')!.addEventListener('click', () => this.showTitle());

    this.root.querySelectorAll('.char-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        const id = (tile as HTMLElement).dataset.id;
        const found = RACERS.find((x) => x.id === id);
        if (found) {
          this.selectedRacer = found;
          this.showCharacterSelect();
        }
      });
    });

    this.root.querySelector('#btn-confirm-racer')!.addEventListener('click', () => {
      if (this.mode === 'grand_prix') {
        this.selectedTrack = TRACKS[0];
        this.callbacks.onStartRace('grand_prix', this.selectedRacer, TRACKS[0], this.selectedCC);
      } else {
        this.showTrackSelect();
      }
    });
  }

  public showTrackSelect() {
    this.root.classList.remove('hidden');
    const records = loadRecords();

    this.root.innerHTML = `
      <div class="screen select-screen">
        <div class="panel-shell">
          <div class="panel-header">
            <button id="btn-back-char" class="btn-ghost">← Racers</button>
            <div>
              <h2>SELECT TRACK</h2>
              <p class="panel-sub">Racing as ${this.selectedRacer.name} (${this.selectedCC}cc)</p>
            </div>
            <div class="header-spacer"></div>
          </div>

          <div class="track-grid">
            ${TRACKS.map((t, idx) => {
              const best = records.bestLaps[t.id];
              return `
                <button class="track-card ${t.id === this.selectedTrack.id ? 'selected' : ''}" data-track="${t.id}" style="--accent:${t.accentColor}">
                  <div class="track-num">TRACK ${idx + 1}</div>
                  <h3>${t.name}</h3>
                  <p>${t.subtitle}</p>
                  <div class="track-meta">
                    <span>${t.difficulty}</span>
                    <span>Best Lap: ${best ? formatTime(best) : '--:--.--'}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="panel-footer-cta">
            <button id="btn-start-single" class="btn-primary btn-lg">🏁 Race ${this.selectedTrack.name}!</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-back-char')!.addEventListener('click', () => this.showCharacterSelect());

    this.root.querySelectorAll('.track-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = (card as HTMLElement).dataset.track;
        const found = TRACKS.find((t) => t.id === id);
        if (found) {
          this.selectedTrack = found;
          this.showTrackSelect();
        }
      });
    });

    this.root.querySelector('#btn-start-single')!.addEventListener('click', () => {
      this.callbacks.onStartRace('single_race', this.selectedRacer, this.selectedTrack, this.selectedCC);
    });
  }

  public showResults(params: {
    track: TrackConfig;
    results: RaceResultEntry[];
    mode: GameMode;
    gpRaceIndex: number;
    gpTotalRaces: number;
    gpScores: Map<string, number>;
    bestLap: number;
  }) {
    this.root.classList.remove('hidden');
    const playerRes = params.results.find((r) => r.isPlayer)!;
    const isFinalGpRace = params.mode === 'grand_prix' && params.gpRaceIndex + 1 >= params.gpTotalRaces;

    this.root.innerHTML = `
      <div class="screen results-screen">
        <div class="panel-shell results-shell">
          <div class="results-banner">
            <div class="results-place">#${playerRes.rank}${ordinalSuffix(playerRes.rank).toUpperCase()} PLACE!</div>
            <div>
              <h2>${params.track.name} — Finish</h2>
              <p class="panel-sub">
                ${params.mode === 'grand_prix' ? `Grand Prix Race ${params.gpRaceIndex + 1} of ${params.gpTotalRaces}` : 'Single Race'}
                • Best Lap: ${formatTime(params.bestLap)}
              </p>
            </div>
          </div>

          <div class="results-table">
            ${params.results
              .map((entry) => {
                const totalPts = params.gpScores.get(entry.racer.id) ?? entry.pointsAwarded;
                return `
                  <div class="result-row ${entry.isPlayer ? 'is-player' : ''}">
                    <span class="res-rank">${entry.rank}${ordinalSuffix(entry.rank)}</span>
                    <img src="${entry.racer.portrait}" alt="${entry.racer.name}" class="res-avatar" />
                    <span class="res-name">${entry.racer.name} ${entry.isPlayer ? '<em class="you-tag">YOU</em>' : ''}</span>
                    <span class="res-time mono">${formatTime(entry.finishTime)}</span>
                    ${
                      params.mode === 'grand_prix'
                        ? `<span class="res-pts">+${entry.pointsAwarded} <strong>(${totalPts} pts)</strong></span>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="results-actions">
            ${
              params.mode === 'grand_prix'
                ? `<button id="btn-res-next" class="btn-primary btn-lg">${
                    isFinalGpRace ? '🏆 View Grand Prix Podium →' : '🏁 Next Track →'
                  }</button>`
                : `<button id="btn-res-again" class="btn-primary btn-lg">🔁 Race Again</button>`
            }
            <button id="btn-res-menu" class="btn-secondary">Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-res-next')?.addEventListener('click', () => {
      this.callbacks.onNextGrandPrixRace();
    });
    this.root.querySelector('#btn-res-again')?.addEventListener('click', () => {
      this.callbacks.onRestartCurrentRace();
    });
    this.root.querySelector('#btn-res-menu')!.addEventListener('click', () => {
      this.callbacks.onReturnTitle();
    });
  }

  public showPodium(standings: { racer: RacerConfig; isPlayer: boolean; points: number }[], cc: 50 | 100 | 150) {
    this.root.classList.remove('hidden');
    const top3 = standings.slice(0, 3);
    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const trophyText =
      playerIdx === 0 ? '🏆 GOLD TROPHY CHAMPION!' :
      playerIdx === 1 ? '🥈 SILVER TROPHY WINNER!' :
      playerIdx === 2 ? '🥉 BRONZE TROPHY FINISH!' :
      `Finished #${playerIdx + 1} Overall — Time for More Coffee!`;

    this.root.innerHTML = `
      <div class="screen results-screen">
        <div class="panel-shell podium-shell">
          <div class="checkered-ribbon">MIDLIFE GRAND PRIX • ${cc}CC RESULTS</div>
          <h2 class="podium-headline">${trophyText}</h2>

          <div class="podium-stage">
            <div class="podium-col second">
              <img src="${top3[1].racer.portrait}" alt="${top3[1].racer.name}" />
              <div class="podium-name">${top3[1].racer.name}</div>
              <div class="podium-pts">${top3[1].points} pts</div>
              <div class="podium-block">2nd</div>
            </div>
            <div class="podium-col first">
              <div class="crown">👑</div>
              <img src="${top3[0].racer.portrait}" alt="${top3[0].racer.name}" />
              <div class="podium-name">${top3[0].racer.name}</div>
              <div class="podium-pts">${top3[0].points} pts</div>
              <div class="podium-block">1st</div>
            </div>
            <div class="podium-col third">
              <img src="${top3[2].racer.portrait}" alt="${top3[2].racer.name}" />
              <div class="podium-name">${top3[2].racer.name}</div>
              <div class="podium-pts">${top3[2].points} pts</div>
              <div class="podium-block">3rd</div>
            </div>
          </div>

          <div class="results-actions">
            <button id="btn-podium-menu" class="btn-primary btn-lg">🏁 Back to Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-podium-menu')!.addEventListener('click', () => {
      this.callbacks.onReturnTitle();
    });
  }
}
