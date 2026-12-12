// MascotUI procedural spatial Web Audio engine — zero dependencies, zero audio files.
// Generated from the MascotUI studio sound table: same foley recipes as the studio.

type Step =
  | ["tone", number, number, number, number, OscillatorType, number]
  | ["noise", number, number, BiquadFilterType, number, number, number, number];

const RECIPES: Record<string, Step[]> = {"brass-bell":[["tone",1046.5,1044,0,0.36,"sine",0.9],["tone",2888,2875,0,0.24,"triangle",0.35],["tone",1568,1564,0.14,0.28,"sine",0.45]],"rocket-thrust":[["noise",0,0.34,"bandpass",320,1950,0.85,1.4],["tone",140,420,0,0.28,"sawtooth",0.22]],"coin-clink":[["tone",2180,2240,0,0.16,"sine",0.72],["tone",3420,3400,0,0.12,"triangle",0.35],["tone",2790,2820,0.085,0.22,"sine",0.85]],"ceramic-steam":[["noise",0,0.28,"highpass",2400,4200,0.42,0.8],["tone",680,520,0.03,0.09,"triangle",0.5]],"shackle-snap":[["noise",0,0.045,"bandpass",1800,900,0.9,2.2],["tone",420,240,0,0.06,"triangle",0.6],["tone",1120,980,0.065,0.08,"sine",0.55]],"heartbeat":[["tone",125,58,0,0.12,"sine",1.15],["tone",148,66,0.14,0.14,"sine",0.95]],"page-flip":[["noise",0,0.11,"bandpass",1400,3200,0.58,1.3],["tone",340,520,0.02,0.07,"sine",0.22]],"spark-zap":[["tone",1480,380,0,0.09,"sawtooth",0.42],["noise",0.01,0.08,"highpass",3200,1200,0.55,1.2],["tone",1920,880,0.06,0.09,"triangle",0.35]],"ratchet-tick":[["tone",980,620,0,0.035,"triangle",0.65],["tone",1120,720,0.065,0.035,"triangle",0.55],["tone",1260,840,0.13,0.045,"triangle",0.45]],"marimba-triad":[["tone",587.3,587.3,0,0.16,"sine",0.72],["tone",739.9,739.9,0.06,0.18,"sine",0.68],["tone",880,880,0.12,0.24,"sine",0.76]],"micro-click":[["tone",1450,480,0,0.032,"triangle",0.8],["noise",0,0.022,"bandpass",2600,1400,0.48,2]],"water-bloop":[["tone",340,760,0,0.14,"sine",0.82],["tone",680,960,0.08,0.1,"sine",0.42]],"lid-clatter":[["noise",0,0.07,"bandpass",920,420,0.72,2.1],["tone",290,180,0,0.08,"triangle",0.65],["tone",360,250,0.08,0.07,"triangle",0.45]],"flame-whoosh":[["noise",0,0.26,"lowpass",950,340,0.78,1.2],["tone",190,120,0,0.2,"sine",0.35]],"kalimba-chord":[["tone",523.25,523.25,0,0.26,"sine",0.78],["tone",659.25,659.25,0.055,0.24,"sine",0.68],["tone",783.99,783.99,0.11,0.28,"triangle",0.52]],"mascot-chirp":[["tone",520,920,0,0.11,"sine",0.78],["tone",780,1180,0.08,0.13,"sine",0.68]],"swoosh-glide":[["noise",0,0.18,"bandpass",650,2400,0.56,1.5],["tone",260,560,0,0.15,"sine",0.28]],"bubble-pop":[["tone",380,690,0,0.095,"sine",0.8],["tone",720,920,0.045,0.07,"sine",0.36]],"camera-shutter":[["noise",0,0.03,"bandpass",3800,2200,0.95,2.4],["tone",1900,700,0,0.03,"square",0.25],["noise",0.075,0.035,"bandpass",2600,1500,0.8,2.2],["tone",260,160,0.075,0.05,"triangle",0.4]],"metal-clank":[["noise",0,0.03,"highpass",2400,1800,0.9,1],["tone",1240,1210,0,0.22,"triangle",0.55],["tone",2953,2930,0,0.14,"sine",0.35],["tone",4170,4150,0,0.08,"sine",0.22]],"retro-chirp":[["tone",523.25,523.25,0,0.06,"square",0.32],["tone",659.25,659.25,0.06,0.06,"square",0.3],["tone",1046.5,1046.5,0.12,0.09,"square",0.3]],"liquid-glug":[["tone",260,520,0,0.09,"sine",0.8],["tone",220,470,0.1,0.09,"sine",0.7],["noise",0,0.24,"lowpass",700,400,0.25,1],["tone",300,620,0.2,0.08,"sine",0.55]],"monitor-beep":[["tone",1000,1000,0,0.09,"sine",0.75],["tone",1000,1000,0.16,0.09,"sine",0.6]],"mic-pop":[["tone",160,70,0,0.09,"sine",1],["noise",0,0.08,"lowpass",900,300,0.55,0.9],["tone",880,1320,0.1,0.09,"sine",0.3]],"scanner-beep":[["noise",0,0.05,"bandpass",2800,3400,0.3,3],["tone",1975,1975,0.03,0.13,"square",0.32]],"engine-purr":[["tone",70,150,0,0.32,"sawtooth",0.32],["tone",140,300,0,0.3,"square",0.12],["noise",0,0.32,"lowpass",600,1400,0.4,1.2]],"sizzle-pop":[["noise",0,0.3,"highpass",4200,5600,0.45,0.7],["tone",900,1400,0.05,0.04,"sine",0.45],["tone",1200,1700,0.17,0.035,"sine",0.35]],"drill-whir":[["tone",180,620,0,0.34,"sawtooth",0.24],["tone",360,1240,0,0.34,"triangle",0.18],["noise",0,0.34,"bandpass",900,2600,0.38,2]],"snip-snap":[["noise",0,0.035,"bandpass",4200,3000,0.85,3],["tone",2600,1600,0,0.03,"triangle",0.3],["noise",0.11,0.035,"bandpass",4600,3200,0.8,3]],"power-up":[["tone",330,1320,0,0.26,"triangle",0.55],["tone",660,2640,0.05,0.22,"sine",0.3],["tone",1318.5,1318.5,0.26,0.1,"sine",0.45]]};

