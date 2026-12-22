// Each study has independent films. Only the two force-study views share stage cues.
function bindStudy(study) {
  const speed = study.querySelector('.study-speed');
  let near = !('IntersectionObserver' in window);
  function prepare() {
    if (!near || !activeVideo) return;
    if (!activeVideo.poster) activeVideo.poster = activeVideo.dataset.poster;
    activeVideo.preload = 'metadata';
  }
  if (!near) {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        near = true;
        prepare();
        observer.disconnect();
      }
    }, {rootMargin: '280px'});
    observer.observe(study);
  }

  const controls = study.querySelector('.study-controls');
  const views = [...controls.querySelectorAll('[aria-controls]')];
  const stages = controls.querySelectorAll('[data-frame]');
  const transport = study.querySelector('.study-transport');
  const play = transport.querySelector('.study-play');
  const seek = transport.querySelector('input');
  const clock = transport.querySelector('output');
  const expand = transport.querySelector('.study-expand');
  let activeVideo;
  let selectedTime = null;

  function clockTime(seconds) {
    const whole = Math.floor(seconds);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }

  function updatePlayer() {
    const { paused, ended, currentTime, duration } = activeVideo;
    const total = Number.isFinite(duration) ? duration : 0;
    play.textContent = ended ? 'Replay' : paused ? 'Play' : 'Pause';
    seek.disabled = total === 0;
    seek.max = total;
    seek.value = currentTime;
    const time = clockTime(currentTime) + ' / ' + (total ? clockTime(total) : '–:––');
    clock.value = time;
    seek.setAttribute('aria-valuetext', time);
  }

  function togglePlayback() {
    if (activeVideo.paused) {
      selectedTime = null;
      activeVideo.play().catch(() => updatePlayer());
    } else {
      activeVideo.pause();
    }
  }

  function selectView(selected) {
    for (const view of views) {
      const figure = document.getElementById(view.getAttribute('aria-controls'));
      const film = figure.querySelector('video');
      const visible = view === selected;
      view.setAttribute('aria-pressed', String(visible));
      figure.hidden = !visible;
      if (visible) activeVideo = film;
      else film.pause();
    }
    activeVideo.after(transport);
    transport.hidden = Boolean(activeVideo.error);
    activeVideo.playbackRate = Number(speed.value);
    prepare();
    if (selectedTime !== null) activeVideo.currentTime = selectedTime;
    updatePlayer();
  }

  speed.addEventListener('change', () => {
    activeVideo.playbackRate = Number(speed.value);
  });
  for (const film of study.querySelectorAll('video')) {
    // Keep controls below the plot so a paused frame shows both axes.
    film.controls = false;
    film.addEventListener('play', () => {
      for (const other of document.querySelectorAll('.impact-study video')) {
        if (other !== film && !other.paused) other.pause();
      }
    });
    film.addEventListener('click', togglePlayback);
    for (const event of ['loadedmetadata', 'play', 'pause', 'ended', 'timeupdate']) {
      film.addEventListener(event, () => {
        if (activeVideo === film) updatePlayer();
      });
    }
    film.addEventListener('error', () => {
      film.controls = true;
      if (activeVideo === film) transport.hidden = true;
    });
  }
  for (const view of views) {
    view.addEventListener('click', () => {
      selectView(view);
      // Update the address without scrolling away from the comparison controls.
      const id = view.getAttribute('aria-controls');
      try { history.replaceState(null, '', '#' + id); } catch { /* local files */ }
    });
  }

  // Each cue was checked in both 30 fps clips. The force film then
  // holds at lift-off, so equal playback times can diverge afterwards.
  for (const stage of stages) {
    stage.addEventListener('click', () => {
      activeVideo.pause();
      selectedTime = (Number(stage.dataset.frame) + 0.5) / 30;
      activeVideo.currentTime = selectedTime;
    });
  }

  play.addEventListener('click', togglePlayback);
  seek.addEventListener('input', () => {
    selectedTime = null;
    activeVideo.currentTime = Number(seek.value);
  });
  const enlarged = document.createElement('dialog');
  enlarged.className = 'study-enlarged';
  enlarged.setAttribute('aria-label', 'Enlarged simulation');
  study.append(enlarged);

  function moveScreen(destination) {
    const screen = activeVideo.parentElement;
    const playing = !activeVideo.paused;
    destination.prepend(screen);
    if (playing) activeVideo.play().catch(updatePlayer);
  }

  enlarged.addEventListener('close', () => {
    moveScreen(study.querySelector('figure:not([hidden])'));
    expand.textContent = 'Enlarge';
    expand.focus({ preventScroll: true });
  });

  expand.addEventListener('click', async () => {
    if (enlarged.open) return enlarged.close();
    if (document.fullscreenElement) return document.exitFullscreen();

    // Embedded browsers may decline full screen. Keep the graph and
    // the controls together in an in-page viewer in that case.
    if (document.fullscreenEnabled) {
      try {
        await activeVideo.parentElement.requestFullscreen();
        return;
      } catch {
        // Continue with the in-page viewer.
      }
    }
    moveScreen(enlarged);
    expand.textContent = 'Close';
    enlarged.showModal();
  });
  document.addEventListener('fullscreenchange', () => {
    expand.textContent = study.contains(document.fullscreenElement) ? 'Exit full screen' : 'Enlarge';
  });

  function viewForHash() {
    return views.find(view => view.getAttribute('aria-controls') === location.hash.slice(1));
  }

  function followFragment() {
    const view = viewForHash();
    if (!view) return;
    if (enlarged.open) enlarged.close();
    selectView(view);
    // The target figure may have been hidden when the browser tried to scroll.
    study.scrollIntoView({block: 'start', behavior: 'instant'});
  }

  selectView(viewForHash() || views[0]);
  controls.hidden = false;
  window.addEventListener('hashchange', followFragment);
  if (document.readyState === 'complete') followFragment();
  else window.addEventListener('load', followFragment, { once: true });
}
document.querySelectorAll('.impact-study').forEach(bindStudy);
