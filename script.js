/* =====================================================================
   SCRIPT.JS — what MOVES on the website (the same file for every page)

   You don't need to change this file to edit texts or images.
   Each part only runs on the page that has the right elements.

   1. Scale the 1440 x 900 page to fit the screen   (every page)
   2. Homepage: show images when you hover a project
   3. Video controls: fullscreen, play / pause, volume
   4. The Notebook: hover / click the titles to see the photos
   5. LRB Newspaper: scroll the right side, click a page = the spread fullscreen
   6. Homepage intro: yellow screen, then the underlines
   7. Clicking a link inside the site: a 0.1 s fade + a note so the intro is skipped

   HOW JAVASCRIPT WORKS HERE (30 seconds)
   - document.querySelector(".x")    = find ONE element in the HTML
   - document.querySelectorAll(".x") = find ALL of them
   - el.addEventListener("click", ...) = "when this is clicked, do ..."
   - Lines starting with // are comments.
   ===================================================================== */



/* ---------------------------------------------------------------------
   1. FIT THE PAGE TO THE BROWSER WINDOW
   - The width always fills the window (sizes = the same as fullscreen).
   - The height of the window changes (tabs, address bar...), so:
       near the TOP     -> keeps its distance from the top
       near the BOTTOM  -> keeps its distance from the bottom
       in the MIDDLE    -> moves along proportionally
   - Things with the same data-block="name" move together as one group.
   - If the window is so short that things would overlap,
     everything shrinks a tiny bit instead (thin white bands at the sides).
   --------------------------------------------------------------------- */
const DESIGN_W = 1440;    // your InDesign page
const DESIGN_H = 900;

const stage = document.querySelector(".stage");

// 1a. find everything that can move (and remember where it was in InDesign)
function collectUnits() {
  const leaves = [];
  Array.from(stage.children).forEach(function (el) {
    if (el.tagName === "AUDIO") return;
    // full-page containers: their children move, not the container itself
    if (el.classList.contains("hover-group") || el.classList.contains("screens")) {
      Array.from(el.children).forEach(function (child) { leaves.push({ el: child, overlay: el.classList.contains("hover-group") }); });
    } else {
      leaves.push({ el: el, overlay: false });
    }
  });

  const zoom = stage.getBoundingClientRect().width / DESIGN_W;
  const stageTop = stage.getBoundingClientRect().top;
  leaves.forEach(function (leaf) {
    leaf.el.style.translate = "";
    let box = leaf.el.getBoundingClientRect();
    // for text, measure the letters themselves (not the empty space in the text box)
    if (/^(P|H1|DIV|A|NAV)$/.test(leaf.el.tagName) && !leaf.el.querySelector("img, video, button")) {
      const range = document.createRange();
      range.selectNodeContents(leaf.el);
      const r = range.getBoundingClientRect();
      if (r.width > 0) box = r;
    }
    leaf.top    = (box.top - stageTop) / zoom;
    leaf.bottom = (box.bottom - stageTop) / zoom;
    leaf.left   = box.left / zoom;
    leaf.right  = box.right / zoom;
    leaf.fill   = leaf.el.dataset.anchor === "fill";     // e.g. the LRB scroller: always full height
  });

  // group the leaves into blocks (same data-block = same block)
  const blocks = {};
  leaves.forEach(function (leaf, i) {
    const key = leaf.el.dataset.block || ("single-" + i);
    if (!blocks[key]) blocks[key] = { leaves: [], top: Infinity, bottom: -Infinity };
    blocks[key].leaves.push(leaf);
    blocks[key].top    = Math.min(blocks[key].top, leaf.top);
    blocks[key].bottom = Math.max(blocks[key].bottom, leaf.bottom);
  });
  return { leaves: leaves, blocks: Object.values(blocks) };
}

// 1b. how far a block moves when the page is "height" tall instead of 900
//     (we look at the middle of the block: top third, bottom third, or in between)
function shiftFor(block, height) {
  const extra  = height - DESIGN_H;                       // negative = shorter window
  const middle = (block.top + block.bottom) / 2;
  if (middle <= DESIGN_H / 3) return 0;                   // near the top: stays
  if (middle >= DESIGN_H * 2 / 3) return extra;           // near the bottom: follows the bottom
  return extra * (middle / DESIGN_H);                     // in the middle: proportional
}

// 1c. would anything overlap that didn't overlap in InDesign?
function overlaps(units, height) {
  const placed = [];
  units.blocks.forEach(function (block) {
    const s = shiftFor(block, height);
    block.leaves.forEach(function (l) {
      if (!l.overlay && !l.fill) placed.push({ l: l, top: l.top + s, bottom: l.bottom + s });
    });
  });
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i], b = placed[j];
      const sideBySide = a.l.right <= b.l.left || b.l.right <= a.l.left;
      const wereApart  = a.l.bottom <= b.l.top || b.l.bottom <= a.l.top;
      const nowTouch   = !(a.bottom <= b.top || b.bottom <= a.top);
      if (!sideBySide && wereApart && nowTouch) return true;
    }
  }
  return false;
}

