let uvChart = null;

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortHash(hash) {
  if (!hash || hash.length < 16) return hash || "-";
  return hash.slice(0, 10) + "..." + hash.slice(-8);
}

function categoryClass(cat) {
  switch (cat) {
    case "Low": return "cat-low";
    case "Moderate": return "cat-moderate";
    case "High": return "cat-high";
    case "Very High": return "cat-very-high";
    case "Extreme": return "cat-extreme";
    default: return "chip";
  }
}

function formatTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("id-ID");
}

function setLiveStatus(isLive, titleText = "") {
  const badge = document.getElementById("liveIndicator");
  const liveText = document.getElementById("liveText");
  if (!badge || !liveText) return;

  badge.className = isLive ? "live-badge live" : "live-badge offline";
  liveText.textContent = isLive ? "LIVE" : "OFFLINE";
  badge.title = titleText || (isLive ? "Menerima data sensor real-time" : "Tidak ada data sensor masuk");
}

function syncDeviceDropdown(devices = []) {
  const select = document.getElementById("deviceFilter");
  const current = select.value || "ALL";
  const existing = new Set(Array.from(select.options).map((o) => o.value));

  devices.forEach((devId) => {
    if (devId && !existing.has(devId)) {
      const opt = document.createElement("option");
      opt.value = devId;
      opt.textContent = devId;
      select.appendChild(opt);
    }
  });

  if (Array.from(select.options).some((o) => o.value === current)) {
    select.value = current;
  }
}

/* Theme Handling */
function getThemeColors() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    tick: isDark ? "#94a3b8" : "#64748b",
    grid: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(148, 163, 184, 0.22)",
    tooltipBg: isDark ? "#0f172a" : "#ffffff",
    tooltipTitle: isDark ? "#f1f5f9" : "#0f172a",
    tooltipBody: isDark ? "#cbd5e1" : "#334155",
    tooltipBorder: isDark ? "#334155" : "#e2e8f0",
    uvLine: isDark ? "#fb923c" : "#ea580c",
    luxLine: isDark ? "#38bdf8" : "#0284c7"
  };
}

function syncThemeIcons() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  document.getElementById("moonIcon").classList.toggle("hidden", isDark);
  document.getElementById("sunIcon").classList.toggle("hidden", !isDark);
}

function applyChartTheme() {
  if (!uvChart) return;
  const c = getThemeColors();
  uvChart.data.datasets[0].borderColor = c.uvLine;
  uvChart.data.datasets[0].pointBackgroundColor = c.uvLine;
  uvChart.data.datasets[1].borderColor = c.luxLine;
  uvChart.data.datasets[1].pointBackgroundColor = c.luxLine;

  uvChart.options.plugins.tooltip.backgroundColor = c.tooltipBg;
  uvChart.options.plugins.tooltip.titleColor = c.tooltipTitle;
  uvChart.options.plugins.tooltip.bodyColor = c.tooltipBody;
  uvChart.options.plugins.tooltip.borderColor = c.tooltipBorder;

  uvChart.options.scales.x.ticks.color = c.tick;
  uvChart.options.scales.x.grid.color = c.grid;
  uvChart.options.scales.yUv.ticks.color = c.tick;
  uvChart.options.scales.yUv.title.color = c.tick;
  uvChart.options.scales.yUv.grid.color = c.grid;
  uvChart.options.scales.yLux.ticks.color = c.tick;
  uvChart.options.scales.yLux.title.color = c.tick;

  uvChart.update();
}

