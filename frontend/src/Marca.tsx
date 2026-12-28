export default function Marca() {
  return (
    <div className="marca">
      <img src="/logo.png" alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
      <span>MiPulso</span>
    </div>
  )
}