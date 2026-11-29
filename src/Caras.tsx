import { useEffect, useState } from 'react'
import { Cara } from './Cara'
import { EscenaNooby } from './EscenasNooby'
import { Mirada } from './lib/mirada'
import { NOMBRES_ESCENAS, type EscenaNooby as TipoEscena } from './lib/escenasNooby'
import type { Humor } from './lib/rostro'

const HUMORES: { humor: Humor; nombre: string }[] = [
  { humor: 'baile', nombre: 'Baile' },
  { humor: 'normal', nombre: 'Normal' },
  { humor: 'feliz', nombre: 'Feliz' },
  { humor: 'risa', nombre: 'Risa' },
  { humor: 'atento', nombre: 'Atento' },
  { humor: 'hablando', nombre: 'Hablando' },
  { humor: 'pensando', nombre: 'Pensando' },
  { humor: 'confuso', nombre: 'Confuso' },
  { humor: 'sorprendido', nombre: 'Sorprendido' },
  { humor: 'triste', nombre: 'Triste' },
  { humor: 'enojado', nombre: 'Enojado' },
  { humor: 'alerta', nombre: 'Alerta' },
  { humor: 'bostezo', nombre: 'Bostezo' },
  { humor: 'dormido', nombre: 'Dormido' },
]

/** Galería de expresiones (`/#/caras`): sirve para ver todas las caras y probar cómo mueve la boca con un texto. */
export function Caras() {
  const [humor, setHumor] = useState<Humor>('normal')
  const [texto, setTexto] = useState('Hola, soy Nooby. ¿Qué hacemos ahora?')
  const [escena, setEscena] = useState<TipoEscena | null>(null)
  const [dia, setDia] = useState(true)

  useEffect(() => {
    const m = new Mirada(document.documentElement)
    return () => m.detener()
  }, [])

  const decir = () => {
    window.dispatchEvent(new CustomEvent('nooby-habla', { detail: texto }))
    setHumor('hablando')
    window.setTimeout(() => setHumor('normal'), Math.max(1500, (texto.length / 14) * 1000 + 600))
  }

  return (
    <main className="pn caras-galeria">
      <h1 className="pn-titulo">Caras de Nooby</h1>
      <div className="caras-escena">{escena ? <EscenaNooby escena={escena} dia={dia} /> : <Cara humor={humor} bateria={{ nivel: 0.78, cargando: true }} />}</div>
      <div className="pn-fila caras-botones">
        {HUMORES.map((h) => (
          <button key={h.humor} className="pn-ficha" aria-pressed={!escena && humor === h.humor} onClick={() => (setEscena(null), setHumor(h.humor))}>
            {h.nombre}
          </button>
        ))}
      </div>
      <div className="pn-fila caras-botones">
        {(Object.keys(NOMBRES_ESCENAS) as TipoEscena[]).map((e) => (
          <button key={e} className="pn-ficha" aria-pressed={escena === e} onClick={() => setEscena(e)}>
            {NOMBRES_ESCENAS[e]}
          </button>
        ))}
        <button className="pn-ficha" aria-pressed={!dia} onClick={() => setDia((d) => !d)}>
          {dia ? 'Día' : 'Noche'}
        </button>
      </div>
      <div className="pn-tarjeta">
        <label className="pn-campo">
          <span>Texto para que la boca lo diga</span>
          <input className="pn-input" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <div className="pn-fila">
          <button className="pn-btn primario" onClick={decir}>
            ▶ Decirlo
          </button>
        </div>
      </div>
    </main>
  )
}