function initChart() {
  const canvas = document.getElementById("uvChart");
  if (!canvas || typeof Chart === "undefined") return;

  const ctx = canvas.getContext("2d");
  const c = getThemeColors();
  const uvGradient = ctx.createLinearGradient(0, 0, 0, 260);
  uvGradient.addColorStop(0, "rgba(234, 88, 12, 0.28)");
  uvGradient.addColorStop(1, "rgba(234, 88, 12, 0.0)");

  uvChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label: "UV Index",
          data: [],
          borderColor: c.uvLine,
          backgroundColor: uvGradient,
          borderWidth: 2.5,
          yAxisID: "yUv",
          tension: 0.35,
          fill: true,
          pointRadius: 3,
          pointHoverRadius: 5,
          pointBackgroundColor: c.uvLine
        },
        {
          label: "Light Intensity (lux)",
          data: [],
          borderColor: c.luxLine,
          backgroundColor: "transparent",
          borderWidth: 2,
          borderDash: [5, 4],
          yAxisID: "yLux",
          tension: 0.35,
          fill: false,
          pointRadius: 2.5,
          pointHoverRadius: 5,
          pointBackgroundColor: c.luxLine
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: c.tooltipBg,
          titleColor: c.tooltipTitle,
          bodyColor: c.tooltipBody,
          borderColor: c.tooltipBorder,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
          displayColors: true
        }
      },
      scales: {
        x: {
          ticks: { color: c.tick, maxTicksLimit: 8, font: { size: 11 } },
          grid: { color: c.grid, drawBorder: false }
        },
        yUv: {
          type: "linear",
          position: "left",
          min: 0,
          max: 14,
          ticks: { color: c.tick, font: { size: 11 } },
          grid: { color: c.grid },
          title: { display: true, text: "UV Index", color: c.tick, font: { size: 11, weight: "600" } }
        },
        yLux: {
          type: "linear",
          position: "right",
          beginAtZero: true,
          ticks: {
            color: c.tick,
            font: { size: 11 },
            callback: (val) => Number(val).toLocaleString("id-ID")
          },
          grid: { drawOnChartArea: false },
          title: { display: true, text: "Lux", color: c.tick, font: { size: 11, weight: "600" } }
        }
      }
    }
  });
}

function updateIntegrityBar(verified, tampered) {
  const total = verified + tampered;
  const pctBadge = document.getElementById("integrityPercent");
  const okBar = document.getElementById("integrityFillOk");
  const badBar = document.getElementById("integrityFillBad");
  const summary = document.getElementById("integritySummary");

  if (total === 0) {
    pctBadge.textContent = "-";
    pctBadge.className = "tag";
    okBar.style.width = "0%";
    badBar.style.width = "0%";
    summary.textContent = "Belum ada record terverifikasi.";
    return;
  }

  const okPct = (verified / total) * 100;
  const badPct = (tampered / total) * 100;

  okBar.style.width = okPct + "%";
  badBar.style.width = badPct + "%";
  pctBadge.textContent = Math.round(okPct) + "% Valid";
  pctBadge.className = tampered > 0 ? "tag" : "tag tag-ok";
  summary.textContent =
    tampered > 0
      ? tampered + " dari " + total + " record terdeteksi tidak cocok!"
      : "Semua " + total + " record cocok dengan hash on-chain.";
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("Clipboard fallback gagal");
}

