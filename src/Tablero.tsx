import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BotonTablero } from './lib/canalLocal'
import type { InformeImpresoras } from './lib/impresoras'
import { Icono } from './Icono'

const GAP = 8
/** Tamaño mínimo de cada botón: según cuánto lugar hay entran más o menos por pantalla (y el resto va en otra página, sin scroll). */
const MIN_ANCHO = 92
const MIN_ALTO = 84
const INFORME_VIGENTE_MS = 10 * 60_000

const COLOR_ESTADO: Record<string, string> = {
  imprimiendo: 'var(--ojo)',
  terminada: 'var(--ok)',
  error: 'var(--alerta)',
  pausa: '#fbbf24',
  libre: 'var(--suave)',
  offline: '#64748b',
}

interface Props {
  botones: BotonTablero[]
  informe: InformeImpresoras
  alPulsar: (b: BotonTablero) => void
  /** Si está, el primer lugar es la cara: un botón que abre la vista con la cara. */
  cara?: () => void
  /** Si está, el primer lugar es "Volver" (estamos adentro de un submenú). */
  atras?: () => void
  /** Una línea arriba de los botones (por ejemplo lo que suena). */
  cabecera?: string
  /** Aviso corto abajo ("Abriendo Calculadora…"). */
  mensaje?: string
  compacto?: boolean
  /** Minutos que lleva sentado (se ve en el botón "Me levanté"). */
  sentadoMin?: number
}

/** Un semáforo con un puntito por impresora (solo si el informe es reciente). */
function Semaforo({ informe }: { informe: InformeImpresoras }) {
  if (informe.ts == null || Date.now() - informe.ts > INFORME_VIGENTE_MS || informe.impresoras.length === 0) return null
  return (
    <span className="tile-puntos" aria-hidden>
      {informe.impresoras.slice(0, 6).map((p, i) => (
        <i key={i} style={{ background: COLOR_ESTADO[p.estado] ?? 'var(--suave)' }} />
      ))}
    </span>
  )
}

/** La grilla de botones del celu. Se arma sola según el espacio: si no entran todos, pasa a otra página (nunca hay scroll). */
export function Tablero({ botones, informe, alPulsar, cara, atras, cabecera, mensaje, compacto, sentadoMin = 0 }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const [medida, setMedida] = useState({ cols: 4, filas: 2 })
  const [pagina, setPagina] = useState(0)

  useLayoutEffect(() => {
    const el = contenedor.current
    if (!el) return
    const minA = compacto ? MIN_ANCHO - 12 : MIN_ANCHO
    const minH = compacto ? MIN_ALTO - 10 : MIN_ALTO
    const medir = () => {
      const r = el.getBoundingClientRect()
      const cols = Math.max(2, Math.floor((r.width + GAP) / (minA + GAP)))
      const filas = Math.max(1, Math.floor((r.height + GAP) / (minH + GAP)))
      setMedida((m) => (m.cols === cols && m.filas === filas ? m : { cols, filas }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [compacto])

  const fijos = (cara ? 1 : 0) + (atras ? 1 : 0)
  const lugares = Math.max(1, medida.cols * medida.filas - fijos)
  const paginas = Math.max(1, Math.ceil(botones.length / lugares))
  useEffect(() => {
    if (pagina >= paginas) setPagina(paginas - 1)
  }, [pagina, paginas])
  const visibles = botones.slice(pagina * lugares, pagina * lugares + lugares)
  // Solo las filas que hacen falta, para que los botones se estiren y llenen el lugar (con un tope de alto).
  const filasUsadas = Math.max(1, Math.min(medida.filas, Math.ceil((visibles.length + fijos) / medida.cols)))

  return (
    <div className={`tablero${compacto ? ' compacto' : ''}`}>
      {cabecera && <div className="tablero-cabecera">{cabecera}</div>}
      <div ref={contenedor} className="tablero-area">
        <div className="tablero-grilla" style={{ gridTemplateColumns: `repeat(${medida.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${filasUsadas}, minmax(0, 150px))` }}>
          {atras && (
            <button className="tile tile-atras" onClick={atras} aria-label="Volver">
              <span className="tile-icono" aria-hidden>
                ◀
              </span>
              <span className="tile-nombre">Volver</span>
            </button>
          )}
          {cara && (
            <button className="tile tile-cara" onClick={cara} aria-label="Ver la cara de Nooby">
              <svg viewBox="0 0 100 80" aria-hidden>
                <circle cx="32" cy="32" r="11" className="ojo-mini" />
                <circle cx="68" cy="32" r="11" className="ojo-mini" />
                <circle cx="35" cy="34" r="5" className="pupila-mini" />
                <circle cx="71" cy="34" r="5" className="pupila-mini" />
                <path d="M30 56 Q50 70 70 56" className="boca-mini" />
              </svg>
              <span className="tile-nombre">Nooby</span>
            </button>
          )}
          {visibles.map((b) => (
            <button key={b.id} className={`tile tile-${b.tipo}`} onClick={() => alPulsar(b)} aria-label={b.nombre}>
              <span className="tile-icono" aria-hidden>
                <Icono icono={b.icono} />
              </span>
              <span className="tile-nombre">{b.nombre}</span>
              {((b.tipo === 'impresoras' && !b.filtro) || (b.tipo === 'submenu' && b.hijos?.some((h) => h.tipo === 'fotos'))) && <Semaforo informe={informe} />}
              {b.tipo === 'levante' && sentadoMin > 0 && <span className="tile-detalle">sentado {sentadoMin} min</span>}
              {b.tipo === 'submenu' && <span className="tile-sub" aria-hidden>›</span>}
            </button>
          ))}
        </div>
      </div>
      {paginas > 1 && (
        <div className="tablero-pie">
          <span className="tablero-paginas">
            <button className="pagina-btn" onClick={() => setPagina((p) => (p - 1 + paginas) % paginas)} aria-label="Página anterior">
              ‹
            </button>
            {Array.from({ length: paginas }, (_, i) => (
              <i key={i} className={i === pagina ? 'activa' : ''} />
            ))}
            <button className="pagina-btn" onClick={() => setPagina((p) => (p + 1) % paginas)} aria-label="Página siguiente">
              ›
            </button>
          </span>
        </div>
      )}
      {/* El aviso corto flota arriba de los botones: no ocupa lugar, así nada se corre cuando aparece o se va. */}
      {mensaje && (
        <div className="tablero-mensaje" role="status">
          {mensaje}
        </div>
      )}
    </div>
  )
}
