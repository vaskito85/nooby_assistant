/** El ícono de un botón: un emoji, o un dibujo propio si empieza con "svg:" (los emojis no tienen una impresora 3D). */
export function Icono({ icono }: { icono: string }) {
  if (icono === 'svg:imp3d') {
    return (
      <svg className="icono-svg" viewBox="0 0 64 64" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="9" y="5" width="46" height="52" rx="6" />
        <path d="M13 21h38" />
        <rect x="25" y="15" width="14" height="9" rx="2" fill="currentColor" stroke="none" />
        <path d="M29 24l3 7 3-7z" fill="currentColor" stroke="none" />
        <rect x="26" y="38" width="12" height="9" rx="1.5" fill="currentColor" opacity="0.55" stroke="none" />
        <path d="M13 49h38" />
      </svg>
    )
  }
  return <>{icono}</>
}
