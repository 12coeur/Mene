/* Evol 10 — compact + diagnostic
   Version corrigée : accès limité uniquement aux photos de PHOTOS_DEFAUT
   (plus d’accès à la galerie personnelle du téléphone)
   Raccourcis clavier S (zoom) et G (glisser) retirés.
*/

(function () {
  "use strict";

  const DEFAULT_CFG = {
    jackTol: 40,
    ballTol: 20,
    ballRatio: 2.5,
    offset: 60,
    coverage: 50
  };

  const cfg = { ...DEFAULT_CFG };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const jackOptions = (expectedR) => ({
    expectedR,
    minRatio: 1 - cfg.jackTol / 100,
    maxRatio: 1 + cfg.jackTol / 100,
    maxOffsetFactor: 0.15,
    minCoverage: Math.max(0.2, cfg.coverage / 100 - 0.1)
  });

  const ballOptions = (expectedR) => ({
    expectedR,
    minRatio: 1 - cfg.ballTol / 100,
    maxRatio: 1 + cfg.ballTol / 100,
    maxOffsetFactor: cfg.offset / 100,
    minCoverage: cfg.coverage / 100
  });

  const JACK_RADIUS_MM = 1.5;

  const filesInput = document.getElementById("files");
  const gallery = document.getElementById("gallery");
  const openCvStatus = document.getElementById("opencv-status");
  const workflowStatus = document.getElementById("workflow-status");
  const calibBtn = document.getElementById("calib-btn");
  const calibStatus = document.getElementById("calib-status");
  const apnBtn = document.getElementById("apn-btn");

  // --- Sidebar ---
  const hamburgerBtn = document.getElementById("hamburger-btn");
  const sidebar = document.getElementById("sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");

  function toggleSidebar(open) {
    sidebar.classList.toggle("open", open);
    sidebarOverlay.classList.toggle("open", open);
    hamburgerBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  hamburgerBtn.addEventListener("click", () => toggleSidebar(true));
  sidebarOverlay.addEventListener("click", () => toggleSidebar(false));

  document.addEventListener("pointerdown", (e) => {
    if (!sidebar.classList.contains("open")) return;
    if (sidebar.contains(e.target) || hamburgerBtn.contains(e.target)) return;
    toggleSidebar(false);
  }, true);

  // --- Curseurs ---
  const fmt = {
    jackTol: v => `± ${v} %`,
    ballTol: v => `± ${v} %`,
    ballRatio: v => `× ${Number(v).toFixed(2)}`,
    offset: v => `${v} % du rayon`,
    coverage: v => `${v} %`
  };

  function bindTuning(key) {
    const input = document.getElementById("cfg-" + key);
    const out = document.getElementById("out-" + key);
    const sync = () => { out.textContent = fmt[key](input.value); };
    input.addEventListener("input", () => {
      cfg[key] = parseFloat(input.value);
      sync();
    });
    input.value = cfg[key];
    sync();
    return () => {
      input.value = DEFAULT_CFG[key];
      cfg[key] = DEFAULT_CFG[key];
      sync();
    };
  }

  const resetters = Object.keys(DEFAULT_CFG).map(bindTuning);
  document.getElementById("cfg-reset").addEventListener("click", () => {
    resetters.forEach(f => f());
  });

  // --- Statut OpenCV ---
  FilaplombCV.ready().then((ok) => {
    if (ok) {
      openCvStatus.textContent = "Moteur de reconnaissance prêt.";
      openCvStatus.classList.add("ready");
    } else {
      openCvStatus.textContent = "Le moteur OpenCV ne s’est pas chargé.";
      openCvStatus.classList.add("error");
    }
  });

  // --- Calibration fil à plomb ---
  function refreshCalibStatus() {
    if (!window.Filaplomb) {
      calibStatus.textContent = "Fil à plomb indisponible.";
      return;
    }
    calibStatus.textContent = Filaplomb.isCalibrated()
      ? "Fil à plomb : calibré."
      : "Fil à plomb : non calibré.";
  }

  calibBtn.addEventListener("click", async () => {
    if (!window.Filaplomb) {
      calibStatus.textContent = "Module filaplomb.js non chargé.";
      return;
    }
    calibBtn.disabled = true;
    calibBtn.innerHTML = '<span class="sablier">⏳</span> Calibration…';
    const ok = await Filaplomb.calibrate();
    calibBtn.disabled = false;
    calibBtn.textContent = "📍 Recalibrer le fil à plomb";
    refreshCalibStatus();
    if (!ok) calibStatus.textContent = "Capteur d’orientation indisponible.";
  });

  if (window.Filaplomb) Filaplomb.on("calibrated", refreshCalibStatus);
  refreshCalibStatus();

  apnBtn.addEventListener("click", () => {
    toggleSidebar(false);
    if (window.APN && window.APN.open) window.APN.open();
  });

  // ------------------------------------------------------------------
  // Photos d’exemple (uniquement celles-ci sont accessibles)
  // ------------------------------------------------------------------
  const PHOTOS_DEFAUT = [
    "photos/photo1.png",
    "photos/photo2.png",
    "photos/photo3.png",
    "photos/photo4.png",
    "photos/photo5.png",
    "photos/photo6.png",
    "photos/photo7.png",
    "photos/photo8.png",
    "photos/photo9.jpg",
    "photos/photo10.png",
    "photos/photo11.png",
    "photos/photo12.png",
    "photos/photo13.png",
    "photos/photo14.png",
    "photos/photo15.png",
    "photos/photo16.png",
    "photos/photo17.png",
    "photos/photo18.png"
  ];

  async function urlToFile(url, filename = "photo.jpg") {
    console.log("[urlToFile] Chargement :", url);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} – Impossible de charger ${url}`);
    }
    const blob = await response.blob();
    if (!blob || blob.size === 0) {
      throw new Error("Fichier vide ou invalide");
    }
    console.log("[urlToFile] OK – taille :", blob.size, "type :", blob.type);
    return new File([blob], filename, {
      type: blob.type || "image/jpeg",
      lastModified: Date.now()
    });
  }

  function showDefaultPhotoGallery() {
    if (document.getElementById("default-photo-gallery")) return;

    const overlay = document.createElement("div");
    overlay.id = "default-photo-gallery";
    overlay.style.cssText = `
      position: fixed; inset: 0; background: rgba(0,0,0,0.92);
      z-index: 9999; display: flex; flex-direction: column;
      padding: 16px; overflow-y: auto; -webkit-overflow-scrolling: touch;
    `;

    const header = document.createElement("div");
    header.style.cssText = "display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-shrink:0;";

    const title = document.createElement("h2");
    title.textContent = "Choisir une photo d’exemple";
    title.style.cssText = "color:#fff; margin:0; font-size:1.15rem;";
    header.append(title);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.style.cssText = `
      background:#444; color:#fff; border:none; border-radius:50%;
      width:40px; height:40px; font-size:20px; cursor:pointer; flex-shrink:0;
    `;
    closeBtn.addEventListener("click", () => overlay.remove());
    header.append(closeBtn);

    overlay.append(header);

    const statusLine = document.createElement("p");
    statusLine.id = "gallery-status";
    statusLine.style.cssText = `
      color:#ffae35; text-align:center; margin:0 0 14px; min-height:1.6em;
      font-size:1rem; font-weight:600; background:rgba(0,0,0,0.4);
      padding:8px 12px; border-radius:8px;
    `;
    statusLine.textContent = "Touchez une photo pour la charger";
    overlay.append(statusLine);

    const grid = document.createElement("div");
    grid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
      gap: 10px;
      flex: 1;
    `;

    let isLoading = false;

    PHOTOS_DEFAUT.forEach((src, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.cssText = `
        background: #1a1a1a; border: 3px solid #555; border-radius: 10px;
        padding: 0; overflow: hidden; cursor: pointer; aspect-ratio: 1;
        transition: border-color 0.12s, transform 0.1s;
        position: relative; -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
      `;

      const img = document.createElement("img");
      img.src = src;
      img.alt = `Photo ${index + 1}`;
      img.draggable = false;
      img.style.cssText = "width:100%; height:100%; object-fit:cover; display:block; pointer-events:none;";
      img.loading = "lazy";

      img.onerror = () => {
        btn.style.opacity = "0.35";
        btn.disabled = true;
        img.alt = "Photo manquante";
      };

      btn.append(img);

      const highlight = (on) => {
        if (isLoading || btn.disabled) return;
        btn.style.borderColor = on ? "#ffae35" : "#555";
        btn.style.transform = on ? "scale(0.96)" : "scale(1)";
      };
      btn.addEventListener("pointerdown", () => highlight(true));
      btn.addEventListener("pointerup", () => highlight(false));
      btn.addEventListener("pointercancel", () => highlight(false));
      btn.addEventListener("pointerleave", () => highlight(false));

      const selectPhoto = async () => {
        if (isLoading || btn.disabled) return;

        isLoading = true;
        statusLine.textContent = `⏳ Chargement de la photo ${index + 1}…`;
        statusLine.style.color = "#ffae35";

        grid.querySelectorAll("button").forEach(b => {
          b.style.opacity = "0.4";
          b.style.pointerEvents = "none";
        });
        btn.style.opacity = "1";
        btn.style.borderColor = "#35d6ff";
        btn.style.transform = "scale(1)";

        try {
          console.log("[Galerie] Sélection →", src);

          const file = await urlToFile(
            src,
            src.split("/").pop() || "photo.jpg"
          );

          overlay.remove();

          if (workflowStatus) {
            workflowStatus.textContent = "Photo chargée. Attente analyse.";
          }

          await addPhoto(file);

        } catch (err) {
          console.error("[Galerie] Erreur de chargement :", err);
          const msg = (err && err.message) ? err.message : "Erreur inconnue";
          statusLine.textContent = "❌ " + msg;
          statusLine.style.color = "#ff5050";

          isLoading = false;
          grid.querySelectorAll("button").forEach(b => {
            if (!b.disabled) {
              b.style.opacity = "1";
              b.style.pointerEvents = "auto";
              b.style.borderColor = "#555";
            }
          });
        }
      };

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        selectPhoto();
      });

      grid.append(btn);
    });

    overlay.append(grid);

    const footerNote = document.createElement("p");
    footerNote.textContent = "Seules les photos d’exemple sont disponibles.";
    footerNote.style.cssText = "color:#888; text-align:center; margin:16px 0 8px; font-size:0.85rem; flex-shrink:0;";
    overlay.append(footerNote);

    document.body.append(overlay);
  }

  if (filesInput) {
    filesInput.value = "";
    filesInput.disabled = true;
    filesInput.hidden = true;
  }

  let currentCard = null;
  let currentObjectURL = null;

  function releaseCurrent() {
    if (currentObjectURL) {
      URL.revokeObjectURL(currentObjectURL);
      currentObjectURL = null;
    }
    if (currentCard) {
      currentCard.remove();
      currentCard = null;
    }
    gallery.replaceChildren();
  }

  async function loadDefaultPhotos() {
    const first = PHOTOS_DEFAUT[0];
    if (!first) {
      showPlaceholder();
      return;
    }
    try {
      workflowStatus.textContent = "Chargement de la photo par défaut…";
      await addPhoto(first);
    } catch (err) {
      console.warn("Photo par défaut introuvable :", err);
      showPlaceholder();
    }
  }

  function showPlaceholder() {
    const box = document.createElement("section");
    box.className = "card placeholder";

    const img = document.createElement("img");
    img.src = "photos/Pasdephoto.png";
    img.alt = "Pas de photo";
    img.style.cssText = "max-width:100%; height:auto; display:block; margin:0 auto;";
    img.onerror = () => {
      img.remove();
      const msg = document.createElement("p");
      msg.style.cssText = "text-align:center; padding:2rem; color:#ccc; font-size:1.1rem;";
      msg.textContent = "Pas de photo. Ouvrez le menu et choisissez une photo d’exemple.";
      box.prepend(msg);
    };
    box.append(img);

    const footer = document.querySelector(".app-footer");
    if (footer) box.append(footer);

    gallery.replaceChildren(box);
  }

  async function orientPhotoIfNeeded(file) {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const isDevicePortrait = window.matchMedia("(orientation: portrait)").matches;
        const isPhotoLandscape = img.naturalWidth > img.naturalHeight;

        if (isDevicePortrait && isPhotoLandscape) {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalHeight;
          canvas.height = img.naturalWidth;
          const ctx = canvas.getContext("2d");
          ctx.translate(canvas.width, 0);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(new File([blob], file.name || "photo.jpg", {
                  type: "image/jpeg",
                  lastModified: Date.now()
                }));
              } else {
                resolve(file);
              }
            },
            "image/jpeg",
            0.92
          );
        } else {
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  async function addPhoto(source) {
    releaseCurrent();
    workflowStatus.textContent = "Photo chargée. Attente analyse.";

    let finalSource = source;
    if (source instanceof File) {
      finalSource = await orientPhotoIfNeeded(source);
    }

    const card = createPhotoCard(finalSource);

    const footer = document.querySelector(".app-footer");
    if (footer) card.append(footer);

    gallery.append(card);
    currentCard = card;
  }

  window.PhotoWorkflow = { addPhoto, showDefaultPhotoGallery };

  const examplesBtn = document.getElementById("examples-btn");
  if (examplesBtn) {
    examplesBtn.addEventListener("click", () => {
      toggleSidebar(false);
      showDefaultPhotoGallery();
    });
  }

  showPlaceholder();

  // =========================================================================
  // CARD
  // =========================================================================
  function createPhotoCard(source) {
    const card = document.createElement("section");
    card.className = "card";

    const actions = document.createElement("div");
    actions.className = "actions";

    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "action-button";
    mainBtn.textContent = "Valider le cochonnet";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "action-button success";
    acceptBtn.textContent = "✓ Boule correcte";
    acceptBtn.hidden = true;
    acceptBtn.disabled = true;

    const refineBtn = document.createElement("button");
    refineBtn.type = "button";
    refineBtn.className = "action-button";
    refineBtn.textContent = "🎯à la main";
    refineBtn.style.backgroundColor = "#ffae35";
    refineBtn.style.color = "#000";
    refineBtn.style.fontWeight = "600";
    refineBtn.hidden = true;
    refineBtn.disabled = true;

    const judgeBtn = document.createElement("button");
    judgeBtn.type = "button";
    judgeBtn.className = "action-button secondary";
    judgeBtn.textContent = "⚖️ Juger";
    judgeBtn.hidden = true;
    judgeBtn.disabled = true;
    judgeBtn.style.backgroundColor = "#FF00FF";
    judgeBtn.style.color = "#fff";
    judgeBtn.style.fontWeight = "600";

    actions.append(mainBtn, acceptBtn, refineBtn, judgeBtn);

    let mireHint = null;
    if (window.matchMedia &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      mireHint = document.createElement("p");
      mireHint.className = "mire-hint";
      mireHint.textContent =
        "Molette : taille de la mire.";
    }

    const stage = document.createElement("div");
    stage.className = "stage";

    const photo = document.createElement("img");
    photo.className = "photo";
    photo.alt = "Photo à analyser";
    photo.draggable = false;

    const candidateLayer = document.createElement("canvas");
    candidateLayer.className = "candidate-layer";
    candidateLayer.setAttribute("aria-hidden", "true");
    candidateLayer.style.pointerEvents = "none";

    const mireCanvas = document.createElement("canvas");
    mireCanvas.className = "mire-canvas";
    mireCanvas.setAttribute("aria-hidden", "true");

    const mireZoom = document.createElement("input");
    mireZoom.type = "range";
    mireZoom.className = "mire-zoom";
    mireZoom.min = "20";
    mireZoom.max = "200";
    mireZoom.step = "1";
    mireZoom.value = "70";
    mireZoom.setAttribute("aria-label", "Taille de la mire");

    const mireInstruction = document.createElement("p");
    mireInstruction.className = "mire-instruction";
    mireInstruction.textContent =
      "Soigner le réglage boule et cochonnet petit et grand cercle puis laisser la mire centrée sur le cochonnet";

    const status = document.createElement("p");
    status.className = "status";
    status.textContent = "En attente de l’analyse.";

    stage.append(photo, candidateLayer, mireCanvas);

    const stageHost = document.createElement("div");
    stageHost.style.cssText = "position:relative;";
    actions.style.cssText = `
      position:absolute; top:6px; right:6px; z-index:20;
      display:flex; flex-direction:column; align-items:flex-end;
      gap:4px; width:auto; margin:0; background:none;
    `;
    [mainBtn, acceptBtn, refineBtn, judgeBtn].forEach(b => {
      b.style.fontSize = "0.8rem";
      b.style.padding = "6px 10px";
      b.style.opacity = "0.92";
      b.style.width = "auto";
    });
    stageHost.append(stage, actions);

    if (mireHint) card.append(mireHint);
    card.append(stageHost, mireInstruction, status);
    card.append(mireZoom);

    // --- État local ---
    let candidate = null;
    let mireSearchRadius = null;
    let ballCandidates = [];
    let validatedBalls = [];
    let currentBallIndex = -1;
    let judged = false;
    let analyzing = false;

    // =======================================================================
    // MIRE
    // =======================================================================
    function fitPhotoStage() {
      if (!photo.naturalWidth || !photo.naturalHeight) return;
      if (window.matchMedia && window.matchMedia("(max-width: 900px)").matches) {
        const availableWidth = Math.max(1, stage.parentElement.clientWidth);
        const landscape = window.matchMedia("(orientation: landscape)").matches;
        const availableHeight = Math.max(180, window.innerHeight * (landscape ? 0.76 : 0.68));
        const ratio = photo.naturalWidth / photo.naturalHeight;
        const width = Math.min(availableWidth, availableHeight * ratio);
        stage.style.width = `${Math.floor(width)}px`;
        stage.style.maxWidth = "100%";
        stage.style.marginInline = "auto";
      } else {
        stage.style.width = "";
        stage.style.maxWidth = "";
        stage.style.marginInline = "";
      }
    }

    const mireController = createVectorMire(mireCanvas, stage, status, {
      slider: mireZoom,
      instruction: mireInstruction,
      onDragStart: () => {
        if (!analyzing && !judged) {
          mireController.setValidated(false);
          candidate = null;
          drawBallCandidates(null);
        }
      },
      onDrop: () => {}
    });

    function centerMireOnScreen() {
      mireController.reset();
      mireController.setValidated(false);
      mireController.setLocked(false);
    }

    photo.onload = () => {
      fitPhotoStage();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            fitPhotoStage();
            syncLayer(photo, candidateLayer);
            syncLayer(photo, mireCanvas);
            centerMireOnScreen();
            mireController.reapply();
            mireController.redraw();
            status.textContent =
              "Mire déplaçable. Placez-la sur le cochonnet puis validez.";
          });
        });
      });
    };

    if (typeof source === "string") {
      currentObjectURL = null;
      photo.src = source;
    } else {
      const objectUrl = URL.createObjectURL(source);
      currentObjectURL = objectUrl;
      photo.src = objectUrl;
    }

    if (photo.complete && photo.naturalWidth) {
      photo.onload();
    }

    let resizeFrame = 0;
    const refreshPhotoLayout = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (!photo.naturalWidth) return;
        fitPhotoStage();
        syncLayer(photo, candidateLayer);
        drawBallCandidates(ballCandidates[currentBallIndex] || null);
        syncLayer(photo, mireCanvas);
        mireController.reapply();
        mireController.redraw();
      });
    };
    if ("ResizeObserver" in window) {
      const photoResizeObserver = new ResizeObserver(refreshPhotoLayout);
      photoResizeObserver.observe(card);
    }
    window.addEventListener("orientationchange", refreshPhotoLayout, { passive: true });
    window.addEventListener("resize", refreshPhotoLayout, { passive: true });

    function mireImageCenter() {
      if (!photo.naturalWidth || !photo.naturalHeight) {
        console.warn("[mire] photo.naturalWidth/Height = 0");
        return null;
      }

      const layout = mireController.getLayout();
      const stageW = stage.clientWidth;
      const stageH = stage.clientHeight;
      const photoW = photo.clientWidth;
      const photoH = photo.clientHeight;

      if (!stageW || !stageH || !photoW || !photoH) {
        console.warn("[mire] layout dimensions nulles", { stageW, stageH, photoW, photoH });
        return null;
      }

      const localX = stageW * (layout.xPct / 100);
      const localY = stageH * (layout.yPct / 100);

      const photoLocalX = photo.offsetLeft;
      const photoLocalY = photo.offsetTop;

      const scaleX = photo.naturalWidth / photoW;
      const scaleY = photo.naturalHeight / photoH;

      const mireBase = Math.min(mireCanvas.clientWidth, mireCanvas.clientHeight);
      const smallCircleLayoutPx = mireBase * layout.zoom * 0.45 * 0.38;

      return {
        x: (localX - photoLocalX) * scaleX,
        y: (localY - photoLocalY) * scaleY,
        r: smallCircleLayoutPx * scaleX
      };
    }

    // =======================================================================
    // BOUTON PRINCIPAL
    // =======================================================================
    mainBtn.addEventListener("click", async () => {
      if (analyzing) return;

      if (!candidate) {
        analyzing = true;
        mainBtn.disabled = true;
        mainBtn.textContent = "Analyse…";
        mainBtn.style.cursor = "wait";
        document.body.style.cursor = "wait";
        status.innerHTML = '<span class="sablier">⏳</span> Recherche du cochonnet…';
        try {
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

          const candidateMire = mireImageCenter();
          if (!candidateMire || !Number.isFinite(candidateMire.x) || !Number.isFinite(candidateMire.y)) {
            throw new Error("mire-dimensions");
          }
          if (!(candidateMire.r >= 2)) {
            candidateMire.r = Math.max(2, candidateMire.r || 2);
          }

          mireSearchRadius = candidateMire.r / 0.38;

          {
            syncLayer(photo, candidateLayer);
            const ctx = candidateLayer.getContext("2d");
            const sx = photo.clientWidth / photo.naturalWidth;
            const sy = photo.clientHeight / photo.naturalHeight;
            const px = candidateMire.x * sx;
            const py = candidateMire.y * sy;
            const pr = candidateMire.r * (sx + sy) / 2;
            ctx.save();
            ctx.strokeStyle = "#00e5ff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px - 12, py); ctx.lineTo(px + 12, py);
            ctx.moveTo(px, py - 12); ctx.lineTo(px, py + 12);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          let found = null;
          try {
            if (typeof FilaplombCV.bouleProche !== "function") {
              throw new Error("jack-detector-unavailable");
            }

            const center = { x: candidateMire.x, y: candidateMire.y };
            found = FilaplombCV.bouleProche(photo, center, {
              expectedR: candidateMire.r,
              minRatio: 0.85,
              maxRatio: 1.15,
              maxOffsetFactor: 0.08,
              minCoverage: Math.max(0.2, cfg.coverage / 100 - 0.1)
            });
          } catch (cvErr) {
            console.warn("[FilaplombCV] détection du cochonnet échouée :", cvErr);
            found = null;
          }

          if (!found) throw new Error("jack-not-found");

          candidate = { x: found.x, y: found.y, r: found.r };
          status.textContent =
            `Cochonnet détecté (décalage ${Math.round(found.offset)} px, ` +
            `qualité ${Math.round(found.quality * 100)} %).`;

          mireController.setLocked(true);
          mireController.setValidated(true);
          validatedBalls = [];
          judged = false;
          judgeBtn.hidden = true;
          workflowStatus.textContent = "Cochonnet confirmé. Analyse des boules…";
          await searchBalls();
          mainBtn.textContent = "🔄 Recommencer";
        } catch (e) {
          console.error("[Validation cochonnet]", e);
          if (e.message === "mire-dimensions") {
            status.textContent = "Mire non prête. Attendez un instant puis réessayez.";
          } else if (e.message === "jack-not-found") {
            status.textContent = "Cochonnet non détecté par sa forme. Repositionnez la mire sur le cochonnet puis réessayez.";
          } else {
            status.textContent = "Détection du cochonnet impossible. Vérifiez le chargement d’OpenCV.";
          }
          candidate = null;
          mireController.setLocked(false);
          mireController.setValidated(false);
          workflowStatus.textContent = "Cochonnet non confirmé : aucune analyse des boules lancée.";
        } finally {
          analyzing = false;
          mainBtn.disabled = false;
          mainBtn.style.cursor = "";
          document.body.style.cursor = "";
          if (!candidate) mainBtn.textContent = "Valider le cochonnet";
        }
      } else {
        candidate = null;
        validatedBalls = [];
        currentBallIndex = -1;
        judged = false;
        acceptBtn.hidden = true;
        refineBtn.hidden = true;
        judgeBtn.hidden = true;
        drawBallCandidates(null);
        mireController.setLocked(false);
        mireController.setValidated(false);
        mainBtn.textContent = "Valider le cochonnet";
        status.textContent =
          "En attente de l’analyse. Placez la mire sur le cochonnet.";
        workflowStatus.textContent = "Attente photo.";
      }
    });

    async function searchBalls() {
      analyzing = true;
      mainBtn.disabled = true;
      mainBtn.textContent = "Analyse…";
      status.innerHTML = '<span class="sablier">⏳</span> Recherche des boules…';

      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      const ready = await FilaplombCV.ready();
      if (!ready) {
        status.textContent = "Moteur OpenCV indisponible.";
        analyzing = false;
        mainBtn.disabled = false;
        mainBtn.textContent = candidate
          ? "🔄 Recommencer les recherches"
          : "Valider le cochonnet";
        return;
      }

      try {
        await new Promise(r => requestAnimationFrame(r));

        ballCandidates = await detectNearbyBalls(
          photo,
          candidate,
          mireSearchRadius,
          Math.hypot(photo.naturalWidth, photo.naturalHeight) * 0.45,
          (i, total) => {
            status.innerHTML = `<span class="sablier">⏳</span> Analyse boule ${i}/${total}…`;
          }
        );

        validatedBalls = [];
        currentBallIndex = -1;
        if (ballCandidates.length) {
          status.textContent = `${ballCandidates.length} candidate(s) trouvée(s).`;
          showNextCandidate();
        } else {
          status.textContent = "Aucune boule trouvée près du cochonnet.";
          drawBallCandidates(null);
          workflowStatus.textContent = "Aucune boule à valider.";
        }
      } finally {
        analyzing = false;
        mainBtn.disabled = false;
        mainBtn.textContent = "🔄 Recommencer les recherches";
      }
    }

    function farLimit() {
      if (!validatedBalls.length) return Infinity;
      const lastD = Math.max(...validatedBalls.map(b =>
        Math.hypot(b.x - candidate.x, b.y - candidate.y)));
      return lastD + mireSearchRadius * 4;
    }

    function showNextCandidate() {
      currentBallIndex += 1;
      const lim = farLimit();
      while (currentBallIndex < ballCandidates.length &&
             ballCandidates[currentBallIndex].distance > lim) {
        currentBallIndex += 1;
      }
      if (currentBallIndex >= ballCandidates.length && candidate && !judged) {
        const br = mireSearchRadius;
        let mx = candidate.x + br * 4;
        if (mx > photo.naturalWidth - br) mx = candidate.x - br * 4;
        mx = clamp(mx, br, photo.naturalWidth - br);
        ballCandidates.push({
          x: mx, y: clamp(candidate.y, br, photo.naturalHeight - br), r: br,
          distance: Math.hypot(mx - candidate.x, candidate.y - candidate.y),
          manual: true
        });
        currentBallIndex = ballCandidates.length - 1;
      }
      if (currentBallIndex >= ballCandidates.length) {
        stage.style.cursor = "crosshair";
        stage.style.touchAction = "";
        acceptBtn.hidden = true;
        refineBtn.hidden = true;
        acceptBtn.disabled = true;
        refineBtn.disabled = true;
        drawBallCandidates(null);
        mireController.setLocked(false);
        status.textContent =
          `Parcours terminé. ${validatedBalls.length} boule(s) validée(s).`;
        workflowStatus.textContent = validatedBalls.length >= 2
          ? "Prêt à juger."
          : "Validez au moins 2 boules pour juger.";
        judgeBtn.hidden = validatedBalls.length < 2;
        judgeBtn.disabled = validatedBalls.length < 2;
        return;
      }

      const ball = ballCandidates[currentBallIndex];
      stage.style.touchAction = "none";
      stage.style.cursor = "grab";
      drawBallCandidates(ball);
      status.textContent =
        (ball.manual
          ? "Plus de candidate automatique : glissez le disque sur une autre boule, puis « ✓ Boule correcte ». Sinon « ⚖️ Juger ». "
          : "") +
        `Candidate ${currentBallIndex + 1} / ${ballCandidates.length}. ` +
        `Si le cercle orange n’est pas sur la boule : glissez le disque orange ` +
        `(ou restez appuyé sur « Ajuster » et glissez), puis relâchez. ` +
        `Sinon : « ✓ Boule correcte ».`;
      acceptBtn.hidden = false;
      refineBtn.hidden = false;
      acceptBtn.disabled = false;
      refineBtn.disabled = false;
      workflowStatus.textContent = "Attente validation boule.";
      judgeBtn.hidden = validatedBalls.length < 2;
      judgeBtn.disabled = validatedBalls.length < 2;
    }

    acceptBtn.addEventListener("click", () => {
      if (currentBallIndex < 0 || currentBallIndex >= ballCandidates.length) return;
      const ball = ballCandidates[currentBallIndex];
      const dup = validatedBalls.some(
        b => Math.hypot(b.x - ball.x, b.y - ball.y) <
          Math.min(b.r, ball.r) * 0.8
      );
      if (!dup) {
        validatedBalls.push({
          ...ball,
          label: String.fromCharCode(65 + validatedBalls.length)
        });
      }
      showNextCandidate();
    });

    // =======================================================================
    // AJUSTER
    // =======================================================================
    const ADJUST_TAP_PX = 6;
    let adjust = null;

    refineBtn.style.touchAction = "none";
    refineBtn.addEventListener("contextmenu", e => e.preventDefault());

    const currentBall = () =>
      (!judged && currentBallIndex >= 0 &&
        currentBallIndex < ballCandidates.length)
        ? ballCandidates[currentBallIndex]
        : null;

    function pointerToImage(e) {
      const r = photo.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return {
        x: (e.clientX - r.left) * photo.naturalWidth / r.width,
        y: (e.clientY - r.top) * photo.naturalHeight / r.height
      };
    }

    function startAdjust(e, source, el) {
      const ball = currentBall();
      if (!ball || adjust || analyzing) return false;

      adjust = {
        pointerId: e.pointerId,
        source,
        el,
        startX: e.clientX,
        startY: e.clientY,
        origin: { x: ball.x, y: ball.y },
        moved: source === "disc"
      };

      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      acceptBtn.disabled = true;

      if (source === "button") {
        refineBtn.classList.add("dragging");
        status.textContent =
          "Restez appuyé et glissez : le centre du cercle orange suit votre doigt. " +
          "Relâchez pour lancer l’analyse.";
      } else {
        stage.classList.add("adjusting-disc");
        status.textContent =
          "Déplacez le disque orange sur la boule, puis relâchez pour lancer l’analyse.";
      }
      return true;
    }

    function moveAdjust(e) {
      if (!adjust || e.pointerId !== adjust.pointerId) return;
      e.preventDefault();
      if (!adjust.moved &&
          Math.hypot(e.clientX - adjust.startX, e.clientY - adjust.startY) >
            ADJUST_TAP_PX) {
        adjust.moved = true;
      }
      if (!adjust.moved) return;
      const ball = currentBall();
      const p = pointerToImage(e);
      if (!ball || !p) return;
      ball.x = clamp(p.x, 0, photo.naturalWidth);
      ball.y = clamp(p.y, 0, photo.naturalHeight);
      drawBallCandidates(ball);
    }

    function endAdjust(e, cancelled) {
      if (!adjust || e.pointerId !== adjust.pointerId) return;
      const drag = adjust;
      adjust = null;
      try { drag.el.releasePointerCapture(e.pointerId); } catch (_) {}
      refineBtn.classList.remove("dragging");
      stage.classList.remove("adjusting-disc");
      stage.style.cursor = "crosshair";
      acceptBtn.disabled = false;

      const ball = currentBall();
      if (!ball) return;

      if (cancelled) {
        ball.x = drag.origin.x;
        ball.y = drag.origin.y;
        drawBallCandidates(ball);
        status.textContent = "Ajustement annulé.";
        return;
      }

      if (!drag.moved) {
        status.textContent =
          "Restez appuyé sur « Ajuster » puis glissez, ou glissez directement le disque orange.";
        return;
      }

      let found = null;
      try {
        found = FilaplombCV.bouleProche(
          photo,
          { x: ball.x, y: ball.y },
          ballOptions(mireSearchRadius)
        );
      } catch (cvErr) {
        console.warn("[FilaplombCV] ajustement échoué :", cvErr);
        found = null;
      }

      if (found) {
        ballCandidates[currentBallIndex] = {
          x: found.x,
          y: found.y,
          r: found.r,
          distance: Math.hypot(found.x - candidate.x, found.y - candidate.y)
        };
        status.textContent =
          `Cercle recentré (décalage ${Math.round(found.offset)} px, ` +
          `fiabilité ${Math.round(found.quality * 100)} %).`;
      } else {
        status.textContent =
          "Position manuelle conservée (détection automatique indisponible).";
      }
      drawBallCandidates(ballCandidates[currentBallIndex]);
    }

    refineBtn.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      startAdjust(e, "button", refineBtn);
    });

    refineBtn.addEventListener("pointermove", moveAdjust);
    refineBtn.addEventListener("pointerup", e => endAdjust(e, false));
    refineBtn.addEventListener("pointercancel", e => endAdjust(e, true));

    stage.addEventListener("pointermove", (e) => {
      if (adjust) {
        stage.style.cursor = "";
        return;
      }
      const ball = currentBall();
      if (!ball || analyzing) { stage.style.cursor = "crosshair"; return; }
      const p = pointerToImage(e);
      if (!p) { stage.style.cursor = "crosshair"; return; }
      stage.style.cursor = "crosshair";
    });

    stage.addEventListener("pointerdown", (e) => {
		function isPointerOnDisc(e, ball) {
      const r = photo.getBoundingClientRect();
      if (!r.width || !r.height || !photo.naturalWidth || !photo.naturalHeight) {
        return false;
      }
      const sx = r.width / photo.naturalWidth;
      const sy = r.height / photo.naturalHeight;
      const cx = r.left + ball.x * sx;
      const cy = r.top + ball.y * sy;
      const rad = Math.max(18, ball.r * ((sx + sy) / 2) + 20);
      return Math.hypot(e.clientX - cx, e.clientY - cy) <= rad;
    }

    stage.addEventListener("pointerdown", (e) => {
      if (adjust && adjust.pointerId !== e.pointerId) {
        try { adjust.el.releasePointerCapture(adjust.pointerId); } catch (_) {}
        adjust = null;
        refineBtn.classList.remove("dragging");
        stage.classList.remove("adjusting-disc");
        acceptBtn.disabled = false;
      }
      if (adjust || (e.pointerType === "mouse" && e.button !== 0)) return;
      const ball = currentBall();
      if (!ball || analyzing) return;

      const pImg = pointerToImage(e);
      const onDisc = isPointerOnDisc(e, ball);
      console.log("[grip]", {
        idx: currentBallIndex,
        onDisc,
        click: pImg ? { x: Math.round(pImg.x), y: Math.round(pImg.y) } : null,
        ball: { x: Math.round(ball.x), y: Math.round(ball.y), r: Math.round(ball.r) },
        jack: candidate ? { x: Math.round(candidate.x), y: Math.round(candidate.y) } : null,
        deltaJackClick: (pImg && candidate)
          ? { dx: Math.round(pImg.x - candidate.x), dy: Math.round(pImg.y - candidate.y) }
          : null
      });

      const p = pImg;
      if (!p) return;
      e.preventDefault();
      stage.style.cursor = "grabbing";
      if (startAdjust(e, "disc", stage)) {
        ball.x = clamp(p.x, 0, photo.naturalWidth);
        ball.y = clamp(p.y, 0, photo.naturalHeight);
        drawBallCandidates(ball);
      }
    });
		
		
		
		
      if (adjust && adjust.pointerId !== e.pointerId) {
        try { adjust.el.releasePointerCapture(adjust.pointerId); } catch (_) {}
        adjust = null;
        refineBtn.classList.remove("dragging");
        stage.classList.remove("adjusting-disc");
        acceptBtn.disabled = false;
      }
      if (adjust || (e.pointerType === "mouse" && e.button !== 0)) return;
      const ball = currentBall();
      if (!ball || analyzing) return;
      const p = pointerToImage(e);
      if (!p) return;
      e.preventDefault();
      stage.style.cursor = "grabbing";
      if (startAdjust(e, "disc", stage)) {
        ball.x = clamp(p.x, 0, photo.naturalWidth);
        ball.y = clamp(p.y, 0, photo.naturalHeight);
        drawBallCandidates(ball);
      }
    });
    stage.addEventListener("pointermove", moveAdjust);
    stage.addEventListener("pointerup", e => endAdjust(e, false));
    stage.addEventListener("pointercancel", e => endAdjust(e, true));
    stage.addEventListener("lostpointercapture", e => {
      if (adjust && adjust.el === stage && e.pointerId === adjust.pointerId) endAdjust(e, false);
    });

    // =======================================================================
    // JUGER
    // =======================================================================
    judgeBtn.addEventListener("click", () => {
      if (validatedBalls.length < 2) return;
      judged = true;
      acceptBtn.hidden = true;
      refineBtn.hidden = true;
      judgeBtn.hidden = true;

      const withDist = validatedBalls.map(b => {
        const dCenter = Math.hypot(b.x - candidate.x, b.y - candidate.y);
        const dSurface = dCenter - candidate.r - b.r;
        const mm = dSurface * (JACK_RADIUS_MM / candidate.r) * 10;
        return { ...b, dCenter, dSurface, mm };
      }).sort((a, b) => a.dSurface - b.dSurface);

      withDist.forEach((b, i) => { b.rank = i + 1; });
      validatedBalls = withDist;
      drawBallCandidates(null);

      status.textContent =
        "Les distances ont été calculées de surface à surface. " +
        "Les diamètres sont ajustés automatiquement.";
      workflowStatus.textContent = "Jugement effectué.";
    });

    // =======================================================================
    // RENDU
    // =======================================================================
    function drawBallCandidates(current) {
      syncLayer(photo, candidateLayer);
      const ctx = candidateLayer.getContext("2d");
      const sx = photo.clientWidth / photo.naturalWidth;
      const sy = photo.clientHeight / photo.naturalHeight;
      ctx.clearRect(0, 0, photo.clientWidth, photo.clientHeight);
      if (!candidate) return;

      ctx.beginPath();
      ctx.arc(candidate.x * sx, candidate.y * sy,
        candidate.r * (sx + sy) / 2, 0, Math.PI * 2);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#ff3030";
      ctx.stroke();

      if (judged) {
        validatedBalls.forEach(b => {
          const startX = candidate.x * sx;
          const startY = candidate.y * sy;
          const endX = b.x * sx;
          const endY = b.y * sy;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.lineWidth = 6;
          ctx.strokeStyle = "#facc15";
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2;
          const text = `${b.mm.toFixed(1)} mm`;
          ctx.font = "bold 14px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const textWidth = ctx.measureText(text).width;
          ctx.fillStyle = "#000";
          ctx.fillRect(midX - textWidth / 2 - 5, midY - 10, textWidth + 10, 20);
          ctx.fillStyle = "#facc15";
          ctx.fillText(text, midX, midY);
        });
      }

      validatedBalls.forEach(b => {
        drawBallCircle(ctx, b, sx, sy, "#35d6ff",
          judged ? String(b.rank) : b.label);
      });

      if (current) {
        drawBallCircle(ctx, current, sx, sy, "#ffae35", "✋", true);
      }
    }

    function drawBallCircle(ctx, ball, sx, sy, color, label, adjustable = false) {
      const x = ball.x * sx;
      const y = ball.y * sy;
      const r = ball.r * (sx + sy) / 2;
      let strokeColor = color;
      let fillColor = null;
      if (adjustable) {
        const blink = Math.floor(Date.now() / 500) % 2 === 0;
        strokeColor = blink ? "rgba(0,255,0,0.5)" : "rgba(255,165,0,0.5)";
        fillColor = strokeColor;
      }
      if (fillColor) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = strokeColor;
      ctx.stroke();
      const fs = Math.max(12, Math.min(r * 1.1, 42));
      ctx.font = `bold ${fs}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(2, fs * 0.12);
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.strokeText(String(label), x, y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(label), x, y);
    }

    return card;
  }

  // =========================================================================
  // HELPERS
  // =========================================================================
  function syncLayer(photo, canvas) {
    const w = photo.clientWidth;
    const h = photo.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.left = `${photo.offsetLeft}px`;
    canvas.style.top = `${photo.offsetTop}px`;
    canvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  async function detectNearbyBalls(photo, jack, expectedR, searchRadius, onProgress) {
    if (!Number.isFinite(expectedR) || expectedR < 2) {
      console.warn("[boules] rayon de référence de la mire invalide :", expectedR);
      return [];
    }
    const opt = ballOptions(expectedR);
    const found = [];
    const step = Math.max(expectedR * 0.85, 20);

    const maxByBoule = expectedR * 10;
    const radius = Number.isFinite(searchRadius) && searchRadius > 0
      ? Math.min(searchRadius, maxByBoule)
      : maxByBoule;

    const minDist = jack.r + expectedR * 2.2;
    const seedMinDist = jack.r + expectedR * 1.8;

    if (typeof FilaplombCV.bouleScan === "function") {
      let scan = [];
      try {
        scan = FilaplombCV.bouleScan(photo, jack, {
          expectedR,
          minRatio: opt.minRatio,
          maxRatio: opt.maxRatio,
          minCoverage: opt.minCoverage,
          minDist,
          maxDist: radius,
          maxResults: 24
        }) || [];
      } catch (err) {
        console.warn("[bouleScan] exception :", err);
      }

      const out = [];
      for (const h of scan) {
        if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) ||
            !Number.isFinite(h.r) || h.r <= 0) continue;

        let hit = null;
        try {
          hit = FilaplombCV.bouleProche(photo, { x: h.x, y: h.y }, opt);
        } catch (err) {
          console.warn("[bouleScan] confirmation bouleProche impossible :", err);
        }
        if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y) ||
            !Number.isFinite(hit.r) || h.r <= 0) continue;

        const stableOffset = Math.hypot(hit.x - h.x, hit.y - h.y);
        const stableRadius = Math.abs(hit.r - h.r);
        if (stableOffset > h.r * 0.7 || stableRadius > h.r * 0.2) continue;

        const distance = Math.hypot(hit.x - jack.x, hit.y - jack.y);
        if (distance < minDist || distance > radius) continue;
        const ratio = hit.r / expectedR;
        if (ratio < opt.minRatio || ratio > opt.maxRatio) continue;
        const qMin = 0.36 + 0.08 * Math.min(1, distance / radius);
        if (hit.quality != null && hit.quality < qMin) continue;

        if (out.some(b => Math.hypot(b.x - hit.x, b.y - hit.y) <
            (b.r + hit.r) * 0.6)) continue;
        out.push({ x: hit.x, y: hit.y, r: hit.r, distance,
          quality: hit.quality || h.quality || 0 });
      }
      console.log(`[diag boules] bouleScan : ${scan.length} brut, ${out.length} confirmés`);
      if (out.length) {
        out.sort((a, b) => a.distance - b.distance || b.quality - a.quality);
        return out.slice(0, 8);
      }
    }

    const minX = Math.max(0, jack.x - radius);
    const maxX = Math.min(photo.naturalWidth, jack.x + radius);
    const minY = Math.max(0, jack.y - radius);
    const maxY = Math.min(photo.naturalHeight, jack.y + radius);

    const seeds = [];
    for (let y = minY; y <= maxY; y += step) {
      for (let x = minX; x <= maxX; x += step) {
        const d = Math.hypot(x - jack.x, y - jack.y);
        if (d < seedMinDist || d > radius) continue;
        seeds.push({ x, y, d });
      }
    }

    seeds.sort((a, b) => a.d - b.d);
    console.log(`[diag boules] ${seeds.length} seeds (rayon ${radius.toFixed(0)}px, pas ${step.toFixed(0)}px, minDist ${minDist.toFixed(0)}px)`);

    let hits = 0, noHit = 0;
    const rejected = [];
    const MAX_CANDIDATES = 10;

    for (let i = 0; i < seeds.length; i++) {
      if (found.length >= MAX_CANDIDATES) break;

      if (i > 0 && i % 4 === 0) {
        if (onProgress) onProgress(i, seeds.length);
        await new Promise(r => requestAnimationFrame(r));
      }

      const seed = seeds[i];
      let hit = null;
      try {
        hit = FilaplombCV.bouleProche(photo, seed, opt);
      } catch (err) {
        console.warn("[détection boule] exception :", err);
        continue;
      }
      if (!hit) { noHit++; continue; }
      hits++;

      try {
        const hit2 = FilaplombCV.bouleProche(photo, { x: hit.x, y: hit.y }, opt);
        if (!hit2 || Math.hypot(hit2.x - hit.x, hit2.y - hit.y) > hit.r * 0.7 ||
            Math.abs(hit2.r - hit.r) > hit.r * 0.4) {
          rejected.push("instable au recentrage");
          continue;
        }
        hit = hit2;
      } catch (_) { continue; }

      const distance = Math.hypot(hit.x - jack.x, hit.y - jack.y);
      if (distance > radius) continue;
      if (distance < minDist) {
        rejected.push(`trop proche (${distance.toFixed(0)} < ${minDist.toFixed(0)})`);
        continue;
      }
      const ratio = hit.r / expectedR;
      if (ratio < opt.minRatio || ratio > opt.maxRatio) {
        rejected.push(`r=${hit.r.toFixed(1)} vs attendu ${expectedR.toFixed(1)}`);
        continue;
      }
      const qMin = 0.36 + 0.08 * Math.min(1, distance / radius);
      if (hit.quality != null && hit.quality < qMin) {
        rejected.push(`qualité ${hit.quality.toFixed(2)} < ${qMin.toFixed(2)}`);
        continue;
      }
      if (found.some(b => Math.hypot(b.x - hit.x, b.y - hit.y) < (b.r + hit.r) * 0.6)) continue;
      const duplicate = found.some(b =>
        Math.hypot(b.x - hit.x, b.y - hit.y) < Math.min(b.r, hit.r) * 0.9);
      if (!duplicate) {
        found.push({
          x: hit.x, y: hit.y, r: hit.r,
          distance, quality: hit.quality || 0
        });
      }
    }

    console.log(`[diag boules] seeds=${seeds.length}, hits=${hits}, ` +
      `sans hit=${noHit}, retenus=${found.length}`);
    if (rejected.length) {
      console.log(`[diag boules] ${rejected.length} rejets, exemples :`,
        rejected.slice(0, 12));
    }
    found.sort((a, b) => a.distance - b.distance || (b.quality - a.quality));
    return found.slice(0, 8);
  }

  function createVectorMire(canvas, stage, status,
    { onDragStart, onDrop, slider, instruction } = {}) {
    const CENTER_X = 0.4953;
    const CENTER_Y = 0.4914;
    const MIN_ZOOM = 0.1;
    const MAX_ZOOM = 4;

    let xPct = 50;
    let yPct = 50;
    let zoom = 1;
    let dragging = false;
    let activeId = null;
    let startX = 0;
    let startY = 0;
    let offX = 0;
    let offY = 0;
    let isLocked = false;
    let isValidated = false;

    function rect() {
      const c = canvas.getBoundingClientRect();
      return { x: c.left, y: c.top, w: c.width, h: c.height };
    }

    function apply() {
      canvas.style.left = `${xPct}%`;
      canvas.style.top = `${yPct}%`;
      canvas.style.transform =
        `translate(-${CENTER_X * 100}%, -${CENTER_Y * 100}%) scale(${zoom})`;
    }

    function syncValidationControls() {
      const hidden = isValidated;
      if (slider) slider.hidden = hidden;
      if (instruction) instruction.hidden = hidden;
    }

    const ZMIN = 0.12, ZMAX = 4.0;
    function zoomFromSlider(val) {
      const t = (Number(val) - 20) / (200 - 20);
      return ZMIN + Math.max(0, Math.min(1, t)) * (ZMAX - ZMIN);
    }
    function sliderFromZoom(z) {
      const t = (z - ZMIN) / (ZMAX - ZMIN);
      return Math.round(20 + Math.max(0, Math.min(1, t)) * (200 - 20));
    }

    function setZoom(value, fromSlider) {
      zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
      if (slider && !fromSlider) slider.value = String(sliderFromZoom(zoom));
      apply();
      draw();
    }

    function draw() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.45;
      const color = dragging ? "#ff8c00" : "#ffffff";
      drawMireLocal(ctx, w * CENTER_X, h * CENTER_Y, R, color);
    }

    function reset() {
      xPct = 50;
      yPct = 50;
      setZoom(1);
      apply();
      draw();
    }

    if (slider) {
      slider.addEventListener("input", () => {
        if (isValidated) return;
        setZoom(zoomFromSlider(slider.value), true);
      });
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (isLocked) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (activeId !== null) return;
      e.preventDefault();
      activeId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      const r = rect();
      offX = e.clientX - (r.x + r.w * CENTER_X);
      offY = e.clientY - (r.y + r.h * CENTER_Y);
      dragging = true;
      if (onDragStart) onDragStart();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      draw();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activeId || !dragging) return;
      e.preventDefault();
      const s = stage.getBoundingClientRect();
      xPct = ((e.clientX - s.left - offX) / s.width) * 100;
      yPct = ((e.clientY - s.top - offY) / s.height) * 100;
      xPct = Math.max(0, Math.min(100, xPct));
      yPct = Math.max(0, Math.min(100, yPct));
      apply();
    });

    function finish(e) {
      if (e.pointerId !== activeId) return;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      activeId = null;
      dragging = false;
      draw();
      if (onDrop) onDrop();
    }

    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);

    canvas.addEventListener("wheel", (e) => {
      if (e.deltaY === 0 || isValidated) return;
      e.preventDefault();
      setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });

    apply();
    syncValidationControls();

    return {
      reset,
      redraw: draw,
      reapply: apply,
      getRect: rect,
      isDragging: () => dragging,
      getLayout: () => ({ xPct, yPct, zoom, CENTER_X, CENTER_Y }),
      setLocked: (v) => {
        isLocked = !!v;
        canvas.style.pointerEvents = isLocked ? "none" : "auto";
        canvas.style.cursor = isLocked ? "default" : "grab";
      },
      setValidated: (v) => {
        isValidated = v;
        syncValidationControls();
      }
    };
  }

  function drawMireLocal(ctx, cx, cy, R, strokeColor) {
    const r = R * 0.38;
    const L = R * 1.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-L, 0); ctx.lineTo(-r, 0);
    ctx.moveTo(r, 0); ctx.lineTo(L, 0);
    ctx.moveTo(0, -L); ctx.lineTo(0, -r);
    ctx.moveTo(0, r); ctx.lineTo(0, L);
    ctx.stroke();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-L, 0); ctx.lineTo(-r, 0);
    ctx.moveTo(r, 0); ctx.lineTo(L, 0);
    ctx.moveTo(0, -L); ctx.lineTo(0, -r);
    ctx.moveTo(0, r); ctx.lineTo(0, L);
    ctx.stroke();
    ctx.fillStyle = strokeColor;
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

})();
