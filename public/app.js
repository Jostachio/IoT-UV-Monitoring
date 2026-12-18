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

function syncDeviceDropdown(devices = []) {
  const select = document.getElementById("deviceFilter");
  const current = select.value || "ALL";
  const existing = new Set(Array.from(select.options).map((o) => o.value));

  devices.forEach((devId) => {
    if (!existing.has(devId)) {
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

function initChart() {
  if (typeof Chart === "undefined") return;
  const ctx = document.getElementById("uvChart").getContext("2d");
  uvChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label: "UV Index",
          data: [],
          borderColor: "#ea580c",
          backgroundColor: "rgba(234, 88, 12, 0.12)",
          yAxisID: "yUv",
          tension: 0.3,
          fill: true
        },
        {
          label: "Light Intensity (lux)",
          data: [],
          borderColor: "#0284c7",
          backgroundColor: "rgba(2, 132, 199, 0.08)",
          yAxisID: "yLux",
          tension: 0.3,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      scales: {
        yUv: {
          type: "linear",
          position: "left",
          min: 0,
          max: 14,
          title: { display: true, text: "UV Index" }
        },
        yLux: {
          type: "linear",
          position: "right",
          beginAtZero: true,
          grid: { drawOnChartArea: false },
          title: { display: true, text: "Lux" }
        }
      }
    }
  });
}

async function refreshSensor() {
  const device = document.getElementById("deviceFilter").value || "ALL";
  const res = await fetch("/api/sensor-latest?device=" + encodeURIComponent(device));
  const data = await res.json();
  syncDeviceDropdown(data.devices);

  const badge = document.getElementById("liveIndicator");
  const liveText = document.getElementById("liveText");
  const banner = document.getElementById("alertBanner");

  // Indikator LIVE memantau aliran sensor global (round-robin mengirim 1 pesan tiap 5 detik)
  if (!data.overallLatest) {
    badge.className = "live-badge offline";
    liveText.textContent = "Menunggu sensor...";
  } else {
    const ageMs = (data.serverTime || Date.now()) - data.overallLatest.receivedAtMs;
    const isLive = ageMs < 10000;
    badge.className = isLive ? "live-badge live" : "live-badge offline";
    liveText.textContent = isLive
      ? "LIVE (< 10s)"
      : "Offline (" + Math.floor(ageMs / 1000) + "s lalu)";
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
    banner.className = "alert-banner hidden";
    return;
  }

  document.getElementById("latestUv").textContent = s.uvIndex;
  catEl.textContent = s.category;
  catEl.className = "cat-pill " + categoryClass(s.category);
  document.getElementById("latestLux").textContent = Number(s.lux).toLocaleString("id-ID") + " lux";
  document.getElementById("latestDevice").textContent = s.deviceId;
  document.getElementById("latestSource").textContent = s.source;
  document.getElementById("latestTime").textContent = formatTime(s.timestamp);

  if (s.alert && s.alert.isAlert) {
    banner.textContent =
      "🚨 [" + s.alert.level + "] " + s.deviceId + " — UV " + s.uvIndex + " (" + s.category + "): " + s.alert.message;
    banner.className = "alert-banner " + s.alert.level.toLowerCase();
  } else {
    banner.className = "alert-banner hidden";
  }
}

async function refreshHistory() {
  if (!uvChart) return;
  const device = document.getElementById("deviceFilter").value || "ALL";
  const res = await fetch("/api/sensor-history?device=" + encodeURIComponent(device));
  const data = await res.json();

  uvChart.data.labels = data.history.map((item) =>
    new Date(item.timestamp).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    })
  );
  uvChart.data.datasets[0].data = data.history.map((item) => item.uvIndex);
  uvChart.data.datasets[1].data = data.history.map((item) => item.lux);
  uvChart.update();
}

async function refreshRecords() {
  const device = document.getElementById("deviceFilter").value || "ALL";
  const errEl = document.getElementById("chainError");
  const tbody = document.getElementById("recordsBody");

  try {
    const res = await fetch("/api/records?limit=15&device=" + encodeURIComponent(device));
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Gagal membaca blockchain");
    }

    errEl.classList.add("hidden");
    document.getElementById("latestBlock").textContent = data.latestBlock;
    document.getElementById("totalRecords").textContent = data.totalRecords;
    document.getElementById("contractAddr").textContent = shortHash(data.contractAddress);
    syncDeviceDropdown(data.devices);

    let verified = 0;
    let tampered = 0;

    if (!data.records.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted center">Belum ada record untuk filter ini.</td></tr>';
      document.getElementById("verifiedCount").textContent = "0";
      document.getElementById("tamperedCount").textContent = "0";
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
            ? escapeHtml(r.uvIndex) + " / " + Number(r.lux).toLocaleString("id-ID") + " lux"
            : "-";

        const catBadge = r.category
          ? '<span class="cat-pill ' + categoryClass(r.category) + '">' + escapeHtml(r.category) + "</span>"
          : "-";

        const hashDetail =
          r.verification === "TAMPERED"
            ? '<div class="small text-bad">Hash JSON: ' + escapeHtml(shortHash(r.expectedHash)) + "</div>"
            : "";

        const rowClass = r.verification === "TAMPERED" ? ' class="row-tampered"' : "";

        return (
          "<tr" + rowClass + ">" +
            "<td>" + r.index + "</td>" +
            '<td><span class="chip">' + escapeHtml(r.deviceId) + "</span></td>" +
            "<td>" + uvLux + "</td>" +
            "<td>" + catBadge + "</td>" +
            '<td class="mono small">' +
              '<span title="' + escapeHtml(r.onChainHash) + '">' + escapeHtml(shortHash(r.onChainHash)) + "</span>" +
              '<button class="copy-btn" data-hash="' + escapeHtml(r.onChainHash) + '">Copy</button>' +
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
  } catch (err) {
    errEl.textContent = "⚠️ " + err.message;
    errEl.classList.remove("hidden");
  }
}

document.getElementById("recordsBody").addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy-btn");
  if (!btn) return;
  const fullHash = btn.getAttribute("data-hash");
  const oldText = btn.textContent;
  try {
    await navigator.clipboard.writeText(fullHash);
    btn.textContent = "Copied!";
  } catch {
    btn.textContent = "Gagal";
  }
  setTimeout(() => {
    btn.textContent = oldText;
  }, 1200);
});

document.getElementById("deviceFilter").addEventListener("change", () => {
  refreshSensor();
  refreshHistory();
  refreshRecords();
});

async function refreshAll() {
  await Promise.allSettled([refreshSensor(), refreshHistory(), refreshRecords()]);
}

initChart();
refreshAll();
setInterval(refreshAll, 3000);