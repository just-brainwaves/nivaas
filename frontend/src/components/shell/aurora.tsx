/** Slow moving pastel light behind every screen. Pure CSS, so it costs nothing at runtime. */
export function Aurora() {
  return (
    <div aria-hidden className="grain pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-canvas">
      <div className="absolute -top-[18%] -left-[10%] h-[55vmax] w-[55vmax] animate-drift-a rounded-full bg-[radial-gradient(circle,rgba(173,160,255,0.55),transparent_62%)] blur-3xl" />
      <div className="absolute top-[8%] -right-[14%] h-[48vmax] w-[48vmax] animate-drift-b rounded-full bg-[radial-gradient(circle,rgba(255,200,176,0.55),transparent_62%)] blur-3xl" />
      <div className="absolute -bottom-[22%] left-[18%] h-[50vmax] w-[50vmax] animate-drift-c rounded-full bg-[radial-gradient(circle,rgba(160,235,214,0.5),transparent_62%)] blur-3xl" />
      <div className="absolute right-[20%] -bottom-[10%] h-[30vmax] w-[30vmax] animate-drift-a rounded-full bg-[radial-gradient(circle,rgba(190,215,255,0.45),transparent_62%)] blur-3xl" />
      <div className="dot-grid absolute inset-x-0 top-0 h-[70vh]" />
    </div>
  )
}
