/* ==========================================================================
   CONTROL DE RONDAS PWA - EMPRESA DEMO (BRIDGECONNECT SPA)
========================================================================== */
(() => {
  const STORAGE_KEY = "bc_rondas_demo_v1";

  const DEFAULT_POINTS = [
    { id: "PT-01", name: "Portón Principal", area: "Acceso Vehicular", qr: "QR-PT-01" },
    { id: "PT-02", name: "Bodega y Perímetro", area: "Sector Norte", qr: "QR-PT-02" },
    { id: "PT-03", name: "Estacionamiento", area: "Nivel Subterráneo", qr: "QR-PT-03" },
    { id: "PT-04", name: "Acceso Administrativo", area: "Hall Central", qr: "QR-PT-04" },
  ];

  const defaultState = () => ({
    config: {
      company: "Empresa Demo",
      site: "Edificio Corporativo Centro",
      guard: "Carlos Muñoz",
      waNumber: "56900000000",
    },
    shift: {
      active: false,
      startTime: null,
      endTime: null,
      gps: null,
    },
    rounds: {},
    incidents: [],
    folio: String(Math.floor(1000 + Math.random() * 9000)),
  });

  let state = loadState();
  let activePointId = null;
  let pendingRoundPhoto = null;
  let qrValidated = false;
  let pendingIncidentPhoto = null;
  let selectedCategory = "Puerta / Reja abierta";
  let selectedPriority = "Media";
  let resetArmed = false;

  // ------------------------------------------------------------------------
  // Persistencia y Utilidades
  // ------------------------------------------------------------------------
  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...defaultState(), ...JSON.parse(saved) };
      }
    } catch (e) {
      console.warn("No se pudo leer localStorage:", e);
    }
    return defaultState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast("Memoria llena: reduce la cantidad de fotos.");
    }
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.remove("is-hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.add("is-hidden"), 2800);
  }

  function formatTime(iso) {
    if (!iso) return "--:--";
    return new Date(iso).toLocaleTimeString("es-CL", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function formatDate(date = new Date()) {
    return date.toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function openWhatsApp(text) {
    const num = (state.config.waNumber || "").replace(/\D/g, "");
    if (!num || num === "56900000000") {
      showToast("Configura tu número WhatsApp en el engranaje ⚙");
    }
    const url = `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // ------------------------------------------------------------------------
  // Marca de Agua en Fotos (Cámara real o Foto Demo)
  // ------------------------------------------------------------------------
  function stampImageWithWatermark(imgSource, labelText) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");

        ctx.drawImage(img, 0, 0, w, h);

        // Banda inferior semitransparente
        const barH = Math.max(58, Math.round(h * 0.14));
        ctx.fillStyle = "rgba(0, 36, 66, 0.82)";
        ctx.fillRect(0, h - barH, w, barH);

        ctx.fillStyle = "#ffffff";
        ctx.font = `bold ${Math.max(14, Math.round(w * 0.024))}px Inter, sans-serif`;
        const nowStr = `${formatDate()} ${new Date().toLocaleTimeString("es-CL")}`;
        const gpsStr = state.shift.gps
          ? `GPS: ${state.shift.gps.lat.toFixed(5)}, ${state.shift.gps.lng.toFixed(5)}`
          : "GPS: Pendiente";

        ctx.fillText(`${state.config.company} • ${labelText}`, 14, h - barH + 24);
        ctx.fillStyle = "#7dd3fc";
        ctx.font = `${Math.max(12, Math.round(w * 0.02))}px Inter, sans-serif`;
        ctx.fillText(`${nowStr}  |  ${gpsStr}`, 14, h - 12);

        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = imgSource;
    });
  }

  function generateDemoPhoto(labelText) {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 520;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 800, 520);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(1, "#003865");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 520);

    ctx.strokeStyle = "rgba(125, 211, 252, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 752, 472);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px Inter, sans-serif";
    ctx.fillText("EVIDENCIA DEMO EN TERRENO", 48, 220);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "600 20px Inter, sans-serif";
    ctx.fillText(`${state.config.site} — ${labelText}`, 48, 260);

    return stampImageWithWatermark(canvas.toDataURL("image/png"), labelText);
  }

  function handleFileInput(inputEl, labelText, callback) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const stamped = await stampImageWithWatermark(ev.target.result, labelText);
      callback(stamped);
    };
    reader.readAsDataURL(file);
  }

  // ------------------------------------------------------------------------
  // Navegación por Pestañas
  // ------------------------------------------------------------------------
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.target;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("is-active"));
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("is-active"));
      btn.classList.add("is-active");
      document.getElementById(target).classList.add("is-active");
      if (target === "view-reporte") renderReport();
    });
  });

  // ------------------------------------------------------------------------
  // Reloj y Temporizador de Turno
  // ------------------------------------------------------------------------
  function updateClocks() {
    document.getElementById("live-clock").textContent = new Date().toLocaleTimeString("es-CL");

    if (state.shift.active && state.shift.startTime) {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(state.shift.startTime).getTime()) / 1000));
      const hrs = String(Math.floor(diff / 3600)).padStart(2, "0");
      const mins = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const secs = String(diff % 60).padStart(2, "0");
      document.getElementById("shift-timer").textContent = `${hrs}:${mins}:${secs}`;
    }
  }
  setInterval(updateClocks, 1000);

  // ------------------------------------------------------------------------
  // GPS Real y Demo
  // ------------------------------------------------------------------------
  function setGps(lat, lng, sourceLabel) {
    state.shift.gps = { lat, lng, sourceLabel };
    saveState();
    renderAll();
    showToast(`Ubicación capturada (${sourceLabel})`);
  }

  document.getElementById("btn-get-gps").addEventListener("click", () => {
    if (!navigator.geolocation) {
      showToast("Tu navegador no soporta GPS. Usa GPS Demo.");
      return;
    }
    showToast("Obteniendo señal GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => setGps(pos.coords.latitude, pos.coords.longitude, "GPS Real"),
      () => showToast("Permiso denegado o sin señal. Usa GPS Demo."),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  document.getElementById("btn-demo-gps").addEventListener("click", () => {
    setGps(-33.4489, -70.6693, "GPS Demo Santiago");
  });

  // ------------------------------------------------------------------------
  // Iniciar / Finalizar Turno
  // ------------------------------------------------------------------------
  document.getElementById("btn-toggle-shift").addEventListener("click", () => {
    if (!state.shift.active) {
      state.shift.active = true;
      state.shift.startTime = new Date().toISOString();
      state.shift.endTime = null;
      if (!state.shift.gps) {
        state.shift.gps = { lat: -33.4489, lng: -70.6693, sourceLabel: "GPS Demo Santiago" };
      }
      showToast("Turno iniciado correctamente");
    } else {
      state.shift.active = false;
      state.shift.endTime = new Date().toISOString();
      showToast("Turno finalizado. Revisa la pestaña Reporte.");
    }
    saveState();
    renderAll();
  });

  // ------------------------------------------------------------------------
  // Rondas (Checkpoints + Modal QR + Foto)
  // ------------------------------------------------------------------------
  const roundModal = document.getElementById("round-modal");

  function openRoundModal(pointId) {
    const pt = DEFAULT_POINTS.find((p) => p.id === pointId);
    if (!pt) return;
    activePointId = pointId;
    pendingRoundPhoto = null;
    qrValidated = false;

    document.getElementById("modal-point-name").textContent = `${pt.name} (${pt.area})`;
    document.getElementById("qr-code-label").textContent = pt.qr;
    document.getElementById("btn-simulate-qr").textContent = "Validar Código QR";
    document.getElementById("round-note").value = "";
    document.getElementById("round-photo-input").value = "";
    document.getElementById("round-photo-preview-wrap").classList.add("is-hidden");

    roundModal.classList.remove("is-hidden");
  }

  document.getElementById("close-round-modal").addEventListener("click", () => {
    roundModal.classList.add("is-hidden");
  });

  document.getElementById("btn-simulate-qr").addEventListener("click", (e) => {
    qrValidated = true;
    e.target.textContent = "✓ Código QR Validado";
    showToast("Checkpoint QR verificado");
  });

  document.getElementById("round-photo-input").addEventListener("change", (e) => {
    const pt = DEFAULT_POINTS.find((p) => p.id === activePointId);
    handleFileInput(e.target, pt ? pt.name : "Ronda", (dataUrl) => {
      pendingRoundPhoto = dataUrl;
      document.getElementById("round-photo-preview").src = dataUrl;
      document.getElementById("round-photo-preview-wrap").classList.remove("is-hidden");
    });
  });

  document.getElementById("btn-round-demo-photo").addEventListener("click", async () => {
    const pt = DEFAULT_POINTS.find((p) => p.id === activePointId);
    const dataUrl = await generateDemoPhoto(pt ? pt.name : "Ronda");
    pendingRoundPhoto = dataUrl;
    document.getElementById("round-photo-preview").src = dataUrl;
    document.getElementById("round-photo-preview-wrap").classList.remove("is-hidden");
    showToast("Foto demo generada con marca de agua");
  });

  document.getElementById("btn-save-round").addEventListener("click", () => {
    if (!activePointId) return;
    if (!qrValidated) {
      qrValidated = true;
    }
    state.rounds[activePointId] = {
      time: new Date().toISOString(),
      note: document.getElementById("round-note").value.trim() || "Sin novedad",
      photo: pendingRoundPhoto,
    };
    saveState();
    roundModal.classList.add("is-hidden");
    renderAll();
    showToast("Punto de ronda registrado");
  });

  // ------------------------------------------------------------------------
  // Novedades e Incidentes + WhatsApp
  // ------------------------------------------------------------------------
  document.querySelectorAll("#category-chips .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#category-chips .chip").forEach((c) => c.classList.remove("is-selected"));
      chip.classList.add("is-selected");
      selectedCategory = chip.dataset.val;
    });
  });

  document.querySelectorAll("#priority-buttons .prio-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#priority-buttons .prio-btn").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      selectedPriority = btn.dataset.val;
    });
  });

  document.getElementById("incident-photo-input").addEventListener("change", (e) => {
    handleFileInput(e.target, `Novedad: ${selectedCategory}`, (dataUrl) => {
      pendingIncidentPhoto = dataUrl;
      document.getElementById("incident-photo-preview").src = dataUrl;
      document.getElementById("incident-photo-preview-wrap").classList.remove("is-hidden");
    });
  });

  document.getElementById("btn-incident-demo-photo").addEventListener("click", async () => {
    const dataUrl = await generateDemoPhoto(`Novedad: ${selectedCategory}`);
    pendingIncidentPhoto = dataUrl;
    document.getElementById("incident-photo-preview").src = dataUrl;
    document.getElementById("incident-photo-preview-wrap").classList.remove("is-hidden");
    showToast("Foto demo de novedad lista");
  });

  document.getElementById("incident-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const desc = document.getElementById("incident-desc").value.trim();
    if (!desc) return;

    const item = {
      id: Date.now(),
      time: new Date().toISOString(),
      category: selectedCategory,
      priority: selectedPriority,
      desc,
      photo: pendingIncidentPhoto,
    };

    state.incidents.unshift(item);
    saveState();

    document.getElementById("incident-desc").value = "";
    document.getElementById("incident-photo-input").value = "";
    document.getElementById("incident-photo-preview-wrap").classList.add("is-hidden");
    pendingIncidentPhoto = null;

    renderAll();

    const gpsLink = state.shift.gps
      ? `https://maps.google.com/?q=${state.shift.gps.lat},${state.shift.gps.lng}`
      : "No capturado";

    const msg = [
      `🚨 *ALERTA DE NOVEDAD — ${state.config.company}*`,
      `• Instalación: ${state.config.site}`,
      `• Guardia: ${state.config.guard}`,
      `• Categoría: ${item.category}`,
      `• Prioridad: *${item.priority.toUpperCase()}*`,
      `• Hora: ${formatTime(item.time)}`,
      `• Detalle: ${item.desc}`,
      `• GPS: ${gpsLink}`,
    ].join("\n");

    openWhatsApp(msg);
  });

  // ------------------------------------------------------------------------
  // Reporte PDF y Resumen WhatsApp
  // ------------------------------------------------------------------------
  document.getElementById("btn-print-pdf").addEventListener("click", () => {
    renderReport();
    window.print();
  });

  document.getElementById("btn-wa-summary").addEventListener("click", () => {
    const doneCount = Object.keys(state.rounds).length;
    const msg = [
      `📋 *RESUMEN DE TURNO — ${state.config.company}*`,
      `• Instalación: ${state.config.site}`,
      `• Guardia: ${state.config.guard}`,
      `• Fecha: ${formatDate()}`,
      `• Rondas completadas: ${doneCount} / ${DEFAULT_POINTS.length}`,
      `• Novedades reportadas: ${state.incidents.length}`,
      `• Inicio turno: ${formatTime(state.shift.startTime)}`,
      state.shift.endTime ? `• Término turno: ${formatTime(state.shift.endTime)}` : "• Estado: En servicio",
    ].join("\n");
    openWhatsApp(msg);
  });

  // ------------------------------------------------------------------------
  // Configuración Demo y Reinicio (Doble toque)
  // ------------------------------------------------------------------------
  const settingsModal = document.getElementById("settings-modal");

  document.getElementById("open-settings-btn").addEventListener("click", () => {
    document.getElementById("cfg-company").value = state.config.company;
    document.getElementById("cfg-site").value = state.config.site;
    document.getElementById("cfg-guard").value = state.config.guard;
    document.getElementById("cfg-wa").value = state.config.waNumber;
    resetArmed = false;
    document.getElementById("btn-reset-demo").textContent = "Reiniciar Datos del Turno (Doble toque)";
    settingsModal.classList.remove("is-hidden");
  });

  document.getElementById("close-settings-modal").addEventListener("click", () => {
    settingsModal.classList.add("is-hidden");
  });

  document.getElementById("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.config.company = document.getElementById("cfg-company").value.trim() || "Empresa Demo";
    state.config.site = document.getElementById("cfg-site").value.trim() || "Instalación Demo";
    state.config.guard = document.getElementById("cfg-guard").value.trim() || "Guardia Demo";
    state.config.waNumber = document.getElementById("cfg-wa").value.replace(/\D/g, "") || "56900000000";
    saveState();
    settingsModal.classList.add("is-hidden");
    renderAll();
    showToast("Configuración guardada");
  });

  document.getElementById("btn-reset-demo").addEventListener("click", (e) => {
    if (!resetArmed) {
      resetArmed = true;
      e.target.textContent = "Toca nuevamente para confirmar reinicio";
      return;
    }
    const prevConfig = { ...state.config };
    state = defaultState();
    state.config = prevConfig;
    saveState();
    settingsModal.classList.add("is-hidden");
    renderAll();
    showToast("Datos del turno reiniciados");
  });

  // ------------------------------------------------------------------------
  // Renderizado General
  // ------------------------------------------------------------------------
  function renderAll() {
    // Header & Turno
    document.getElementById("header-company").textContent = state.config.company;
    document.getElementById("header-site").textContent = state.config.site;
    document.getElementById("display-guard-name").textContent = state.config.guard;

    const statusDot = document.getElementById("header-status-dot");
    const shiftPill = document.getElementById("shift-pill");
    const toggleBtn = document.getElementById("btn-toggle-shift");

    if (state.shift.active) {
      statusDot.classList.add("is-active");
      shiftPill.textContent = "En Servicio";
      shiftPill.className = "pill pill--active";
      toggleBtn.textContent = "Finalizar Turno";
      toggleBtn.className = "btn btn--danger btn--lg btn--full";
      document.getElementById("shift-start-text").textContent = `Ingreso: ${formatTime(state.shift.startTime)}`;
    } else {
      statusDot.classList.remove("is-active");
      shiftPill.textContent = "Fuera de Turno";
      shiftPill.className = "pill pill--idle";
      toggleBtn.textContent = "Iniciar Turno Ahora";
      toggleBtn.className = "btn btn--primary btn--lg btn--full";
      document.getElementById("shift-timer").textContent = "00:00:00";
      document.getElementById("shift-start-text").textContent = state.shift.endTime
        ? `Último término: ${formatTime(state.shift.endTime)}`
        : "Sin marcaje de ingreso";
    }

    // GPS
    const gpsLink = document.getElementById("gps-map-link");
    if (state.shift.gps) {
      document.getElementById("gps-coords-text").textContent =
        `${state.shift.gps.lat.toFixed(5)}, ${state.shift.gps.lng.toFixed(5)} (${state.shift.gps.sourceLabel})`;
      gpsLink.href = `https://maps.google.com/?q=${state.shift.gps.lat},${state.shift.gps.lng}`;
      gpsLink.classList.remove("is-hidden");
    } else {
      document.getElementById("gps-coords-text").textContent = "Esperando captura de ubicación...";
      gpsLink.classList.add("is-hidden");
    }

    // Checkpoints
    const doneCount = Object.keys(state.rounds).length;
    const pct = Math.round((doneCount / DEFAULT_POINTS.length) * 100);
    document.getElementById("stat-rounds").textContent = `${doneCount} / ${DEFAULT_POINTS.length}`;
    document.getElementById("stat-incidents").textContent = String(state.incidents.length);
    document.getElementById("rounds-progress-text").textContent = `${pct}%`;
    document.getElementById("rounds-progress-bar").style.width = `${pct}%`;

    const cpList = document.getElementById("checkpoints-list");
    cpList.innerHTML = "";
    DEFAULT_POINTS.forEach((pt) => {
      const done = state.rounds[pt.id];
      const card = document.createElement("div");
      card.className = `cp-card ${done ? "is-done" : ""}`;
      card.innerHTML = `
        <div class="cp-info">
          <h3>${done ? "✓ " : ""}${pt.name}</h3>
          <p>${done ? `Registrado ${formatTime(done.time)} • ${done.note}` : `${pt.area} • Código ${pt.qr}`}</p>
        </div>
        ${
          done && done.photo
            ? `<img src="${done.photo}" class="cp-thumb" alt="${pt.name}" />`
            : `<button type="button" class="btn btn--secondary btn--sm">${done ? "Repetir" : "Registrar"}</button>`
        }
      `;
      card.addEventListener("click", () => openRoundModal(pt.id));
      cpList.appendChild(card);
    });

    // Historial Novedades
    const histEl = document.getElementById("incidents-history");
    if (state.incidents.length === 0) {
      histEl.innerHTML = `<p class="empty-msg">No hay novedades registradas en este turno.</p>`;
    } else {
      histEl.innerHTML = state.incidents
        .map(
          (inc) => `
          <div class="history-item">
            <div class="history-item__top">
              <span>${inc.category} (${inc.priority})</span>
              <span>${formatTime(inc.time)}</span>
            </div>
            <p>${inc.desc}</p>
          </div>
        `
        )
        .join("");
    }

    renderReport();
  }

  function renderReport() {
    document.getElementById("rep-company").textContent = state.config.company;
    document.getElementById("rep-site").textContent = state.config.site;
    document.getElementById("rep-date").textContent = formatDate();
    document.getElementById("rep-folio").textContent = state.folio;
    document.getElementById("rep-guard").textContent = state.config.guard;
    document.getElementById("rep-status").textContent = state.shift.active ? "En Servicio" : "Finalizado / Pendiente";
    document.getElementById("rep-start").textContent = formatTime(state.shift.startTime);
    document.getElementById("rep-end").textContent = state.shift.endTime ? formatTime(state.shift.endTime) : "En curso";
    document.getElementById("rep-gps").textContent = state.shift.gps
      ? `${state.shift.gps.lat.toFixed(5)}, ${state.shift.gps.lng.toFixed(5)} (${state.shift.gps.sourceLabel})`
      : "No registrado";

    const roundsContainer = document.getElementById("rep-rounds-container");
    const doneEntries = DEFAULT_POINTS.filter((pt) => state.rounds[pt.id]);
    if (doneEntries.length === 0) {
      roundsContainer.innerHTML = `<p class="empty-msg">Aún no se registran rondas.</p>`;
    } else {
      roundsContainer.innerHTML = doneEntries
        .map((pt) => {
          const r = state.rounds[pt.id];
          return `
            <div class="rep-row">
              ${r.photo ? `<img src="${r.photo}" alt="${pt.name}" />` : ""}
              <div>
                <strong>${pt.name}</strong> (${formatTime(r.time)})<br/>
                <span>${r.note}</span>
              </div>
            </div>
          `;
        })
        .join("");
    }

    const incContainer = document.getElementById("rep-incidents-container");
    if (state.incidents.length === 0) {
      incContainer.innerHTML = `<p class="empty-msg">Sin novedades registradas durante el turno.</p>`;
    } else {
      incContainer.innerHTML = state.incidents
        .map(
          (inc) => `
          <div class="rep-row">
            ${inc.photo ? `<img src="${inc.photo}" alt="Novedad" />` : ""}
            <div>
              <strong>${inc.category} — Prioridad ${inc.priority}</strong> (${formatTime(inc.time)})<br/>
              <span>${inc.desc}</span>
            </div>
          </div>
        `
        )
        .join("");
    }
  }

  // Inicialización
  updateClocks();
  renderAll();
})();
