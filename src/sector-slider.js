export function setupSectorSlider(region, count) {
  const track = region.querySelector('.sector-track');
  const previous = region.querySelector('[data-slide-prev]');
  const next = region.querySelector('[data-slide-next]');
  const play = region.querySelector('[data-slide-play]');
  const counter = region.querySelector('[data-slide-count]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let timer = null;

  function update() {
    const current = track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0;
    index = Math.min(count - 1, Math.max(0, current));
    const label = `${index + 1} / ${count}`;
    if (counter.textContent !== label) counter.textContent = label;
    previous.disabled = index === 0;
    next.disabled = index === count - 1;
  }

  function goTo(target, wrap = false) {
    const position = Math.min(count - 1, Math.max(0, target));
    track.scrollTo({
      left: position * track.clientWidth,
      behavior: reducedMotion.matches || wrap ? 'instant' : 'smooth',
    });
    if (reducedMotion.matches || wrap) update();
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    play.textContent = 'Putar otomatis';
    play.setAttribute('aria-pressed', 'false');
    counter.setAttribute('aria-live', 'polite');
  }

  function step(amount) {
    stop();
    goTo(index + amount);
  }

  track.addEventListener('scroll', update, { passive: true });
  track.addEventListener('pointerdown', stop);
  track.addEventListener('keydown', event => {
    const amount = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (amount === undefined) return;
    event.preventDefault();
    step(amount);
  });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  play.addEventListener('click', () => {
    if (timer) {
      stop();
      return;
    }
    play.textContent = 'Jeda tayangan';
    play.setAttribute('aria-pressed', 'true');
    counter.setAttribute('aria-live', 'off');
    timer = setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open]')) return;
      goTo((index + 1) % count, index === count - 1);
    }, 3500);
  });

  update();
  return stop;
}