let units = null;

function fitToScreen() {
  if (!units) {
    document.documentElement.style.setProperty("--zoom", window.innerWidth / DESIGN_W);
    stage.style.height = DESIGN_H + "px";
    units = collectUnits();
  }

  // 1. the page height that fits the window when the width fills the screen
  let height = window.innerHeight / (window.innerWidth / DESIGN_W);

  // 2. if things would overlap at that height, the layout needs a bit more height
  let needed = height;
  while (needed < DESIGN_H && overlaps(units, needed)) needed += 2;

  // 3. normally: width fills the screen. Only if more height is needed,
  //    everything shrinks a tiny bit (thin white bands left and right) instead of scrolling.
  const zoom = Math.min(window.innerWidth / DESIGN_W, window.innerHeight / needed);
  height = window.innerHeight / zoom;
  document.documentElement.style.setProperty("--zoom", zoom);
  stage.style.height = height + "px";

  units.blocks.forEach(function (block) {
    const s = shiftFor(block, height);
    block.leaves.forEach(function (l) {
      if (l.fill) { l.el.style.height = height + "px"; return; }
      l.el.style.translate = s ? "0 " + s.toFixed(2) + "px" : "";
    });
  });
}

// measure after the font has loaded (text sizes depend on it)
document.fonts.ready.then(fitToScreen);
window.addEventListener("resize", fitToScreen);



/* ---------------------------------------------------------------------
   2. HOMEPAGE: HOVER A PROJECT TITLE = ITS IMAGES APPEAR
   Each title has data-show="name", each image group has data-group="name".
   --------------------------------------------------------------------- */
document.querySelectorAll("[data-show]").forEach(function (link) {
  const group = document.querySelector('[data-group="' + link.dataset.show + '"]');
  if (!group) return;
  link.addEventListener("mouseenter", function () { group.classList.add("visible"); });
  link.addEventListener("mouseleave", function () { group.classList.remove("visible"); });
});



/* ---------------------------------------------------------------------
   3. VIDEO CONTROLS
   A block with class="player" has:
     - a fullscreen button   (class="fullscreen-button")
     - a play/pause button   (class="play-button")
     - a volume              (class="volume")
     - one or more videos, and maybe a soundtrack (<audio>)
   --------------------------------------------------------------------- */
const VOLUME_LINES = 18;     // the number of lines ılı in your design
const START_VOLUME = 11;     // start at "medium" (11 of 18 lines heavy)

document.querySelectorAll(".player").forEach(function (player) {
  const videos     = player.querySelectorAll("video");
  const soundtrack = player.querySelector("audio");
  const playButton = player.querySelector(".play-button");
  const fullButton = player.querySelector(".fullscreen-button");
  const volume     = player.querySelector(".volume");
  const screen     = player.querySelector(".screens") || videos[0];

  // the things that make sound: the soundtrack if there is one, otherwise the video(s)
  const sound = soundtrack ? [soundtrack] : Array.from(videos);
  // the things that play/pause: everything
  const media = Array.from(videos).concat(soundtrack ? [soundtrack] : []);

  // 3a. VOLUME: draw the 18 lines (short, tall, short, short, tall, short ...)
  const lines = [];
  for (let i = 0; i < VOLUME_LINES; i++) {
    const line = document.createElement("span");
    const tall = (i % 3 === 1);                    // every middle line of 3 is tall
    line.style.left   = (Math.floor(i / 3) * 16.05 + (i % 3) * 5.35) + "px";
    line.style.height = (tall ? 18.43 : 12.5) + "px";
    volume.appendChild(line);
    lines.push(line);
  }

  function setVolume(level) {                       // level = 0 ... 18
    lines.forEach(function (line, i) { line.classList.toggle("on", i < level); });
    sound.forEach(function (m) { m.volume = level / VOLUME_LINES; });
  }
  setVolume(START_VOLUME);

  // move the mouse over the lines = change the volume
  volume.addEventListener("mousemove", function (event) {
    const box = volume.getBoundingClientRect();
    const fraction = (event.clientX - box.left) / box.width;          // 0 = left, 1 = right
    setVolume(Math.max(1, Math.min(VOLUME_LINES, Math.ceil(fraction * VOLUME_LINES))));
  });

  // 3b. PLAY / PAUSE (the icon changes, same style)
  function showPlaying(isPlaying) {
    playButton.classList.toggle("playing", isPlaying);
    playButton.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
  }
  playButton.addEventListener("click", function () {
    if (playButton.classList.contains("playing")) {
      media.forEach(function (m) { m.pause(); });
      showPlaying(false);
    } else {
      sound.forEach(function (m) { m.muted = false; });
      media.forEach(function (m) { m.play(); });
      showPlaying(true);
    }
  });
  // when a film ends, show the play icon again
  media.forEach(function (m) {
    m.addEventListener("ended", function () { if (!m.loop) showPlaying(false); });
  });

  // 3c. FULLSCREEN
  fullButton.addEventListener("click", function () {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (screen.requestFullscreen) {
      screen.requestFullscreen();
    } else if (screen.webkitEnterFullscreen) {
      screen.webkitEnterFullscreen();             // iPhone
    }
  });

  // 3d. AUTOPLAY (only when the player has data-autoplay, like Cognition in Motion):
  //     the videos start by themselves (silent). Browsers don't allow sound
  //     before you click, so we try; if it's blocked, the play button waits for you.
  if (player.hasAttribute("data-autoplay")) {
    videos.forEach(function (v) { v.muted = true; v.play(); });
    if (soundtrack) {
      soundtrack.play().then(function () { showPlaying(true); })
                       .catch(function () { showPlaying(false); });
    }
  }
});



