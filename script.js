const glow = document.querySelector(".page-glow");

if (glow && window.matchMedia("(pointer: fine)").matches) {
  window.addEventListener("pointermove", (event) => {
    glow.style.setProperty("--glow-x", `${event.clientX}px`);
    glow.style.setProperty("--glow-y", `${event.clientY}px`);
  });
}

const featureImage = document.querySelector(".leaf-image");
const featureImageOverlay = document.querySelector(".leaf-image-overlay");
const imageCaption = document.querySelector(".image-caption");
const trackRows = document.querySelectorAll(".track-row");
let activeFeatureImage = featureImage;
let inactiveFeatureImage = featureImageOverlay;
let isImageTransitioning = false;
let queuedTrackImage = null;

if (featureImage && featureImageOverlay) {
  featureImage.classList.add("is-active");
}

const formatAudioTime = (seconds) => {
  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

const showTrackTitle = (row) => {
  if (!imageCaption) return;

  const trackTitle = row.querySelector(".track-select")?.textContent.trim();
  if (trackTitle) imageCaption.textContent = trackTitle;
};

const showTrackImage = (trackImage) => {
  if (isImageTransitioning) {
    queuedTrackImage = trackImage;
    return;
  }

  if (trackImage.src === activeFeatureImage.src) return;

  inactiveFeatureImage.src = trackImage.src;
  inactiveFeatureImage.alt = trackImage.alt;
  inactiveFeatureImage.removeAttribute("aria-hidden");
  activeFeatureImage.alt = "";
  activeFeatureImage.setAttribute("aria-hidden", "true");

  const incomingImage = inactiveFeatureImage;
  isImageTransitioning = true;
  inactiveFeatureImage.classList.add("is-active");
  activeFeatureImage.classList.remove("is-active");
  [activeFeatureImage, inactiveFeatureImage] = [inactiveFeatureImage, activeFeatureImage];

  const onTransitionEnd = (event) => {
    if (event.propertyName !== "opacity") return;

    incomingImage.removeEventListener("transitionend", onTransitionEnd);
    isImageTransitioning = false;

    if (queuedTrackImage) {
      const nextTrackImage = queuedTrackImage;
      queuedTrackImage = null;
      showTrackImage(nextTrackImage);
    }
  };

  incomingImage.addEventListener("transitionend", onTransitionEnd);
};

trackRows.forEach((row) => {
  const trackImage = row.querySelector(".track-image");
  const playButton = row.querySelector(".track-play");
  const audio = row.querySelector(".track-audio");
  const seekBar = row.querySelector(".track-seek");
  const currentTimeLabel = row.querySelector(".track-current");
  const durationLabel = row.querySelector(".track-duration");

  const selectTrack = () => {
    showTrackImage(trackImage);
    trackRows.forEach((track) => {
      const isSelected = track === row;
      track.classList.toggle("is-selected", isSelected);
      track.querySelector(".track-select").setAttribute("aria-pressed", String(isSelected));
    });
  };

  row.addEventListener("click", selectTrack);

  if (playButton && audio) {
    const playIcon = playButton.querySelector(".track-play-icon");
    const playLabel = playButton.querySelector(".track-play-label");
    const trackTitle = row.querySelector(".track-select").textContent.trim();

    const updatePlayButton = () => {
      const isPlaying = !audio.paused && !audio.ended;
      row.classList.toggle("is-playing", isPlaying);
      playButton.setAttribute("aria-pressed", String(isPlaying));
      playButton.setAttribute(
        "aria-label",
        `${audio.ended ? "Replay" : isPlaying ? "Pause" : "Play"} ${trackTitle}`
      );
      playIcon.textContent = isPlaying ? "Ⅱ" : "▶";
      playLabel.textContent = audio.ended ? "REPLAY" : isPlaying ? "PAUSE" : "PLAY SAMPLE";
    };

    playButton.addEventListener("click", async (event) => {
      event.stopPropagation();

      if (!audio.paused && !audio.ended) {
        audio.pause();
        return;
      }

      if (audio.ended) audio.currentTime = 0;

      try {
        await audio.play();
      } catch (error) {
        console.error(`Unable to play the ${trackTitle} sample.`, error);
      }
    });

    audio.addEventListener("play", updatePlayButton);
    audio.addEventListener("pause", updatePlayButton);
    audio.addEventListener("ended", updatePlayButton);

    const updateTimeline = () => {
      const duration = audio.duration;
      const currentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const hasDuration = Number.isFinite(duration) && duration > 0;

      seekBar.disabled = !hasDuration;
      seekBar.max = hasDuration ? String(duration) : "0";
      seekBar.value = hasDuration ? String(Math.min(currentTime, duration)) : "0";
      seekBar.style.setProperty("--progress", `${hasDuration ? (currentTime / duration) * 100 : 0}%`);
      seekBar.setAttribute(
        "aria-valuetext",
        `${formatAudioTime(currentTime)} of ${hasDuration ? formatAudioTime(duration) : "unknown duration"}`
      );
      currentTimeLabel.textContent = formatAudioTime(currentTime);
      durationLabel.textContent = hasDuration ? formatAudioTime(duration) : "--:--";
    };

    seekBar.addEventListener("input", () => {
      audio.currentTime = Number(seekBar.value);
      updateTimeline();
    });

    audio.addEventListener("loadedmetadata", updateTimeline);
    audio.addEventListener("durationchange", updateTimeline);
    audio.addEventListener("timeupdate", updateTimeline);
    audio.addEventListener("seeked", updateTimeline);
    updateTimeline();
  }
});

const playlistAudios = Array.from(document.querySelectorAll(".track-audio"));

const selectTrackByAudio = (audio) => {
  const row = audio.closest(".track-row");
  if (!row) return;

  showTrackTitle(row);
  trackRows.forEach((track) => {
    const isSelected = track === row;
    track.classList.toggle("is-selected", isSelected);
    track.querySelector(".track-select").setAttribute("aria-pressed", String(isSelected));
  });

  showTrackImage(row.querySelector(".track-image"));
};

playlistAudios.forEach((audio, index) => {
  audio.addEventListener("play", () => {
    playlistAudios.forEach((otherAudio) => {
      if (otherAudio !== audio && !otherAudio.paused) otherAudio.pause();
    });
    selectTrackByAudio(audio);
  });

  audio.addEventListener("ended", async () => {
    const nextAudio = playlistAudios[index + 1] || playlistAudios[0];
    if (!nextAudio) return;

    nextAudio.currentTime = 0;
    try {
      await nextAudio.play();
    } catch (error) {
      console.error("Unable to continue the playlist.", error);
    }
  });
});

const startPlaylist = async () => {
  const firstAudio = playlistAudios[0];
  if (!firstAudio) return;

  const unmuteOnInteraction = () => {
    document.removeEventListener("pointerdown", unmuteOnInteraction);
    document.removeEventListener("keydown", unmuteOnInteraction);
    firstAudio.muted = false;
  };

  document.addEventListener("pointerdown", unmuteOnInteraction, { once: true });
  document.addEventListener("keydown", unmuteOnInteraction, { once: true });

  try {
    await firstAudio.play();
  } catch (error) {
    const startOnInteraction = () => {
      document.removeEventListener("pointerdown", startOnInteraction);
      document.removeEventListener("keydown", startOnInteraction);
      firstAudio.muted = false;
      firstAudio.play().catch((playError) => {
        console.error("Unable to start the playlist.", playError);
      });
    };

    document.addEventListener("pointerdown", startOnInteraction, { once: true });
    document.addEventListener("keydown", startOnInteraction, { once: true });
  }
};

startPlaylist();

const initializeSoundField = (soundField) => {
  if (!window.p5) {
    console.error("p5.js failed to load; this hero's interactive sound field is unavailable.");
    return;
  }

  const canvasHost = soundField.querySelector(".field-canvas");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 0;
  let pointerActive = false;

  const sketch = new window.p5((p) => {
    p.setup = () => {
      const canvas = p.createCanvas(canvasHost.clientWidth, canvasHost.clientHeight);
      canvas.parent(canvasHost);
      canvas.elt.setAttribute("aria-hidden", "true");
      p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
      p.frameRate(30);
      if (reduceMotion) p.noLoop();
    };

    p.draw = () => {
      p.clear();
      p.translate(p.width / 2, p.height / 2);

      const pointerX = p.mouseX - p.width / 2;
      const pointerY = p.mouseY - p.height / 2;
      const influence = pointerActive && p.mouseX >= 0 && p.mouseX <= p.width
        && p.mouseY >= 0 && p.mouseY <= p.height;
      const lineCount = 15;

      for (let line = 0; line < lineCount; line += 1) {
        const baseY = (line / (lineCount - 1) - 0.5) * p.height * 0.78;
        const phase = time * 0.8 + line * 0.36;
        p.noFill();
        p.stroke(line % 5 === 2 ? 236 : 184, line % 5 === 2 ? 139 : 199, line % 5 === 2 ? 176 : 164, 32 + (line % 4) * 8);
        p.strokeWeight(line % 5 === 2 ? 1.2 : 0.8);
        p.beginShape();

        for (let x = -p.width / 2; x <= p.width / 2; x += 8) {
          const wave = Math.sin(x * 0.012 + phase) * 12
            + Math.sin(x * 0.024 - phase * 0.6 + line) * 4
            + (p.noise(x * 0.002 + 16, line * 0.13, time * 0.35) - 0.5) * 14;
          let displacement = 0;

          if (influence) {
            const distance = p.dist(x, baseY + wave, pointerX, pointerY);
            displacement += Math.max(0, 1 - distance / 170) * Math.sin(x * 0.025 + phase) * 26;
          }

          p.vertex(x, baseY + wave + displacement);
        }

        p.endShape();
      }

      if (!reduceMotion) time += 0.012;
    };

    p.mouseMoved = () => {
      pointerActive = true;
      if (reduceMotion) p.redraw();
    };

    p.mouseOut = () => {
      pointerActive = false;
      if (reduceMotion) p.redraw();
    };

    p.touchMoved = () => {
      pointerActive = true;
      if (reduceMotion) p.redraw();
      return false;
    };

    p.touchEnded = () => {
      pointerActive = false;
      if (reduceMotion) p.redraw();
      return false;
    };
  });

  const resizeObserver = new ResizeObserver(() => {
    sketch.resizeCanvas(canvasHost.clientWidth, canvasHost.clientHeight);
    if (reduceMotion) sketch.redraw();
  });
  resizeObserver.observe(canvasHost);
};

const initializeSoundFields = (root = document) => {
  root.querySelectorAll("[data-sound-field]").forEach(initializeSoundField);
};

initializeSoundFields();

const initialPage = document.body.classList.contains("about-page") ? "about" : "home";
let currentPage = initialPage;
const pageUrls = {
  home: new URL("index.html", window.location.href),
  about: new URL("about.html", window.location.href)
};
const homePaths = new Set([pageUrls.home.pathname]);
const aboutPaths = new Set([pageUrls.about.pathname]);
if (initialPage === "home") homePaths.add(window.location.pathname);
if (initialPage === "about") aboutPaths.add(window.location.pathname);
const pages = new Map([[initialPage, document.querySelector("main")]]);
const initializedSoundPages = new Set([initialPage]);
const pageDetails = new Map([[
  initialPage,
  {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.content
  }
]]);
const siteNav = document.querySelector(".site-nav");
const recordingsLink = siteNav?.querySelector("a:first-child");
const aboutLink = siteNav?.querySelector(".nav-about");

const findPageForUrl = (url) => {
  if (homePaths.has(url.pathname)) return "home";
  if (aboutPaths.has(url.pathname)) return "about";
  return null;
};

const loadPage = async (page) => {
  if (pages.has(page)) return pages.get(page);

  const response = await fetch(pageUrls[page]);
  if (!response.ok) throw new Error(`Unable to load ${pageUrls[page]} (${response.status}).`);

  const pageDocument = new DOMParser().parseFromString(await response.text(), "text/html");
  const main = pageDocument.querySelector("main");
  if (!main) throw new Error(`The ${pageUrls[page]} page does not contain a main section.`);

  main.hidden = true;
  document.querySelector(".site-footer").before(main);
  pages.set(page, main);
  pageDetails.set(page, {
    title: pageDocument.title,
    description: pageDocument.querySelector('meta[name="description"]')?.content
  });
  return main;
};

const showPage = (page) => {
  for (const [pageName, main] of pages) {
    main.hidden = pageName !== page;
  }

  currentPage = page;
  document.body.classList.toggle("about-page", page === "about");
  document.title = pageDetails.get(page).title;

  const description = pageDetails.get(page).description;
  if (description) document.querySelector('meta[name="description"]').content = description;

  if (recordingsLink) {
    recordingsLink.href = page === "about" ? "index.html#tracks" : "#tracks";
    if (page === "home") recordingsLink.setAttribute("aria-current", "page");
    else recordingsLink.removeAttribute("aria-current");
  }

  if (aboutLink) {
    aboutLink.classList.toggle("is-current", page === "about");
    if (page === "about") aboutLink.setAttribute("aria-current", "page");
    else aboutLink.removeAttribute("aria-current");
  }

  if (!initializedSoundPages.has(page)) {
    initializeSoundFields(pages.get(page));
    initializedSoundPages.add(page);
  }
};

const navigateToPage = async (page, url, addHistory = true) => {
  if (page === "home" && playlistAudios.length === 0) {
    window.location.assign(url);
    return;
  }

  try {
    await loadPage(page);
    showPage(page);
    if (addHistory) history.pushState({ page }, "", url);

    if (url.hash) {
      requestAnimationFrame(() => {
        document.getElementById(decodeURIComponent(url.hash.slice(1)))
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else {
      window.scrollTo(0, 0);
    }
  } catch (error) {
    console.error("Unable to navigate without reloading the page.", error);
    window.location.assign(url);
  }
};

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest("a");
  if (!link || link.target && link.target !== "_self" || link.hasAttribute("download")
    || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return;

  const page = findPageForUrl(url);
  if (!page) return;
  event.preventDefault();
  navigateToPage(page, url);
});

window.addEventListener("popstate", () => {
  const url = new URL(window.location.href);
  const page = findPageForUrl(url);
  if (page) navigateToPage(page, url, false);
});