async function refreshSensor() {
  const device = document.getElementById("deviceFilter").value || "ALL";
  const banner = document.getElementById("alertBanner");
  const marker = document.getElementById("uvMarker");

  try {
    const res = await fetch("/api/sensor-latest?device=" + encodeURIComponent(device));
    if (!res.ok) throw new Error("Server sensor error");
    const data = await res.json();
    syncDeviceDropdown(data.devices);

    if (!data.overallLatest) {
      setLiveStatus(false, "Belum ada pesan MQTT masuk");
    } else {
      const ageMs = (data.serverTime || Date.now()) - data.overallLatest.receivedAtMs;
      const isLive = Number.isFinite(ageMs) && ageMs < 10000;
      setLiveStatus(
        isLive,
        isLive
          ? "Aliran sensor aktif (< 10 detik)"
          : "Data terakhir diterima " + Math.max(0, Math.floor(ageMs / 1000)) + " detik lalu"
      );
    }

    const s = data.latest;
    const catEl = document.getElementById("latestCategory");
    if (!s) {
      document.getElementById("latestUv").textContent = "-";
      catEl.textContent = "-";
      catEl.className = "cat-pill";
      document.getElementById("latestLux").textContent = "-";
      document.getElementById("latestDevice").textContent = device === "ALL" ? "-" : device;
      document.getElementById("latestSource").textContent = "-";
      document.getElementById("latestTime").textContent = "-";
      marker.style.opacity = "0";
      banner.className = "alert-banner hidden";
      return;
    }

    const uvNum = Number(s.uvIndex);
    document.getElementById("latestUv").textContent = Number.isFinite(uvNum) ? uvNum.toFixed(1) : "-";
    catEl.textContent = s.category;
    catEl.className = "cat-pill " + categoryClass(s.category);
    document.getElementById("latestLux").textContent = Number(s.lux).toLocaleString("id-ID") + " lux";
    document.getElementById("latestDevice").textContent = s.deviceId;
    document.getElementById("latestSource").textContent = s.source;
    document.getElementById("latestTime").textContent = formatTime(s.timestamp);

    if (Number.isFinite(uvNum)) {
      const pct = Math.min(100, Math.max(0, (uvNum / 12) * 100));
      marker.style.left = pct + "%";
      marker.style.opacity = "1";
    } else {
      marker.style.opacity = "0";
    }

    if (s.alert && s.alert.isAlert) {
      const level = String(s.alert.level || "WARNING").toLowerCase();
      banner.className = "alert-banner " + level;
      banner.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>' +
        '<line x1="12" y1="9" x2="12" y2="13"></line>' +
        '<line x1="12" y1="17" x2="12.01" y2="17"></line></svg>' +
        "<span><strong>[" + escapeHtml(s.alert.level) + "] " + escapeHtml(s.deviceId) +
        "</strong> — UV " + escapeHtml(Number.isFinite(uvNum) ? uvNum.toFixed(1) : s.uvIndex) +
        " (" + escapeHtml(s.category) + "): " + escapeHtml(s.alert.message) + "</span>";
    } else {
      banner.className = "alert-banner hidden";
    }
  } catch {
    setLiveStatus(false, "Koneksi ke server terputus");
  }
}

async function refreshHistory() {
  if (!uvChart) return;
  const device = document.getElementById("deviceFilter").value || "ALL";
  const emptyEl = document.getElementById("chartEmpty");

  try {
    const res = await fetch("/api/sensor-history?device=" + encodeURIComponent(device));
    if (!res.ok) return;
    const data = await res.json();
    const history = Array.isArray(data.history) ? data.history : [];

    emptyEl.classList.toggle("hidden", history.length > 0);

    uvChart.data.labels = history.map((item) =>
      new Date(item.timestamp).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      })
    );
    uvChart.data.datasets[0].data = history.map((item) => item.uvIndex);
    uvChart.data.datasets[1].data = history.map((item) => item.lux);
    uvChart.update();
  } catch {
    // Biarkan grafik terakhir tetap tampil bila polling sesaat gagal
  }
}

