// Tiny dependency-free confetti burst (canvas). Respects "reduce motion".
const COLORS = ['#16a37a', '#34d399', '#f2b04a', '#f87171', '#60a5fa', '#a78bfa', '#f472b6']

export function confetti({ count = 150, duration = 2400 } = {}) {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9999 })
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = window.innerWidth * dpr
  canvas.height = window.innerHeight * dpr
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  const parts = Array.from({ length: count }, () => ({
    x: window.innerWidth / 2 + (Math.random() - 0.5) * 240,
    y: window.innerHeight * 0.4,
    vx: (Math.random() - 0.5) * 15,
    vy: -Math.random() * 15 - 5,
    g: 0.34 + Math.random() * 0.2,
    s: 6 + Math.random() * 7,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.4,
    color: COLORS[(Math.random() * COLORS.length) | 0],
  }))
  const t0 = performance.now()
  const frame = (t) => {
    const el = t - t0
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    for (const p of parts) {
      p.vy += p.g
      p.x += p.vx
      p.y += p.vy
      p.vx *= 0.99
      p.r += p.vr
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - el / duration)
      ctx.translate(p.x, p.y)
      ctx.rotate(p.r)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6)
      ctx.restore()
    }
    if (el < duration) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