/** icon id (or "emoji:<id>") → [material, panStart, panEnd] */
const PROFILES: Record<string, [string, number, number]> = {"home":["bubble-pop",-0.1,0.1],"search":["swoosh-glide",-0.45,0.45],"menu":["ratchet-tick",-0.35,0.35],"compass":["ratchet-tick",-0.3,0.3],"grid":["micro-click",-0.25,0.25],"layers":["page-flip",0,0],"sidebar":["swoosh-glide",-0.5,0.1],"arrow-up":["swoosh-glide",0,0],"external-link":["swoosh-glide",-0.3,0.55],"filter":["lid-clatter",-0.2,0.2],"sliders":["micro-click",-0.4,0.4],"bookmark":["page-flip",0,0],"location-pin":["water-bloop",0,0],"globe":["swoosh-glide",-0.5,0.5],"fast-forward":["swoosh-glide",-0.55,0.65],"airplane":["rocket-thrust",-0.65,0.65],"user":["mascot-chirp",0,0],"users":["bubble-pop",-0.25,0.25],"mail":["page-flip",-0.15,0.15],"chat":["bubble-pop",-0.25,0.25],"bell":["brass-bell",-0.55,0.55],"phone":["brass-bell",-0.35,0.35],"send":["swoosh-glide",-0.5,0.65],"share":["marimba-triad",-0.3,0.3],"megaphone":["brass-bell",-0.2,0.5],"thumbs-up":["bubble-pop",0,0],"heart":["heartbeat",0,0],"star":["marimba-triad",-0.2,0.2],"handshake":["bubble-pop",-0.2,0.2],"headset":["micro-click",-0.4,0.4],"video":["micro-click",0,0],"award":["marimba-triad",0,0],"cart":["ratchet-tick",-0.4,0.45],"bag":["page-flip",-0.3,0.3],"wallet":["coin-clink",0,0],"credit-card":["micro-click",-0.25,0.25],"tag":["lid-clatter",-0.35,0.35],"gift":["marimba-triad",-0.2,0.2],"truck":["swoosh-glide",-0.6,0.6],"receipt":["page-flip",0,0],"chart-bar":["marimba-triad",-0.4,0.4],"trending-up":["marimba-triad",-0.4,0.5],"coins":["coin-clink",-0.2,0.2],"trophy":["marimba-triad",0,0],"piggy-bank":["coin-clink",0,0],"money-bag":["coin-clink",-0.15,0.15],"presentation":["page-flip",-0.3,0.3],"diagram":["ratchet-tick",-0.35,0.35],"folder":["page-flip",0,0],"file-text":["page-flip",-0.2,0.2],"calendar":["page-flip",-0.2,0.2],"clock":["ratchet-tick",-0.15,0.15],"check-circle":["marimba-triad",0,0],"upload":["swoosh-glide",0,0],"download":["water-bloop",0,0],"cloud":["water-bloop",-0.25,0.25],"code":["micro-click",-0.3,0.3],"terminal":["micro-click",0,0],"database":["ratchet-tick",0,0],"settings":["ratchet-tick",-0.25,0.25],"lightbulb":["spark-zap",0,0],"target":["bubble-pop",0,0],"checklist":["micro-click",-0.2,0.2],"book":["page-flip",-0.35,0.35],"laptop":["micro-click",0,0],"mortarboard":["marimba-triad",-0.25,0.25],"lock":["shackle-snap",0,0],"shield":["shackle-snap",0,0],"key":["coin-clink",-0.2,0.2],"eye":["bubble-pop",0,0],"sparkles":["marimba-triad",-0.35,0.35],"zap":["spark-zap",-0.3,0.3],"flame":["flame-whoosh",-0.15,0.15],"refresh":["swoosh-glide",-0.45,0.45],"trash":["lid-clatter",0,0],"edit":["page-flip",-0.25,0.25],"plus-circle":["bubble-pop",0,0],"play":["micro-click",0,0],"rocket":["rocket-thrust",-0.45,0.55],"mouse-click":["micro-click",0,0],"coffee":["ceramic-steam",-0.15,0.15],"music":["kalimba-chord",-0.35,0.35],"sun-cloud":["water-bloop",-0.3,0.3],"cpu":["spark-zap",-0.2,0.2],"bot":["retro-chirp",-0.2,0.2],"brain":["spark-zap",-0.25,0.25],"wand-ai":["marimba-triad",-0.4,0.5],"prompt-spark":["micro-click",-0.15,0.15],"workflow-nodes":["marimba-triad",-0.45,0.45],"webhook":["ratchet-tick",-0.35,0.35],"api-plug":["shackle-snap",-0.3,0.4],"key-passkey":["coin-clink",-0.2,0.2],"fingerprint":["scanner-beep",0,0],"qr-code":["scanner-beep",-0.1,0.1],"kanban":["micro-click",-0.4,0.4],"bug":["retro-chirp",-0.5,0.5],"git-branch":["ratchet-tick",-0.35,0.35],"command-palette":["micro-click",-0.2,0.2],"barcode":["scanner-beep",-0.3,0.3],"storefront":["brass-bell",-0.25,0.25],"package-box":["page-flip",-0.15,0.15],"return-box":["swoosh-glide",0.45,-0.45],"coupon":["snip-snap",-0.3,0.3],"invoice":["page-flip",0,0],"bank":["shackle-snap",-0.1,0.1],"bitcoin":["coin-clink",-0.35,0.35],"pie-chart":["marimba-triad",-0.25,0.25],"shield-pay":["shackle-snap",0,0],"diamond-pro":["marimba-triad",-0.3,0.3],"crown-vip":["kalimba-chord",-0.2,0.2],"utensils":["metal-clank",-0.25,0.25],"burger":["sizzle-pop",-0.15,0.15],"ramen":["ceramic-steam",-0.15,0.15],"pizza":["sizzle-pop",-0.2,0.2],"cake":["flame-whoosh",0,0],"boba-cup":["liquid-glug",-0.1,0.1],"chef-hat":["lid-clatter",-0.2,0.2],"scooter-delivery":["engine-purr",-0.7,0.7],"timer-kitchen":["brass-bell",-0.2,0.2],"recipe-book":["page-flip",-0.3,0.3],"hard-hat":["lid-clatter",0,0],"wrench":["metal-clank",-0.3,0.3],"hammer":["metal-clank",0.2,-0.2],"crane":["ratchet-tick",-0.2,0.3],"blueprint":["page-flip",-0.4,0.4],"cone-hazard":["lid-clatter",-0.25,0.25],"truck-dump":["engine-purr",-0.65,0.65],"ruler-measure":["ratchet-tick",0.5,-0.5],"drill":["drill-whir",-0.15,0.15],"vest-safety":["page-flip",-0.2,0.2],"heart-pulse":["monitor-beep",0,0],"dumbbell":["metal-clank",-0.3,0.3],"water-bottle":["liquid-glug",-0.1,0.1],"apple-health":["bubble-pop",0,0],"meditation":["kalimba-chord",-0.4,0.4],"sleep-moon":["kalimba-chord",-0.3,0.3],"pill-capsule":["lid-clatter",-0.3,0.3],"stethoscope":["monitor-beep",-0.15,0.15],"running-shoe":["swoosh-glide",-0.6,0.6],"fire-calories":["flame-whoosh",-0.15,0.15],"camera":["camera-shutter",0,0],"mic":["mic-pop",0,0],"headphones":["kalimba-chord",-0.75,0.75],"image-gallery":["page-flip",-0.3,0.3],"palette-brush":["page-flip",-0.3,0.4],"scissors":["snip-snap",-0.2,0.2],"film-reel":["ratchet-tick",-0.35,0.35],"podcast":["mic-pop",-0.2,0.2],"link-chain":["coin-clink",-0.25,0.25],"rss-feed":["marimba-triad",-0.3,0.3],"gamepad":["retro-chirp",-0.35,0.35],"sword-quest":["metal-clank",-0.5,0.5],"potion":["liquid-glug",-0.15,0.15],"chest-loot":["power-up",-0.2,0.2],"compass-map":["page-flip",-0.45,0.45],"tent-camp":["page-flip",-0.25,0.25],"car":["engine-purr",-0.7,0.7],"umbrella":["swoosh-glide",-0.2,0.2],"battery-charge":["power-up",-0.2,0.2],"wifi-signal":["scanner-beep",-0.3,0.3],"emoji:happy":["mascot-chirp",-0.1,0.1],"emoji:love":["heartbeat",0,0],"emoji:fire":["flame-whoosh",-0.15,0.15],"emoji:party":["marimba-triad",-0.5,0.5],"emoji:clap":["micro-click",-0.3,0.3],"emoji:chef-kiss":["bubble-pop",0,0],"emoji:rocket-hype":["rocket-thrust",-0.5,0.6],"emoji:ship-it":["power-up",-0.3,0.3],"emoji:hundred":["coin-clink",-0.2,0.2],"emoji:mind-blown":["spark-zap",-0.4,0.4],"emoji:cool-shades":["swoosh-glide",0,0],"emoji:coffee-time":["ceramic-steam",-0.15,0.15],"emoji:cry-laugh":["retro-chirp",-0.3,0.3],"emoji:thinking":["ratchet-tick",-0.2,0.2],"emoji:pleading":["water-bloop",0,0],"emoji:wink":["mascot-chirp",0.1,0.3],"emoji:sleepy":["kalimba-chord",-0.3,0.3],"emoji:salute":["shackle-snap",0,0],"emoji:shocked":["spark-zap",-0.2,0.2],"emoji:sweat":["water-bloop",0.2,0],"emoji:angry":["lid-clatter",-0.2,0.2],"emoji:bug-panic":["monitor-beep",-0.5,0.5],"emoji:gg":["retro-chirp",-0.3,0.3],"emoji:sparkle":["marimba-triad",-0.35,0.35]};

