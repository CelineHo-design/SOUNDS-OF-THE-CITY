const glow = document.querySelector(".page-glow");

if (glow && window.matchMedia("(pointer: fine)").matches) {
  window.addEventListener("pointermove", (event) => {
    glow.style.setProperty("--glow-x", `${event.clientX}px`);
    glow.style.setProperty("--glow-y", `${event.clientY}px`);
  });
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

const featureImage = document.querySelector(".leaf-image");
const featureImageOverlay = document.querySelector(".leaf-image-overlay");
const trackRows = document.querySelectorAll(".track-row");
let activeFeatureImage = featureImage;
let inactiveFeatureImage = featureImageOverlay;
let isImageTransitioning = false;
let queuedTrackImage = null;

if (featureImage && featureImageOverlay) {
  featureImage.classList.add("is-active");
}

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
  }
});

document.querySelectorAll("[data-sound-field]").forEach((soundField) => {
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
});
