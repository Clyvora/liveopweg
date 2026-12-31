/** Voice, drums and music for the last seconds of the year. Browsers only allow sound after the visitor touched the page. */
export function newYearSound() {
  let context: AudioContext | null = null, master: GainNode | null = null, hall: ConvolverNode | null = null, hiss: AudioBuffer | null = null;
  const sounds = new Map<string, AudioBuffer>();
  let muted = false, closed = false, near = false, loading = false;

  const unlock = () => {
    if (closed) return;
    if (!context) {
      try { context = new AudioContext(); } catch { return; }
      const { sampleRate } = context;
      master = context.createGain();
      master.gain.value = muted ? 0 : .8;
      const limit = context.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.ratio.value = 8;
      master.connect(limit).connect(context.destination);
      hiss = context.createBuffer(1, sampleRate * 2, sampleRate);
      const noise = hiss.getChannelData(0);
      for (let index = 0; index < noise.length; index += 1) noise[index] = Math.random() * 2 - 1;
      const echo = context.createBuffer(2, sampleRate * 2, sampleRate);
      for (const side of [0, 1]) {
        const data = echo.getChannelData(side);
        for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 3;
      }
      hall = context.createConvolver();
      hall.buffer = echo;
      const wet = context.createGain();
      wet.gain.value = .22;
      hall.connect(wet).connect(master);
    }
    // Only awake around midnight, so it costs no battery during the day.
    if (near) void context.resume();
    else void context.resume().then(() => { if (!near) return context?.suspend(); });
  };

  /** Recordings of real people. Without them only the drum counts, because a computer voice spoils the moment. */
  const prepare = async () => {
    if (!context || loading) return;
    loading = true;
    const audio = context;
    await Promise.all([...Array.from({ length: 11 }, (_, index) => String(index)), "nieuwjaar", "muziek"].map(async name => {
      try {
        const response = await fetch(`/audio/nieuwjaar/${name}.mp3`);
        if (response.ok) sounds.set(name, await audio.decodeAudioData(await response.arrayBuffer()));
      } catch { /* The drum still counts. */ }
    }));
  };
  const play = (name: string, level: number, after = 0) => {
    const recording = sounds.get(name);
    if (!recording || !context || context.state !== "running" || !master) return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = recording;
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(master);
    source.start(context.currentTime + after);
  };

  const thump = (at: number, level: number, from = 130, seconds = .32) => {
    if (!context || !master) return;
    const source = context.createOscillator(), gain = context.createGain();
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(42, at + seconds * .6);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + seconds);
    source.connect(gain).connect(master);
    source.start(at);
    source.stop(at + seconds);
  };
  const noise = (at: number, level: number, seconds: number, type: BiquadFilterType, frequency: number) => {
    if (!context || !master || !hall) return;
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = hiss;
    filter.type = type;
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + seconds);
    source.connect(filter).connect(gain);
    gain.connect(master);
    gain.connect(hall);
    source.start(at, Math.random() * .2, seconds);
  };

  return {
    unlock() {
      unlock();
      if (near) void prepare();
    },
    /** Midnight is close: fetch the sounds, which most visitors of the day never need. */
    approach() {
      if (near) return;
      near = true;
      void context?.resume();
      void prepare();
    },
    /** One second of the countdown: a drum and the spoken number. */
    count(number: number) {
      if (context?.state === "running") {
        thump(context.currentTime, .35);
        noise(context.currentTime, .06, .06, "highpass", 5_000);
      }
      play(String(number), .95);
    },
    /** A bang, the wish and then the music. */
    celebrate() {
      play("nieuwjaar", 1, .35);
      play("muziek", .7, 1.1);
      if (context?.state !== "running") return;
      const start = context.currentTime + .05;
      thump(start, .7, 170, 1.1);
      noise(start, .3, 1.8, "lowpass", 900);
    },
    mute(quiet: boolean) {
      muted = quiet;
      if (master && context) master.gain.setTargetAtTime(quiet ? 0 : .8, context.currentTime, .03);
    },
    stop() {
      closed = true;
      void context?.close();
    },
  };
}