async function refreshRecords() {
  const device = document.getElementById("deviceFilter").value || "ALL";
  const errEl = document.getElementById("chainError");
  const tbody = document.getElementById("recordsBody");
  const contractBtn = document.getElementById("copyContractBtn");
  const metaEl = document.getElementById("recordsMeta");

  try {
    const res = await fetch("/api/records?limit=15&device=" + encodeURIComponent(device));
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Gagal membaca blockchain");
    }

    errEl.classList.add("hidden");
    document.getElementById("latestBlock").textContent = data.latestBlock;
    document.getElementById("totalRecords").textContent = data.totalRecords;

    const addrEl = document.getElementById("contractAddr");
    addrEl.textContent = shortHash(data.contractAddress);
    addrEl.title = data.contractAddress || "";
    contractBtn.dataset.copy = data.contractAddress || "";
    contractBtn.disabled = !data.contractAddress;

    syncDeviceDropdown(data.devices);

    let verified = 0;
    let tampered = 0;

    if (!data.records.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted center empty-cell">Belum ada record untuk filter ini.</td></tr>';
      document.getElementById("verifiedCount").textContent = "0";
      document.getElementById("tamperedCount").textContent = "0";
      updateIntegrityBar(0, 0);
      metaEl.textContent =
        device === "ALL"
          ? "Belum ada record on-chain"
          : "Tidak ada record untuk " + device;
      return;
    }

    tbody.innerHTML = data.records
      .map((r) => {
        if (r.verification === "VERIFIED") verified += 1;
        if (r.verification === "TAMPERED") tampered += 1;

        const statusClass =
          r.verification === "VERIFIED"
            ? "status-verified"
            : r.verification === "TAMPERED"
            ? "status-tampered"
            : "status-onchain";

        const statusLabel =
          r.verification === "VERIFIED"
            ? "VERIFIED"
            : r.verification === "TAMPERED"
            ? "TAMPERED"
            : "ON-CHAIN";

        const uvLux =
          r.uvIndex !== null && r.lux !== null
            ? "<strong>" + escapeHtml(Number(r.uvIndex).toFixed(1)) + "</strong>" +
              ' <span class="muted">/ ' + Number(r.lux).toLocaleString("id-ID") + " lux</span>"
            : "-";

        const catBadge = r.category
          ? '<span class="cat-pill ' + categoryClass(r.category) + '">' + escapeHtml(r.category) + "</span>"
          : "-";

        const hashDetail =
          r.verification === "TAMPERED"
            ? '<div class="hash-mismatch mono">JSON: ' + escapeHtml(shortHash(r.expectedHash)) + "</div>"
            : "";

        const rowClass = r.verification === "TAMPERED" ? ' class="row-tampered"' : "";
        const txTitle = r.txHash ? ' title="Tx: ' + escapeHtml(r.txHash) + '"' : "";

        return (
          "<tr" + rowClass + ">" +
            '<td class="mono muted"' + txTitle + ">" + r.index + "</td>" +
            '<td><span class="chip">' + escapeHtml(r.deviceId) + "</span></td>" +
            "<td>" + uvLux + "</td>" +
            "<td>" + catBadge + "</td>" +
            '<td class="mono small">' +
              '<div class="hash-cell">' +
                '<span title="' + escapeHtml(r.onChainHash) + '">' + escapeHtml(shortHash(r.onChainHash)) + "</span>" +
                '<button type="button" class="copy-btn" data-copy="' + escapeHtml(r.onChainHash) + '">Copy</button>' +
              "</div>" +
              hashDetail +
            "</td>" +
            '<td><span class="status-pill ' + statusClass + '">' + statusLabel + "</span></td>" +
            '<td class="small muted">' + escapeHtml(formatTime(r.timestamp)) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    document.getElementById("verifiedCount").textContent = String(verified);
    document.getElementById("tamperedCount").textContent = String(tampered);
    updateIntegrityBar(verified, tampered);

    metaEl.textContent =
      device === "ALL"
        ? "Menampilkan " + data.records.length + " record terbaru (maks. 15)"
        : "Menampilkan " + data.records.length + " record untuk " + device;
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
}

/* Delegated Copy Button Handler (Contract & Table Hashes) */
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy-btn");
  if (!btn || btn.disabled) return;
  const textToCopy = btn.getAttribute("data-copy");
  if (!textToCopy) return;

  const oldText = btn.textContent;
  try {
    await copyText(textToCopy);
    btn.textContent = "Copied!";
    btn.classList.add("copied");
  } catch {
    btn.textContent = "Gagal";
  }

  setTimeout(() => {
    btn.textContent = oldText;
    btn.classList.remove("copied");
  }, 1400);
});

document.getElementById("themeToggle").addEventListener("click", () => {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem("uv-dashboard-theme", next);
  syncThemeIcons();
  applyChartTheme();
});

document.getElementById("deviceFilter").addEventListener("change", () => {
  refreshSensor();
  refreshHistory();
  refreshRecords();
});

async function refreshAll() {
  await Promise.allSettled([refreshSensor(), refreshHistory(), refreshRecords()]);
  const syncEl = document.getElementById("lastSync");
  if (syncEl) {
    syncEl.textContent = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }
}

syncThemeIcons();
initChart();
refreshAll();
setInterval(refreshAll, 3000);