/* ---------------------------------------------------------------------
   4. THE NOTEBOOK
   hover a title  = the photo slides in from the right
   leave          = the photo hides
   click a title  = the photo stays
   the line under the title grows from its centre (like the homepage)
   --------------------------------------------------------------------- */
const notebookTitles = document.querySelectorAll(".notebook-list button");
let pinned = null;    // the photo that stays after a click

function showPhoto(photo) {
  document.querySelectorAll(".photo-area img").forEach(function (img) {
    if (img === photo) {
      if (!img.classList.contains("show")) {
        img.classList.remove("show");
        void img.offsetWidth;                // restart the slide animation
        img.classList.add("show");
      }
    } else {
      img.classList.remove("show");
    }
  });
}

notebookTitles.forEach(function (title) {
  const photo = document.getElementById(title.dataset.photo);
  title.addEventListener("mouseenter", function () { showPhoto(photo); });

  title.addEventListener("mouseleave", function () {
    showPhoto(pinned);                       // back to the clicked photo, or nothing
  });

  title.addEventListener("click", function () {
    pinned = photo;
    showPhoto(photo);
    // the clicked title keeps its underline, the others lose it
    notebookTitles.forEach(function (other) { other.classList.toggle("pinned", other === title); });
  });
});



/* ---------------------------------------------------------------------
   5. LRB NEWSPAPER
   - scrolling anywhere on the page scrolls the newspaper on the right
   - click a newspaper page = its spread (both pages) opens fullscreen
     (pinch to zoom in, two fingers to move; click or Esc to close)
   --------------------------------------------------------------------- */
const scroller = document.querySelector(".scroller");
const fullView = document.querySelector(".fullscreen-view");

if (scroller) {
  // the mouse wheel always scrolls the right side
  window.addEventListener("wheel", function (event) {
    if (fullView && fullView.classList.contains("visible")) return;
    if (!scroller.contains(event.target)) {
      scroller.scrollTop += event.deltaY;
    }
  }, { passive: true });
}

