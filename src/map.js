export class SantaMap {
  constructor(containerId, offlineBadgeId) {
    this.container = document.getElementById(containerId);
    this.offlineBadge = document.getElementById(offlineBadgeId);
    this.map = null;
    this.sleighMarker = null;
    this.trailLine = null;
    this.fallbackCanvas = null;
    this.useFallback = false;
    this._hasCentered = false;
  }

  init(stops) {
    if (typeof window.L === 'undefined') {
      this._initFallbackRadar(stops);
      return;
    }

    try {
      this.map = window.L.map(this.container, {
        center: [25, 0],
        zoom: 2,
        minZoom: 2,
        maxZoom: 8,
        worldCopyJump: true
      });

      setTimeout(() => this.map && this.map.invalidateSize(), 250);
      window.addEventListener('resize', () => {
        if (this.map) this.map.invalidateSize();
      });

      const tiles = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      });

      tiles.on('tileerror', () => {
        if (this.offlineBadge) this.offlineBadge.classList.remove('hidden');
      });

      tiles.addTo(this.map);

      const sleighIcon = window.L.divIcon({
        className: 'santa-sleigh-pin',
        html: '<div class="santa-pin-wrap"><span class="santa-pulse-ring"></span><span class="santa-sleigh-emoji">🛷</span></div>',
        iconSize: [48, 48],
        iconAnchor: [24, 24]
      });

      this.sleighMarker = window.L.marker([89.9, 0], { icon: sleighIcon, zIndexOffset: 1000 }).addTo(this.map);
      this.trailLine = window.L.polyline([[89.9, 0]], {
        color: '#e53935',
        weight: 4,
        dashArray: '8 8',
        opacity: 0.9
      }).addTo(this.map);

      (stops || []).forEach((stop) => {
        window.L.circleMarker([stop.lat, stop.lng], {
          radius: 4,
          color: '#ffd97d',
          fillColor: '#e53935',
          fillOpacity: 0.9,
          weight: 1.5
        })
          .bindTooltip(stop.city, {
            permanent: true,
            direction: 'top',
            offset: [0, -4],
            className: 'stop-label'
          })
          .addTo(this.map);
      });
    } catch {
      this._initFallbackRadar(stops);
    }
  }

  _initFallbackRadar(stops) {
    this.useFallback = true;
    if (this.offlineBadge) this.offlineBadge.classList.remove('hidden');
    this.container.innerHTML = '';
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 360;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);
    this.fallbackCanvas = canvas;
    this._stops = stops || [];
  }

  update(lat, lng, trailCoords) {
    if (this.useFallback && this.fallbackCanvas) {
      this._drawFallback(lat, lng, trailCoords);
      return;
    }
    if (!this.map || !this.sleighMarker) return;
    this.sleighMarker.setLatLng([lat, lng]);
    if (this.trailLine && trailCoords.length > 0) {
      this.trailLine.setLatLngs(trailCoords);
    }
    if (!this._hasCentered) {
      this._hasCentered = true;
      this.map.setView([lat, lng], 3, { animate: false });
      this.map.invalidateSize();
    }
  }

  _drawFallback(lat, lng, trailCoords) {
    const ctx = this.fallbackCanvas.getContext('2d');
    const w = this.fallbackCanvas.width;
    const h = this.fallbackCanvas.height;
    ctx.fillStyle = '#061021';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 217, 125, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const project = (pLat, pLng) => [
      ((pLng + 180) / 360) * w,
      ((90 - pLat) / 180) * h
    ];

    if (trailCoords.length > 1) {
      ctx.strokeStyle = '#ffd97d';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      trailCoords.forEach(([tLat, tLng], idx) => {
        const [px, py] = project(tLat, tLng);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    (this._stops || []).forEach((stop) => {
      const [px, py] = project(stop.lat, stop.lng);
      ctx.fillStyle = '#ffd97d';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stop.city, px, py - 6);
    });

    const [sx, sy] = project(lat, lng);
    ctx.fillStyle = 'rgba(255, 217, 125, 0.25)';
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛷', sx, sy);
  }
}

export function computeSantaState(route, nowMs, savedProgress) {
  const stops = route.stops || [];
  if (stops.length === 0) {
    return {
      lat: 89.9,
      lng: 0,
      currentStop: { city: 'North Pole', country: 'Arctic Circle', dispatch: 'Preparing sleigh…' },
      nextStop: { city: 'Kiritimati', country: 'Kiribati' },
      presentsDelivered: 0,
      trailCoords: [[89.9, 0]],
      visitedStops: []
    };
  }

  const firstMs = Date.parse(stops[0].utcTime);
  const lastMs = Date.parse(stops[stops.length - 1].utcTime);
  const clampedMs = Math.max(firstMs, Math.min(lastMs, nowMs));

  let prevIdx = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (clampedMs >= Date.parse(stops[i].utcTime)) {
      prevIdx = i;
    }
  }
  const nextIdx = Math.min(stops.length - 1, prevIdx + 1);
  const prevStop = stops[prevIdx];
  const nextStop = stops[nextIdx];

  const t0 = Date.parse(prevStop.utcTime);
  const t1 = Date.parse(nextStop.utcTime);
  const frac = t1 > t0 ? (clampedMs - t0) / (t1 - t0) : 1;

  const lat = prevStop.lat + (nextStop.lat - prevStop.lat) * frac;
  const lng = prevStop.lng + (nextStop.lng - prevStop.lng) * frac;
  const presentsDelivered = Math.round(
    prevStop.presents + (nextStop.presents - prevStop.presents) * frac
  );

  const visitedStops = stops.slice(0, prevIdx + 1);
  const trailCoords = visitedStops.map((s) => [s.lat, s.lng]);
  trailCoords.push([lat, lng]);

  return {
    lat,
    lng,
    currentStop: prevStop,
    nextStop,
    presentsDelivered,
    trailCoords,
    visitedStops
  };
}