let ctx: AudioContext | null = null;
let limiter: DynamicsCompressorNode | null = null;
let globalVol = 0.72;
let unlocked = false;
let lastMs = 0;
let burst = 0;

if (typeof window !== "undefined") {
  const unlock = () => {
    unlocked = true;
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  };
  window.addEventListener("pointerdown", unlock, { once: true, passive: true });
  window.addEventListener("keydown", unlock, { once: true, passive: true });
}

export function setSpatialAudioVolume(vol: number): void {
  globalVol = Math.max(0, Math.min(1, vol));
}

export function getIconSoundMaterial(iconId: string): string {
  return (PROFILES[iconId] ?? ["bubble-pop", -0.15, 0.15])[0];
}

export function playSpatialIconSound(
  iconId: string,
  options?: { volume?: number; element?: HTMLElement | null }
): void {
  const vol = options?.volume ?? 1;
  if (typeof window === "undefined" || globalVol <= 0.001 || vol <= 0.001) return;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!ctx) {
    ctx = new Ctor();
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 18;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;
    limiter.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    if (!unlocked) return; // autoplay-safe: never queue sounds before a user gesture
    ctx.resume().catch(() => {});
  }
  const ac = ctx;
  const out = limiter!;

  const nowMs = performance.now();
  burst = nowMs - lastMs < 140 ? Math.min(8, burst + 1) : Math.max(0, burst - 1);
  lastMs = nowMs;
  const gain = Math.min(0.65, globalVol * vol * Math.max(0.32, 1 - burst * 0.11) * 0.42);
  const t0 = ac.currentTime;
  const [material, panA, panB] = PROFILES[iconId] ?? ["bubble-pop", -0.15, 0.15];

  let screenPan = 0;
  if (options?.element && window.innerWidth > 0) {
    const r = options.element.getBoundingClientRect();
    screenPan = Math.max(-0.35, Math.min(0.35, ((r.left + r.width * 0.5) / window.innerWidth - 0.5) * 0.7));
  }
  const clampPan = (v: number) => Math.max(-0.92, Math.min(0.92, v));
  const panner = ac.createStereoPanner();
  panner.pan.setValueAtTime(clampPan(panA * 0.65 + screenPan), t0);
  panner.pan.linearRampToValueAtTime(clampPan(panB * 0.65 + screenPan), t0 + 0.24);
  panner.connect(out);

  for (const step of RECIPES[material] ?? RECIPES["bubble-pop"]) {
    if (step[0] === "tone") {
      const [, f1, f2, delay, dur, type, amp] = step;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, t0 + delay);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + delay + dur);
      g.gain.setValueAtTime(0.0001, t0 + delay);
      g.gain.linearRampToValueAtTime(amp * gain, t0 + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      osc.connect(g);
      g.connect(panner);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + dur + 0.02);
    } else {
      const [, delay, dur, filterType, f1, f2, amp, q] = step;
      const len = Math.max(1, Math.floor(ac.sampleRate * (dur + 0.05)));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const flt = ac.createBiquadFilter();
      flt.type = filterType;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(f1, t0 + delay);
      if (f2 !== f1) flt.frequency.exponentialRampToValueAtTime(Math.max(80, f2), t0 + delay + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0 + delay);
      g.gain.linearRampToValueAtTime(amp * gain, t0 + delay + Math.min(0.02, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(panner);
      src.start(t0 + delay);
      src.stop(t0 + delay + dur + 0.03);
    }
  }
}