if (fullView) {
  const left  = fullView.querySelector(".left");
  const right = fullView.querySelector(".right");
  const pages = Array.from(document.querySelectorAll(".scroller img"));

  // CLICK a page = its spread (the two pages side by side) opens fullscreen.
  // Pages go in pairs: 1+2, 3+4, 5+6, 7+8.
  pages.forEach(function (page, i) {
    page.addEventListener("click", function () {
      const first = i - (i % 2);                  // 0, 2, 4, 6 = the left page of the spread
      left.src  = pages[first].src;
      left.alt  = pages[first].alt;
      right.src = pages[first + 1].src;
      right.alt = pages[first + 1].alt;
      fullView.classList.add("visible");
    });
  });

  // ZOOM: pinch the trackpad (or Ctrl + scroll) to zoom into the spread.
  //   zoomed in  -> two fingers move around the spread
  //   not zoomed -> scrolling closes it
  // Click anywhere or press Esc to close.
  const spread = fullView.querySelector(".spread");
  let scale = 1, x = 0, y = 0;                    // how much it is zoomed and moved

  function draw() {
    spread.style.transform = "translate(" + x + "px, " + y + "px) scale(" + scale + ")";
    fullView.classList.toggle("zoomed", scale > 1);
  }
  // zoom by "factor", keeping the spot under the mouse in place
  function zoomAt(factor, mouseX, mouseY) {
    const box = spread.getBoundingClientRect();
    const originX = box.left - x, originY = box.top - y;     // where it would be without zoom
    const pointX = (mouseX - originX - x) / scale;           // the spot under the mouse, on the spread
    const pointY = (mouseY - originY - y) / scale;
    scale = Math.min(6, Math.max(1, scale * factor));        // between 1x and 6x
    if (scale === 1) { x = 0; y = 0; }
    else { x = mouseX - originX - pointX * scale; y = mouseY - originY - pointY * scale; }
    draw();
  }
  function resetZoom() { scale = 1; x = 0; y = 0; draw(); }

  function closeFullView() { fullView.classList.remove("visible"); resetZoom(); }

  fullView.addEventListener("wheel", function (event) {
    event.preventDefault();                       // stop the browser from zooming the whole page
    if (event.ctrlKey) {                          // a trackpad pinch arrives as "Ctrl + scroll"
      zoomAt(Math.exp(-event.deltaY / 100), event.clientX, event.clientY);
    } else if (scale > 1) {                       // zoomed in: move around
      x -= event.deltaX; y -= event.deltaY; draw();
    } else {
      closeFullView();                            // not zoomed: scrolling closes it
    }
  }, { passive: false });

  // Safari sends pinches as "gesture" events instead
  let gestureStart = 1;
  fullView.addEventListener("gesturestart", function (event) { event.preventDefault(); gestureStart = scale; });
  fullView.addEventListener("gesturechange", function (event) {
    event.preventDefault();
    zoomAt(gestureStart * event.scale / scale, event.clientX, event.clientY);
  });
  fullView.addEventListener("gestureend", function (event) { event.preventDefault(); });

  fullView.addEventListener("click", closeFullView);
  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeFullView();
  });
}



/* ---------------------------------------------------------------------
   6. HOMEPAGE INTRO (every refresh)
   1. the yellow screen shows, your name fades in
   2. when everything is loaded (fonts + images), it fades away
   3. every text gets its underline. They start almost together,
      but each one a little bit later (a random 0 - 0.35 s),
      so it feels alive instead of mechanical.
   --------------------------------------------------------------------- */
const intro = document.querySelector(".intro");
const skipIntro = document.documentElement.classList.contains("no-intro");   // see the top of index.html

if (intro && skipIntro) {
  document.body.classList.remove("intro-playing");
}

if (intro && !skipIntro) {
  const MIN_SHOW = 730;                          // the yellow screen stays at least 0.73 s
  const started = Date.now();

  // 1. the name fades in
  requestAnimationFrame(function () { intro.classList.add("name-in"); });

  // every text gets its own small random delay
  document.querySelectorAll(".intro-line").forEach(function (line) {
    line.style.setProperty("--d", (Math.random() * 0.35).toFixed(2) + "s");
  });

  // 2. wait for the fonts and the images, then fade the yellow away
  const loaded = new Promise(function (resolve) {
    if (document.readyState === "complete") resolve();
    else window.addEventListener("load", resolve);
  });
  Promise.all([loaded, document.fonts.ready]).then(function () {
    const wait = Math.max(0, MIN_SHOW - (Date.now() - started)) + 70;
    setTimeout(function () {
      intro.classList.add("gone");
      // 3. when the yellow is gone: the underlines
      setTimeout(function () {
        document.body.classList.add("lines-play");
        document.body.classList.remove("intro-playing");
      }, 330);                                   // starts the moment the yellow is gone, so you see the lines begin
    }, wait);
  });
}



/* ---------------------------------------------------------------------
   7. CLICKING A LINK INSIDE THE SITE
   Leaves a note for the homepage: "this visitor came from inside the site",
   so the yellow intro does not play again (see the top of index.html).
   A refresh or opening the website fresh = no note = the intro plays.
   --------------------------------------------------------------------- */
document.addEventListener("click", function (event) {
  const link = event.target.closest("a[href]");
  if (!link || link.origin !== location.origin) return;     // mailto and other websites: no note
  try { sessionStorage.setItem("came-from-site", "1"); } catch (e) {}

  // the fade: 0.1 s out, then go to the page (style.css part 8)
  if (event.metaKey || event.ctrlKey || event.shiftKey || link.target === "_blank") return;   // new tab: no fade
  if (link.hasAttribute("download")) return;                 // the PDF download: just download, stay on the page
  event.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(function () { location.href = link.href; }, 100);
});
window.addEventListener("pageshow", function (event) {
  // back button that restores the page from memory: show it again, the homepage stays as it was
  document.body.classList.remove("leaving");
  if (event.persisted) { try { sessionStorage.removeItem("came-from-site"); } catch (e) {} }
});
