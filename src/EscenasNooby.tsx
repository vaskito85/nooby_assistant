import { useId, type ReactNode } from 'react'
import type { EscenaNooby } from './lib/escenasNooby'

// Nooby con cuerpo, en escenas animadas (SVG con animaciones SMIL, lentas y suaves). Cada escena ocupa el mismo cuadro que la cara
// (500 × 400), así nada se corre. Hay dos usos: el clima (playa, paseo, paraguas) y el descanso (pescar, bici, soga, mate, dormir),
// más el baile (cuando suena música).

const TEAL = '#2dd4bf'
const TEAL_OSC = '#0f766e'
const TEAL_CLARO = '#99f6e4'
const PLACA = '#16243f'
const RIM = '#5eead4'
const CEJA = '#9af0e3'
const SPLINE = '0.45 0 0.55 1'

// ---------- animaciones ----------
const tiempos = (n: number) => Array.from({ length: n }, (_, i) => (i / (n - 1)).toFixed(3)).join(';')
const curvas = (n: number) => Array.from({ length: n - 1 }, () => SPLINE).join(';')

/** Gira un grupo entre ángulos (en grados) alrededor de (cx, cy). `kt` son los instantes (0..1) de cada ángulo; si no, van parejos. */
function Rotar({ v, dur, demora = 0, cx = 0, cy = 0, lineal = false, kt }: { v: number[]; dur: number; demora?: number; cx?: number; cy?: number; lineal?: boolean; kt?: number[] }) {
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      values={v.map((a) => `${a} ${cx} ${cy}`).join(';')}
      keyTimes={kt ? kt.join(';') : tiempos(v.length)}
      calcMode={lineal ? 'linear' : 'spline'}
      keySplines={lineal ? undefined : curvas(v.length)}
      dur={`${dur}s`}
      begin={`${demora}s`}
      repeatCount="indefinite"
    />
  )
}

/** Mueve un grupo entre posiciones [x, y]. */
function Mover({ v, dur, demora = 0, lineal = false, tiemposPropios }: { v: [number, number][]; dur: number; demora?: number; lineal?: boolean; tiemposPropios?: number[] }) {
  return (
    <animateTransform
      attributeName="transform"
      type="translate"
      values={v.map(([x, y]) => `${x} ${y}`).join(';')}
      keyTimes={tiemposPropios ? tiemposPropios.join(';') : tiempos(v.length)}
      calcMode={lineal ? 'linear' : 'spline'}
      keySplines={lineal ? undefined : curvas(v.length)}
      dur={`${dur}s`}
      begin={`${demora}s`}
      repeatCount="indefinite"
    />
  )
}

function Parpadear({ valores, dur, demora = 0 }: { valores: number[]; dur: number; demora?: number }) {
  return <animate attributeName="opacity" values={valores.join(';')} keyTimes={tiempos(valores.length)} dur={`${dur}s`} begin={`${demora}s`} repeatCount="indefinite" />
}

// ---------- el cuerpo de Nooby ----------
// Proporciones "chibi": cabeza grande, cuerpito de frijol con panza clara, brazos y piernas cortitos con contorno oscuro, manoplas y zapatillas.
// Origen: la base del cuello. La cabeza queda arriba (hasta y = -98), el torso abajo (hasta y = 56), las caderas en y = 52 y los hombros en y = 10.
type Boca = 'sonrisa' | 'abierta' | 'o'

function Cabeza({ gafas = false, boca = 'sonrisa', dormida = false, extra, anima, quieta = false, mira = [0, 0] }: { gafas?: boolean; boca?: Boca; dormida?: boolean; extra?: ReactNode; anima?: ReactNode; quieta?: boolean; mira?: [number, number] }) {
  return (
    <g>
      {/* la cabeza se ladea un poquito, como si respirara (alrededor del cuello) */}
      {anima ?? (quieta ? null : <Rotar v={[-2.5, 2.5, -2.5]} dur={4.6} />)}
      <g transform="translate(0 -50)">
        {/* orejitas (auriculares) */}
        <rect x="-69" y="-12" width="12" height="30" rx="6" fill={TEAL} stroke={TEAL_OSC} strokeWidth="2.5" />
        <rect x="57" y="-12" width="12" height="30" rx="6" fill={TEAL} stroke={TEAL_OSC} strokeWidth="2.5" />
        <rect x="-60" y="-48" width="120" height="96" rx="36" fill={PLACA} stroke={RIM} strokeWidth="4" />
        <ellipse cx="-39" cy="15" rx="11" ry="7" fill="#ff8fab" opacity="0.4" />
        <ellipse cx="39" cy="15" rx="11" ry="7" fill="#ff8fab" opacity="0.4" />
        {dormida ? (
          <g fill="none" stroke="#eef4ff" strokeWidth="4" strokeLinecap="round">
            <path d="M-38 -6 Q-24 4 -10 -6" />
            <path d="M10 -6 Q24 4 38 -6" />
          </g>
        ) : (
          <>
            <ellipse cx="-24" cy="-8" rx="13" ry="15" fill="#eef4ff" />
            <ellipse cx="24" cy="-8" rx="13" ry="15" fill="#eef4ff" />
            {/* hacia dónde mira (dx, dy) */}
            <g transform={`translate(${mira[0]} ${mira[1]})`}>
              <circle cx="-22" cy="-6" r="8.5" fill={TEAL} />
              <circle cx="26" cy="-6" r="8.5" fill={TEAL} />
              <circle cx="-22" cy="-6" r="4.2" fill="#0b1224" />
              <circle cx="26" cy="-6" r="4.2" fill="#0b1224" />
              <circle cx="-25" cy="-10" r="2.6" fill="#fff" />
              <circle cx="23" cy="-10" r="2.6" fill="#fff" />
            </g>
            <g fill={PLACA}>
              <ellipse cx="-24" cy="-8" rx="14" ry="16" opacity="0">
                <Parpadear valores={[0, 0, 1, 0, 0]} dur={4.2} />
              </ellipse>
              <ellipse cx="24" cy="-8" rx="14" ry="16" opacity="0">
                <Parpadear valores={[0, 0, 1, 0, 0]} dur={4.2} />
              </ellipse>
            </g>
            <g fill="none" stroke={CEJA} strokeWidth="4" strokeLinecap="round">
              <path d="M-38 -30 Q-24 -37 -10 -31" />
              <path d="M10 -31 Q24 -37 38 -30" />
            </g>
          </>
        )}
        {extra}
        {gafas && (
          <g>
            <rect x="-44" y="-22" width="36" height="24" rx="9" fill="#0b1224" stroke="#e2e8f0" strokeWidth="2.5" />
            <rect x="8" y="-22" width="36" height="24" rx="9" fill="#0b1224" stroke="#e2e8f0" strokeWidth="2.5" />
            <path d="M-8 -12 H8" stroke="#e2e8f0" strokeWidth="3" />
            <path d="M-38 -16 l8 -2 M14 -16 l8 -2" stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          </g>
        )}
        {boca === 'sonrisa' && <path d="M-16 25 Q0 39 16 25" fill="none" stroke={RIM} strokeWidth="5" strokeLinecap="round" />}
        {boca === 'abierta' && (
          <>
            <path d="M-18 24 Q0 51 18 24 Z" fill="#3b1624" stroke={RIM} strokeWidth="4" strokeLinejoin="round" />
            <path d="M-9 27 Q0 33 9 27 Z" fill="#f6f8ff" />
            <ellipse cx="0" cy="38" rx="7" ry="4" fill="#fb7185" />
          </>
        )}
        {boca === 'o' && <ellipse cx="0" cy="30" rx="6" ry="7" fill="#3b1624" stroke={RIM} strokeWidth="3.5" />}
      </g>
    </g>
  )
}

function Torso() {
  return (
    <g>
      <rect x="-28" y="-2" width="56" height="58" rx="25" fill={TEAL} stroke={TEAL_OSC} strokeWidth="3" />
      <ellipse cx="0" cy="31" rx="16" ry="18" fill={TEAL_CLARO} opacity="0.6" />
      <circle cx="0" cy="30" r="6.5" fill="#0b1224" opacity="0.25" />
      <circle cx="0" cy="30" r="3.4" fill="#eef4ff" />
    </g>
  )
}

type Giro = { v: number[]; dur: number; demora?: number; lineal?: boolean; kt?: number[] }

/**
 * Un brazo (manopla clara) o una pierna (con zapatilla): un palito grueso con contorno oscuro y la punta redonda. Sale de (x, y) y apunta
 * hacia abajo; `angulo` lo gira (o `giro` lo balancea). Lo que se le pone adentro (`children`) viaja con él: el origen es el hombro y +y va a lo largo del brazo.
 */
function Miembro({ x, y, largo, angulo = 0, giro, ancho = 13, pierna = false, children }: { x: number; y: number; largo: number; angulo?: number; giro?: Giro; ancho?: number; pierna?: boolean; children?: ReactNode }) {
  const cuerpo = (
    <>
      <line x1="0" y1="0" x2="0" y2={largo} stroke={TEAL_OSC} strokeWidth={ancho + 4.5} strokeLinecap="round" />
      <line x1="0" y1="0" x2="0" y2={largo} stroke={TEAL} strokeWidth={ancho} strokeLinecap="round" />
      {pierna ? (
        <g>
          <ellipse cx="5" cy={largo + 2} rx="12" ry="7" fill="#f8fafc" stroke={TEAL_OSC} strokeWidth="2.5" />
          <path d={`M-6 ${largo + 7} H16`} stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : (
        <circle cx="0" cy={largo} r={ancho / 2 + 3} fill={TEAL_CLARO} stroke={TEAL_OSC} strokeWidth="2.5" />
      )}
      {children}
    </>
  )
  return giro ? (
    <g transform={`translate(${x} ${y})`}>
      <g>
        <Rotar v={giro.v} dur={giro.dur} demora={giro.demora} lineal={giro.lineal} kt={giro.kt} />
        {cuerpo}
      </g>
    </g>
  ) : (
    <g transform={`translate(${x} ${y}) rotate(${angulo})`}>{cuerpo}</g>
  )
}

const Pierna = (p: { x: number; largo?: number; angulo?: number; giro?: Giro }) => <Miembro x={p.x} y={52} largo={p.largo ?? 34} angulo={p.angulo} giro={p.giro} ancho={14} pierna />
const Brazo = (p: { lado: -1 | 1; largo?: number; angulo?: number; giro?: Giro; children?: ReactNode }) => (
  <Miembro x={27 * p.lado} y={10} largo={p.largo ?? 36} angulo={p.angulo} giro={p.giro} ancho={12}>
    {p.children}
  </Miembro>
)

/** La figura entera ubicada en la escena (los pies quedan en y + 117 × k). `bote` hace que suba y baje (caminar, saltar). */
function Figura({ x, y, k = 1, bote, children }: { x: number; y: number; k?: number; bote?: { v: [number, number][]; dur: number; demora?: number; tiempos?: number[]; lineal?: boolean }; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g>
        {bote && <Mover v={bote.v} dur={bote.dur} demora={bote.demora} tiemposPropios={bote.tiempos} lineal={bote.lineal} />}
        <g transform="translate(0 25)">{children}</g>
      </g>
    </g>
  )
}

// ---------- el marco de cada escena ----------
function Marco({ fondo, children }: { fondo: string; children: ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg viewBox="0 0 500 400" xmlns="http://www.w3.org/2000/svg" role="img" focusable="false">
      <defs>
        <clipPath id={`m${id}`}>
          <rect width="500" height="400" rx="34" />
        </clipPath>
      </defs>
      <g clipPath={`url(#m${id})`}>
        <rect width="500" height="400" fill={fondo} />
        {children}
      </g>
      <rect x="2" y="2" width="496" height="396" rx="33" fill="none" stroke={RIM} strokeWidth="4" opacity="0.35" />
    </svg>
  )
}

function Nube({ x, y, k = 1, color = '#f8fafc', dx = 16, dur = 12, demora = 0 }: { x: number; y: number; k?: number; color?: string; dx?: number; dur?: number; demora?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g>
        <Mover v={[[-dx, 0], [dx, 0], [-dx, 0]]} dur={dur} demora={demora} />
        <path d="M-42 0a22 22 0 0 1 8-42 28 28 0 0 1 52-8 24 24 0 0 1 40 14 20 20 0 0 1-4 36z" fill={color} />
      </g>
    </g>
  )
}

function Estrellas({ cantidad = 14 }: { cantidad?: number }) {
  const puestos = Array.from({ length: cantidad }, (_, i) => ({ x: 20 + ((i * 97) % 460), y: 16 + ((i * 53) % 170), r: 1.5 + (i % 3) * 0.8, d: 1.8 + (i % 5) * 0.6 }))
  return (
    <g fill="#f8fafc">
      {puestos.map((e, i) => (
        <circle key={i} cx={e.x} cy={e.y} r={e.r}>
          <Parpadear valores={[0.25, 1, 0.25]} dur={e.d} demora={i * 0.3} />
        </circle>
      ))}
    </g>
  )
}

function Luna({ x, y, fondo }: { x: number; y: number; fondo: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r="30" fill="#f1f5f9" />
      <circle cx={x + 14} cy={y - 8} r="26" fill={fondo} />
    </g>
  )
}

function SolDia({ x, y, r = 32 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fde047" opacity="0.35">
        <animate attributeName="r" values={`${r};${r + 16};${r}`} dur="3.6s" repeatCount="indefinite" />
      </circle>
      <circle cx={x} cy={y} r={r} fill="#fde047" />
    </g>
  )
}

// ---------- escenas ----------

/** Con calor: en la playa, con anteojos de sol, saludando bajo una sombrilla. */
function Playa({ dia }: { dia: boolean }) {
  const cielo = dia ? '#7dd3fc' : '#1e293b'
  return (
    <Marco fondo={cielo}>
      {dia ? <SolDia x={410} y={84} /> : (<><Estrellas /><Luna x={410} y={84} fondo={cielo} /></>)}
      <g>
        <Mover v={[[-60, 0], [60, 0], [-60, 0]]} dur={16} />
        <path d="M120 70 q8 -10 16 0 q8 -10 16 0" fill="none" stroke={dia ? '#334155' : '#cbd5e1'} strokeWidth="3" strokeLinecap="round" />
        <path d="M170 96 q6 -8 12 0 q6 -8 12 0" fill="none" stroke={dia ? '#334155' : '#cbd5e1'} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <rect y="206" width="500" height="80" fill={dia ? '#0ea5e9' : '#0c4a6e'} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Mover v={[[-16, 0], [16, 0], [-16, 0]]} dur={5 + i} demora={i * 0.8} />
          <path d={`M-20 ${228 + i * 22} q30 -12 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0`} fill="none" stroke="#fff" strokeWidth="3" opacity="0.55" strokeLinecap="round" />
        </g>
      ))}
      <rect y="282" width="500" height="120" fill={dia ? '#fcd34d' : '#a16207'} />
      <path d="M0 300 Q120 284 250 302 T500 294 V312 H0Z" fill={dia ? '#fbbf24' : '#854d0e'} opacity="0.6" />
      <rect x="56" y="336" width="150" height="24" rx="5" fill="#f472b6" />
      <rect x="56" y="342" width="150" height="5" fill="#fff" opacity="0.5" />
      <line x1="112" y1="190" x2="112" y2="340" stroke="#78350f" strokeWidth="7" strokeLinecap="round" />
      <path d="M44 196 A68 56 0 0 1 180 196 Z" fill="#ef4444" />
      <path d="M78 196 L112 142 L146 196 Z" fill="#fff" opacity="0.9" />
      <path d="M44 196 q17 12 34 0 q17 12 34 0 q17 12 34 0 q17 12 34 0" fill="#ef4444" stroke="#ef4444" strokeWidth="2" />
      <g>
        <Mover v={[[0, 0], [0, -62], [0, 0]]} dur={1.5} />
        <circle cx="410" cy="334" r="16" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <path d="M410 318 a16 16 0 0 1 14 8 h-28 a16 16 0 0 1 14 -8z" fill="#3b82f6" />
        <path d="M394 334 a16 16 0 0 0 16 16 v-16z" fill="#ef4444" />
      </g>
      <ellipse cx="300" cy="316" rx="46" ry="8" fill="#0b1224" opacity="0.15" />
      <Figura x={300} y={196} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 2.4 }}>
        <Pierna x={-12} angulo={5} />
        <Pierna x={12} angulo={-5} />
        <Torso />
        <Brazo lado={-1} angulo={26}>
          <rect x="-9" y="22" width="18" height="24" rx="3" fill="#fb923c" stroke="#fff" strokeWidth="2" />
          <line x1="3" y1="22" x2="9" y2="6" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </Brazo>
        <Brazo lado={1} giro={{ v: [-150, -178, -150], dur: 0.9 }} />
        <Cabeza gafas boca="sonrisa" />
      </Figura>
    </Marco>
  )
}

/** Caminando de paseo: el paisaje se desplaza y él camina en el lugar. */
function Paseo({ dia, paraguas = false }: { dia: boolean; paraguas?: boolean }) {
  const cielo = paraguas ? '#64748b' : dia ? '#bae6fd' : '#0f172a'
  const arbol = (x: number) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <rect x="-6" y="262" width="12" height="62" fill="#78350f" />
      <circle cx="0" cy="248" r="34" fill={paraguas ? '#15803d' : '#16a34a'} />
      <circle cx="-18" cy="264" r="22" fill={paraguas ? '#166534' : '#22c55e'} />
      <circle cx="20" cy="266" r="20" fill={paraguas ? '#166534' : '#22c55e'} />
    </g>
  )
  return (
    <Marco fondo={cielo}>
      {!paraguas && (dia ? <SolDia x={92} y={80} r={26} /> : (<><Estrellas /><Luna x={92} y={80} fondo={cielo} /></>))}
      <Nube x={310} y={90} k={1.1} color={paraguas ? '#94a3b8' : dia ? '#f8fafc' : '#334155'} dur={14} />
      <Nube x={140} y={130} k={0.8} color={paraguas ? '#64748b' : dia ? '#f1f5f9' : '#1e293b'} dur={11} demora={2} />
      <path d="M0 262 Q120 200 250 252 T500 232 V400 H0Z" fill={paraguas ? '#4d7c0f' : dia ? '#86efac' : '#14532d'} />
      <path d="M0 300 Q150 250 300 296 T500 282 V400 H0Z" fill={paraguas ? '#3f6212' : dia ? '#4ade80' : '#166534'} />
      <g>
        <Mover v={[[0, 0], [-540, 0]]} dur={18} lineal />
        {[70, 250, 430, 610, 790, 970].map(arbol)}
      </g>
      <rect y="326" width="500" height="80" fill={paraguas ? '#475569' : '#d6d3d1'} />
      <g>
        <Mover v={[[0, 0], [-80, 0]]} dur={1.2} lineal />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={i * 80 + 20} y="364" width="44" height="6" rx="3" fill="#fff" opacity="0.7" />
        ))}
      </g>
      <Figura x={250} y={206} bote={{ v: [[0, 0], [0, -4], [0, 0]], dur: 0.9 }}>
        <Pierna x={-12} giro={{ v: [-26, 26, -26], dur: 1.8 }} />
        <Pierna x={12} giro={{ v: [26, -26, 26], dur: 1.8 }} />
        <Torso />
        <Brazo lado={-1} giro={{ v: [24, -24, 24], dur: 1.8 }} />
        {paraguas ? (
          <>
            <Brazo lado={1} angulo={-100} />
            <line x1="62" y1="-112" x2="62" y2="6" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
            <path d="M-45 -112 A95 60 0 0 1 145 -112 Z" fill="#f43f5e" />
            <path d="M-45 -112 q23.75 14 47.5 0 q23.75 14 47.5 0 q23.75 14 47.5 0 q23.75 14 47.5 0" fill="#f43f5e" stroke="#f43f5e" strokeWidth="2" />
            <path d="M30 -164 L38 -118" stroke="#fff" strokeWidth="3" opacity="0.5" strokeLinecap="round" />
          </>
        ) : (
          <Brazo lado={1} giro={{ v: [-24, 24, -24], dur: 1.8 }} />
        )}
        <Cabeza boca="sonrisa" />
      </Figura>
      {paraguas && (
        <>
          {[0, 1].map((g) => (
            <g key={g} stroke="#bfdbfe" strokeWidth="2.5" strokeLinecap="round" opacity="0.8">
              <animateTransform attributeName="transform" type="translate" values="0 -80;-30 440" dur={`${0.85 + g * 0.2}s`} begin={`${g * 0.3}s`} repeatCount="indefinite" />
              {Array.from({ length: 14 }, (_, i) => (
                <line key={i} x1={20 + ((i * 37 + g * 19) % 520)} y1={(i * 61) % 300} x2={14 + ((i * 37 + g * 19) % 520)} y2={((i * 61) % 300) + 22} />
              ))}
            </g>
          ))}
          {[110, 300, 420].map((x, i) => (
            <ellipse key={x} cx={x} cy={372 + (i % 2) * 8} rx="4" ry="1.5" fill="none" stroke="#bfdbfe" strokeWidth="2">
              <animate attributeName="rx" values="4;26" dur="1.4s" begin={`${i * 0.45}s`} repeatCount="indefinite" />
              <animate attributeName="ry" values="1.5;8" dur="1.4s" begin={`${i * 0.45}s`} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="1.4s" begin={`${i * 0.45}s`} repeatCount="indefinite" />
            </ellipse>
          ))}
        </>
      )}
    </Marco>
  )
}

/** Pescando en el muelle al atardecer: sentado con las piernitas colgando, el flotador sube y baja y de vez en cuando salta un pez. */
function Pescar() {
  return (
    <Marco fondo="#fcd9a8">
      <rect width="500" height="130" fill="#fde68a" />
      <circle cx="372" cy="236" r="44" fill="#fb923c" />
      <path d="M0 250 L70 190 L130 236 L210 170 L300 240 L380 196 L500 250Z" fill="#a8a29e" opacity="0.7" />
      <rect y="250" width="500" height="150" fill="#38bdf8" />
      <g stroke="#fff" strokeWidth="3" opacity="0.5" strokeLinecap="round" fill="none">
        <path d="M290 270 h60" />
        <path d="M410 300 h50" />
        <path d="M330 330 h70" />
      </g>
      <g>
        <animateMotion path="M0 0 Q 36 -96 72 0" dur="9s" keyPoints="0;0;1;1" keyTimes="0;0.78;0.9;1" calcMode="linear" rotate="auto" repeatCount="indefinite" />
        <g transform="translate(340 330)">
          <g opacity="0">
            <Parpadear valores={[0, 0, 1, 1, 0, 0]} dur={9} />
            <ellipse rx="16" ry="7" fill="#f97316" />
            <path d="M-14 0 L-28 -9 L-28 9Z" fill="#ea580c" />
            <circle cx="8" cy="-2" r="2" fill="#fff" />
          </g>
        </g>
      </g>
      <rect x="0" y="262" width="272" height="16" fill="#92400e" />
      <rect x="0" y="278" width="272" height="4" fill="#78350f" opacity="0.6" />
      {[34, 120, 230].map((x) => (
        <rect key={x} x={x - 5} y="278" width="10" height="70" fill="#78350f" />
      ))}
      <Figura x={226} y={181} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 3 }}>
        <Pierna x={-12} largo={32} giro={{ v: [-60, -70, -60], dur: 2.8 }} />
        <Pierna x={12} largo={32} giro={{ v: [-66, -56, -66], dur: 2.8 }} />
        <Torso />
        <Brazo lado={-1} angulo={34} />
        <Brazo lado={1} angulo={-72} />
        <Cabeza boca="sonrisa" />
      </Figura>
      <line x1="289" y1="227" x2="420" y2="118" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
      <line x1="420" y1="118" x2="420" y2="292" stroke="#f8fafc" strokeWidth="1.6" opacity="0.9" />
      <g>
        <Mover v={[[0, 0], [0, 7], [0, 0]]} dur={2.2} />
        <circle cx="420" cy="292" r="7" fill="#ef4444" />
        <path d="M413 292 a7 7 0 0 0 14 0z" fill="#fff" />
        <ellipse cx="420" cy="300" rx="9" ry="2.5" fill="none" stroke="#fff" strokeWidth="1.6" opacity="0.7">
          <animate attributeName="rx" values="6;22" dur="2.2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.8;0" dur="2.2s" repeatCount="indefinite" />
        </ellipse>
      </g>
    </Marco>
  )
}

/** Dónde queda la rodilla (o el codo) de un miembro de dos tramos (origen → articulación → punta). Se dobla hacia el lado de la izquierda de la dirección. */
function articulacion(cx: number, cy: number, px: number, py: number, l1: number, l2: number): [number, number] {
  const dx = px - cx
  const dy = py - cy
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const ux = dx / Math.hypot(dx, dy)
  const uy = dy / Math.hypot(dx, dy)
  return [cx + a * ux + h * uy, cy + a * uy - h * ux]
}

/** En bicicleta: inclinado hacia adelante, las ruedas giran, las piernas pedalean y el paisaje pasa. */
function Bici() {
  const cadera: [number, number] = [204, 272]
  const pedal: [number, number] = [222, 334]
  const R = 15
  const manos: [number, number] = [300, 252]
  const pasos = 12
  const lean = 28
  const rad = (lean * Math.PI) / 180
  // hombro: (27, 10) del torso, girado `lean` grados alrededor de la cadera (0, 52)
  const hx = 27
  const hy = 10 - 52
  const hombro: [number, number] = [cadera[0] + hx * Math.cos(rad) - hy * Math.sin(rad), cadera[1] + hx * Math.sin(rad) + hy * Math.cos(rad)]
  const trazo = (fase: number) => {
    const ds: string[] = []
    const ps: [number, number][] = []
    for (let i = 0; i <= pasos; i++) {
      const ang = ((i / pasos) * 360 + fase) * (Math.PI / 180)
      const p: [number, number] = [pedal[0] + R * Math.cos(ang), pedal[1] + R * Math.sin(ang)]
      const k = articulacion(cadera[0], cadera[1], p[0], p[1], 42, 42)
      ds.push(`M${cadera[0]} ${cadera[1]} L${k[0].toFixed(1)} ${k[1].toFixed(1)} L${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
      ps.push(p)
    }
    return { ds: ds.join(';'), ps }
  }
  const pierna1 = trazo(0)
  const pierna2 = trazo(180)
  const brazo = (dx: number) => {
    const m: [number, number] = [manos[0] + dx, manos[1] - Math.abs(dx) * 0.3]
    const c = articulacion(m[0], m[1], hombro[0], hombro[1], 30, 30)
    return { d: `M${hombro[0].toFixed(1)} ${hombro[1].toFixed(1)} L${c[0].toFixed(1)} ${c[1].toFixed(1)} L${m[0]} ${m[1]}`, m }
  }
  const brazoAtras = brazo(-5)
  const brazoFrente = brazo(2)
  const zapatilla = (ps: [number, number][]) => (
    <ellipse rx="11" ry="6.5" fill="#f8fafc" stroke={TEAL_OSC} strokeWidth="2.5" cx={ps[0][0]} cy={ps[0][1] + 3}>
      <animate attributeName="cx" values={ps.map((p) => p[0].toFixed(1)).join(';')} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
      <animate attributeName="cy" values={ps.map((p) => (p[1] + 3).toFixed(1)).join(';')} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
    </ellipse>
  )
  const rueda = (cx: number) => (
    <g transform={`translate(${cx} 334)`}>
      <circle r="44" fill="none" stroke="#1e293b" strokeWidth="7" />
      <g>
        <Rotar v={[0, 360]} dur={0.9} lineal />
        {[0, 45, 90, 135].map((a) => (
          <line key={a} x1="0" y1="-42" x2="0" y2="42" stroke="#94a3b8" strokeWidth="2" transform={`rotate(${a})`} />
        ))}
      </g>
      <circle r="5" fill="#1e293b" />
    </g>
  )
  return (
    <Marco fondo="#bfdbfe">
      <SolDia x={414} y={78} r={26} />
      <Nube x={130} y={84} dur={13} />
      <g>
        <Mover v={[[0, 0], [-500, 0]]} dur={26} lineal />
        <path d="M0 250 L90 150 L170 240 L260 140 L330 230 L410 160 L500 250 L590 150 L670 240 L760 140 L830 230 L910 160 L1000 250 V300 H0Z" fill="#94a3b8" opacity="0.65" />
      </g>
      <g>
        <Mover v={[[0, 0], [-500, 0]]} dur={11} lineal />
        <path d="M0 290 Q125 232 250 286 T500 290 T750 286 T1000 290 V400 H0Z" fill="#86efac" />
      </g>
      <rect y="356" width="500" height="50" fill="#94a3b8" />
      <g>
        <Mover v={[[0, 0], [-100, 0]]} dur={0.6} lineal />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={i * 100 + 10} y="380" width="52" height="6" rx="3" fill="#f8fafc" />
        ))}
      </g>
      <g opacity="0.7" stroke="#fff" strokeWidth="3" strokeLinecap="round">
        {[150, 190, 230].map((y, i) => (
          <line key={y} x1="60" y1={y} x2="110" y2={y}>
            <animate attributeName="x1" values="120;20" dur="0.9s" begin={`${i * 0.25}s`} repeatCount="indefinite" />
            <animate attributeName="x2" values="170;70" dur="0.9s" begin={`${i * 0.25}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;0" dur="0.9s" begin={`${i * 0.25}s`} repeatCount="indefinite" />
          </line>
        ))}
      </g>
      <g>
        <Mover v={[[0, 0], [0, -3], [0, 0]]} dur={0.9} />
        {rueda(190)}
        {rueda(310)}
        {/* pierna y brazo de atrás */}
        <path d={pierna2.ds.split(';')[0]} fill="none" stroke={TEAL_OSC} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="d" values={pierna2.ds} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
        </path>
        {zapatilla(pierna2.ps)}
        <path d={brazoAtras.d} fill="none" stroke={TEAL_OSC} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        <g stroke="#ef4444" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M190 334 L222 334 L206 282 Z" />
          <path d="M206 282 L290 276 L222 334" />
          <path d="M290 276 L310 334" />
          <path d="M290 276 L296 252 L306 250" />
        </g>
        <path d="M188 280 h34" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
        <g transform={`translate(${cadera[0]} ${cadera[1]}) rotate(${lean}) translate(0 -52)`}>
          <Torso />
          <g transform={`rotate(${-lean + 4})`}>
            <Cabeza boca="abierta" quieta />
          </g>
        </g>
        {/* pierna y brazo de adelante */}
        <path d={pierna1.ds.split(';')[0]} fill="none" stroke={TEAL} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="d" values={pierna1.ds} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
        </path>
        {zapatilla(pierna1.ps)}
        <path d={brazoFrente.d} fill="none" stroke={TEAL} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={brazoFrente.m[0]} cy={brazoFrente.m[1]} r="9" fill={TEAL_CLARO} stroke={TEAL_OSC} strokeWidth="2.5" />
      </g>
    </Marco>
  )
}

/** Saltando la soga: la soga pasa por encima y por abajo en cada salto. */
function Soga() {
  const arriba = 'M190 253 Q250 -22 310 253'
  const medio = 'M190 253 Q250 253 310 253'
  const abajo = 'M190 253 Q250 410 310 253'
  return (
    <Marco fondo="#fef3c7">
      <SolDia x={92} y={78} r={26} />
      <Nube x={360} y={84} dur={14} color="#fff" />
      <rect y="318" width="500" height="90" fill="#86efac" />
      <path d="M0 330 Q120 316 250 332 T500 326 V345 H0Z" fill="#4ade80" opacity="0.7" />
      {[60, 440].map((x) => (
        <g key={x}>
          <rect x={x - 6} y="238" width="12" height="82" fill="#78350f" />
          <circle cx={x} cy="228" r="38" fill="#16a34a" />
        </g>
      ))}
      <ellipse cx="250" cy="326" rx="52" ry="8" fill="#0b1224" opacity="0.18">
        <animate attributeName="rx" values="52;36;52;52;52" keyTimes="0;0.25;0.5;0.75;1" dur="1.2s" repeatCount="indefinite" />
      </ellipse>
      <Figura x={250} y={206} bote={{ v: [[0, 0], [0, -8], [0, -40], [0, -8], [0, 0]], dur: 1.2 }}>
        <Pierna x={-12} giro={{ v: [0, 14, 0, 14, 0], dur: 1.2 }} />
        <Pierna x={12} giro={{ v: [0, -14, 0, -14, 0], dur: 1.2 }} />
        <Torso />
        <Brazo lado={-1} angulo={70} />
        <Brazo lado={1} angulo={-70} />
        <Cabeza boca="abierta" />
      </Figura>
      <path d={medio} fill="none" stroke="#ef4444" strokeWidth="5" strokeLinecap="round">
        <animate attributeName="d" values={`${arriba};${medio};${abajo};${medio};${arriba}`} keyTimes="0;0.25;0.5;0.75;1" dur="1.2s" repeatCount="indefinite" calcMode="spline" keySplines={curvas(5)} />
      </path>
    </Marco>
  )
}

/** Tomando mate en la mesa: levanta el mate (siempre derecho), toma con los ojitos cerrados, lo baja y descansa. */
function Mate() {
  const dur = 10
  // descansa → sube → toma → baja → descansa (los instantes no van parejos: la pausa del sorbo es más larga)
  const kt = [0, 0.3, 0.46, 0.7, 0.86, 1]
  const reposo = 38
  const sorbo = 126
  const brazo = [reposo, reposo, sorbo, sorbo, reposo, reposo]
  const contra = brazo.map((a) => -a)
  return (
    <Marco fondo="#fcd9a8">
      <rect x="320" y="46" width="130" height="130" rx="10" fill="#7dd3fc" stroke="#92400e" strokeWidth="8" />
      <rect x="324" y="110" width="122" height="62" fill="#fb923c" />
      <circle cx="388" cy="132" r="24" fill="#fde047" />
      <line x1="385" y1="46" x2="385" y2="176" stroke="#92400e" strokeWidth="6" />
      <line x1="320" y1="110" x2="450" y2="110" stroke="#92400e" strokeWidth="6" />
      <rect y="336" width="500" height="70" fill="#b45309" />
      <Figura x={236} y={196} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 3.4 }}>
        <Torso />
        <Brazo lado={-1} angulo={50} />
        <Cabeza
          boca="sonrisa"
          anima={<Rotar v={[-2, -2, 6, 6, -2, -2]} kt={kt} dur={dur} />}
          extra={
            <g fill={PLACA} opacity="0">
              <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.5;0.54;0.66;0.7;1" dur={`${dur}s`} repeatCount="indefinite" />
              <ellipse cx="-24" cy="-8" rx="15" ry="17" />
              <ellipse cx="24" cy="-8" rx="15" ry="17" />
              <path d="M-36 -8 Q-24 -1 -12 -8 M12 -8 Q24 -1 36 -8" fill="none" stroke="#eef4ff" strokeWidth="4" strokeLinecap="round" />
            </g>
          }
        />
        {/* el brazo del mate va por delante de la cara; el mate se contragira para quedar siempre derecho */}
        <Brazo lado={1} giro={{ v: brazo, dur, kt }}>
          <g transform="translate(0 36)">
            <g>
              <Rotar v={contra} dur={dur} kt={kt} />
              <line x1="3" y1="-4" x2="6" y2="-18" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
              <circle cx="6" cy="-19" r="2.6" fill="#94a3b8" />
              <path d="M-12 -2 Q-12 26 0 26 Q12 26 12 -2 Z" fill="#92400e" stroke="#451a03" strokeWidth="2.5" strokeLinejoin="round" />
              <ellipse cx="0" cy="-2" rx="12" ry="4.5" fill="#4d7c0f" stroke="#451a03" strokeWidth="2" />
              <path d="M-9 12 H9" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
              <circle cx="0" cy="3" r="9" fill={TEAL_CLARO} stroke={TEAL_OSC} strokeWidth="2.5" />
            </g>
          </g>
        </Brazo>
      </Figura>
      <rect x="64" y="294" width="372" height="18" rx="6" fill="#78350f" />
      <rect x="84" y="312" width="14" height="46" fill="#78350f" />
      <rect x="402" y="312" width="14" height="46" fill="#78350f" />
      <rect x="350" y="244" width="40" height="52" rx="10" fill="#94a3b8" stroke="#475569" strokeWidth="3" />
      <rect x="356" y="232" width="28" height="14" rx="4" fill="#475569" />
      <g fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity="0">
        <Parpadear valores={[0, 0.7, 0]} dur={3} />
        <path d="M362 224 q-8 -14 0 -28 q8 -14 0 -28">
          <animateTransform attributeName="transform" type="translate" values="0 8;0 -10" dur="3s" repeatCount="indefinite" />
        </path>
        <path d="M376 224 q-8 -14 0 -28 q8 -14 0 -28">
          <animateTransform attributeName="transform" type="translate" values="0 8;0 -10" dur="3s" begin="1s" repeatCount="indefinite" />
        </path>
      </g>
    </Marco>
  )
}

/** De noche: durmiendo en la cama, con luna, estrellas y zzz. */
function Dormir() {
  const fondo = '#0f172a'
  return (
    <Marco fondo={fondo}>
      <Estrellas cantidad={16} />
      <Luna x={400} y={84} fondo={fondo} />
      <rect x="56" y="214" width="26" height="140" rx="8" fill="#92400e" />
      <rect x="82" y="316" width="372" height="40" rx="6" fill="#e2e8f0" />
      <rect x="454" y="296" width="14" height="60" rx="4" fill="#92400e" />
      <rect x="92" y="278" width="82" height="40" rx="16" fill="#f1f5f9" />
      <g transform="translate(138 266) rotate(-8)">
        <g transform="scale(0.78)">
          <Cabeza dormida boca="o" quieta />
        </g>
      </g>
      <g>
        <animateTransform attributeName="transform" type="scale" values="1 1;1 1.05;1 1" keyTimes="0;0.5;1" dur="3.4s" repeatCount="indefinite" additive="sum" />
        <rect x="150" y="286" width="304" height="56" rx="20" fill="#6366f1" />
        <path d="M150 300 H454" stroke="#818cf8" strokeWidth="6" />
        <path d="M230 286 V342 M310 286 V342 M390 286 V342" stroke="#818cf8" strokeWidth="3" opacity="0.6" />
      </g>
      {[0, 1, 2].map((i) => (
        <text key={i} x={206 + i * 26} y={216 - i * 22} fill="#e2e8f0" fontSize={22 + i * 8} fontWeight="700" opacity="0">
          z
          <animate attributeName="opacity" values="0;0.9;0" dur="3.6s" begin={`${i * 1.1}s`} repeatCount="indefinite" />
          <animateTransform attributeName="transform" type="translate" values="0 12;12 -14" dur="3.6s" begin={`${i * 1.1}s`} repeatCount="indefinite" />
        </text>
      ))}
    </Marco>
  )
}

/**
 * Bailando en la pista (suena música): una coreografía de 16 tiempos (8 s) con cuatro pasos que se repiten:
 * brazos al cielo, el "disco" (un brazo arriba y el otro en la cadera), saltitos con los brazos arriba y el twist.
 */
function Baile() {
  const D = 8
  // un valor por tiempo (17 = 16 tiempos + el cierre, igual al primero)
  const brazoDer = [-150, -45, -150, -45, -160, -160, -35, -35, -170, -135, -170, -135, -95, -60, -95, -60, -150]
  const brazoIzq = [45, 150, 45, 150, 35, 35, 160, 160, 135, 170, 135, 170, 60, 95, 60, 95, 45]
  const piernaDer = [-6, 6, -6, 6, -10, -10, 10, 10, -14, -4, -14, -4, 8, -8, 8, -8, -6]
  const piernaIzq = [6, -6, 6, -6, 10, 10, -10, -10, 14, 4, 14, 4, -8, 8, -8, 8, 6]
  const cuerpo = [-3, 3, -3, 3, -5, -5, 5, 5, 0, 0, 0, 0, -14, 14, -14, 14, -3]
  const cabeza = [-8, 8, -8, 8, 0, -10, 0, 10, 0, 0, 0, 0, 10, -10, 10, -10, -8]
  const bote = [0, -6, 0, -6, 0, -4, 0, -4, 0, -34, 0, -34, 0, -6, 0, -6, 0]
  const baldosas = Array.from({ length: 7 }, (_, i) => i)
  const colores = ['#f472b6', '#38bdf8', '#a78bfa', '#34d399']
  return (
    <Marco fondo="#1e1b4b">
      {/* luces que barren la pista */}
      <g transform="translate(70 0)">
        <g>
          <Rotar v={[-16, 16, -16]} dur={5} />
          <path d="M0 0 L-80 430 L80 430Z" fill="#f472b6" opacity="0.16" />
        </g>
      </g>
      <g transform="translate(430 0)">
        <g>
          <Rotar v={[16, -16, 16]} dur={6} />
          <path d="M0 0 L-80 430 L80 430Z" fill="#38bdf8" opacity="0.16" />
        </g>
      </g>
      {/* la bola de espejos */}
      <line x1="250" y1="0" x2="250" y2="44" stroke="#94a3b8" strokeWidth="3" />
      <circle cx="250" cy="66" r="24" fill="#cbd5e1" />
      <path d="M226 66 H274 M232 54 H268 M232 78 H268 M250 42 V90 M238 44 V88 M262 44 V88" stroke="#94a3b8" strokeWidth="1.6" fill="none" />
      <g fill="#fff">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} cx={[196, 304, 168, 332, 214, 286][i]} cy={[40, 54, 98, 96, 120, 126][i]} r="3">
            <animate attributeName="opacity" values="0;1;0" dur="1.2s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </g>
      {/* la pista */}
      <rect y="324" width="500" height="80" fill="#312e81" />
      {baldosas.map((i) => (
        <rect key={i} x={i * 76 - 20} y="330" width="70" height="56" rx="6" fill={colores[i % 4]} opacity="0.55">
          <animate attributeName="fill" values={`${colores[i % 4]};${colores[(i + 1) % 4]};${colores[(i + 2) % 4]};${colores[(i + 3) % 4]};${colores[i % 4]}`} dur="4s" repeatCount="indefinite" />
        </rect>
      ))}
      <ellipse cx="250" cy="336" rx="46" ry="8" fill="#0b1224" opacity="0.4">
        <animate attributeName="rx" values={bote.map((b) => (46 + b * 0.45).toFixed(1)).join(';')} keyTimes={tiempos(17)} dur={`${D}s`} repeatCount="indefinite" />
      </ellipse>
      {/* notas */}
      {[
        { x: 70, t: '♪', d: 0 },
        { x: 110, t: '♫', d: 1.3 },
        { x: 390, t: '♪', d: 0.7 },
        { x: 430, t: '♫', d: 2 },
      ].map((n, i) => (
        <text key={i} x={n.x} y="290" fill="#f8fafc" fontSize="34" fontWeight="700" opacity="0">
          {n.t}
          <animate attributeName="opacity" values="0;0.9;0" dur="3s" begin={`${n.d}s`} repeatCount="indefinite" />
          <animateTransform attributeName="transform" type="translate" values="0 0;10 -150" dur="3s" begin={`${n.d}s`} repeatCount="indefinite" />
        </text>
      ))}
      <Figura x={250} y={212} k={1.02} bote={{ v: bote.map((y) => [0, y] as [number, number]), dur: D }}>
        <Pierna x={-12} giro={{ v: piernaIzq, dur: D }} />
        <Pierna x={12} giro={{ v: piernaDer, dur: D }} />
        {/* el cuerpo de arriba gira alrededor de la cadera */}
        <g transform="translate(0 52)">
          <g>
            <Rotar v={cuerpo} dur={D} />
            <g transform="translate(0 -52)">
              <Torso />
              <Brazo lado={-1} giro={{ v: brazoIzq, dur: D }} />
              <Brazo lado={1} giro={{ v: brazoDer, dur: D }} />
              <Cabeza boca="abierta" anima={<Rotar v={cabeza} dur={D} />} />
            </g>
          </g>
        </g>
      </Figura>
    </Marco>
  )
}

/** Tarde de hamaca entre dos palmeras: se mece despacito, con las manos detrás de la cabeza y los ojitos cerrados un rato. */
function Hamaca() {
  const palma = (x: number, y: number, demora: number) => (
    <g transform={`translate(${x} ${y})`}>
      <g>
        <Rotar v={[-2, 2, -2]} dur={5} demora={demora} />
        {[-150, -112, -74, -36, 6, 36, 68].map((a) => (
          <ellipse key={a} cx="36" cy="0" rx="40" ry="11" transform={`rotate(${a})`} fill={a % 3 === 0 ? '#15803d' : '#16a34a'} />
        ))}
        <circle cx="0" cy="6" r="6" fill="#92400e" />
        <circle cx="10" cy="10" r="5" fill="#78350f" />
      </g>
    </g>
  )
  const tela = 'M74 164 Q250 336 426 164'
  return (
    <Marco fondo="#fcd9a8">
      <rect width="500" height="190" fill="#fde68a" />
      <circle cx="360" cy="268" r="38" fill="#fb923c" />
      <Nube x={330} y={92} k={0.8} color="#fff7ed" dur={14} />
      <Nube x={150} y={60} k={0.6} color="#fff7ed" dur={11} demora={2} />
      <rect y="284" width="500" height="70" fill="#38bdf8" />
      <path d="M0 300 q30 -8 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0" fill="none" stroke="#fff" strokeWidth="3" opacity="0.5" />
      <rect y="346" width="500" height="60" fill="#fcd34d" />
      <path d="M40 352 Q58 250 70 156" fill="none" stroke="#92400e" strokeWidth="16" strokeLinecap="round" />
      <path d="M460 352 Q442 250 430 156" fill="none" stroke="#92400e" strokeWidth="16" strokeLinecap="round" />
      {/* la hamaca (con Nooby adentro) se mece */}
      <g>
        <Rotar v={[-1.8, 1.8, -1.8]} dur={6} cx={250} cy={160} />
        <path d={tela} fill="none" stroke="#f97316" strokeWidth="24" strokeLinecap="round" />
        <path d={tela} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="10 14" opacity="0.55" />
        <ellipse cx="180" cy="226" rx="36" ry="13" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <g transform="translate(190 218) rotate(-80)">
          <Pierna x={-12} />
          <Pierna x={12} giro={{ v: [-5, 7, -5], dur: 3.2 }} />
          <Torso />
          <Brazo lado={-1} angulo={4} />
          <Brazo lado={1} angulo={150} />
        </g>
        <g transform="translate(190 218)">
          <Cabeza
            boca="sonrisa"
            anima={<Rotar v={[6, 10, 6]} dur={5} />}
            extra={
              <g fill={PLACA} opacity="0">
                <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.3;0.36;0.8;0.86;1" dur="9s" repeatCount="indefinite" />
                <ellipse cx="-24" cy="-8" rx="15" ry="17" />
                <ellipse cx="24" cy="-8" rx="15" ry="17" />
                <path d="M-36 -8 Q-24 -1 -12 -8 M12 -8 Q24 -1 36 -8" fill="none" stroke="#eef4ff" strokeWidth="4" strokeLinecap="round" />
              </g>
            }
          />
        </g>
      </g>
      {palma(70, 152, 0)}
      {palma(430, 152, 1.5)}
    </Marco>
  )
}

/** Leyendo un libro en el sillón, con la lámpara prendida y la luna en la ventana. De vez en cuando da vuelta la página. */
function Leer() {
  return (
    <Marco fondo="#fde7c7">
      <rect y="316" width="500" height="90" fill="#b45309" />
      <ellipse cx="250" cy="356" rx="190" ry="26" fill="#f43f5e" opacity="0.5" />
      {/* ventana de noche */}
      <rect x="268" y="40" width="134" height="112" rx="8" fill="#1e3a8a" stroke="#92400e" strokeWidth="7" />
      <circle cx="350" cy="78" r="16" fill="#f1f5f9" />
      <circle cx="358" cy="72" r="14" fill="#1e3a8a" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={[292, 318, 382, 300][i]} cy={[62, 118, 120, 90][i]} r="2" fill="#f8fafc">
          <Parpadear valores={[0.3, 1, 0.3]} dur={2 + i * 0.5} />
        </circle>
      ))}
      <line x1="335" y1="40" x2="335" y2="152" stroke="#92400e" strokeWidth="5" />
      {/* estante */}
      <rect x="18" y="52" width="92" height="204" rx="6" fill="#92400e" />
      {[0, 1, 2].map((f) => (
        <g key={f}>
          <rect x="24" y={58 + f * 66} width="80" height="58" fill="#78350f" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={28 + i * 15} y={f % 2 === 0 ? 68 + f * 66 - (i % 2) * 4 : 64 + f * 66 + (i % 3) * 3} width="12" height={f % 2 === 0 ? 48 + (i % 2) * 4 : 52 - (i % 3) * 3} rx="2" fill={['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'][(i + f) % 5]} />
          ))}
        </g>
      ))}
      {/* lámpara de pie */}
      <circle cx="446" cy="214" r="60" fill="#fde047" opacity="0.22">
        <animate attributeName="r" values="56;66;56" dur="4s" repeatCount="indefinite" />
      </circle>
      <line x1="446" y1="214" x2="446" y2="336" stroke="#44403c" strokeWidth="6" strokeLinecap="round" />
      <path d="M424 182 H468 L476 218 H416 Z" fill="#fbbf24" stroke="#d97706" strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="446" cy="338" rx="22" ry="6" fill="#44403c" />
      {/* sillón */}
      <rect x="130" y="172" width="240" height="140" rx="34" fill="#6366f1" />
      <rect x="112" y="300" width="276" height="44" rx="16" fill="#4f46e5" />
      <Figura x={250} y={219} bote={{ v: [[0, 0], [0, -1.5], [0, 0]], dur: 3.6 }}>
        <Pierna x={-12} angulo={-80} />
        <Pierna x={12} giro={{ v: [-80, -70, -80], dur: 1.6 }} />
        <Torso />
        <Brazo lado={-1} angulo={-24} />
        <Brazo lado={1} angulo={24} />
        <Cabeza boca="sonrisa" mira={[0, 6]} anima={<Rotar v={[6, 9, 6]} dur={5} />} />
      </Figura>
      <rect x="100" y="270" width="36" height="76" rx="14" fill="#4338ca" />
      <rect x="364" y="270" width="36" height="76" rx="14" fill="#4338ca" />
      {/* el libro */}
      <g transform="translate(250 272) rotate(-6)">
        <rect x="-35" y="-22" width="70" height="46" rx="4" fill="#dc2626" />
        <rect x="-31" y="-19" width="30" height="38" fill="#fff" />
        <rect x="1" y="-19" width="30" height="38" fill="#fff" />
        <g stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round">
          <path d="M-26 -10 H-6 M-26 -3 H-6 M-26 4 H-6 M-26 11 H-10 M6 -10 H26 M6 -3 H26 M6 4 H20" />
        </g>
        <g>
          <animateTransform attributeName="transform" type="scale" values="1 1;1 1;0 1;-1 1;-1 1;1 1" keyTimes="0;0.55;0.6;0.65;0.99;1" dur="7s" repeatCount="indefinite" />
          <rect x="0" y="-19" width="31" height="38" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1.5" />
        </g>
        <circle cx="-32" cy="22" r="8" fill={TEAL_CLARO} stroke={TEAL_OSC} strokeWidth="2.5" />
        <circle cx="32" cy="22" r="8" fill={TEAL_CLARO} stroke={TEAL_OSC} strokeWidth="2.5" />
      </g>
    </Marco>
  )
}

export interface DatosImpresora {
  nombre?: string
  /** 0 a 100; sin dato, la pieza crece en bucle. */
  progreso?: number
  /** "faltan 1 h 35 min" */
  restante?: string
}

/** Mirando la impresora 3D en el taller: la boquilla va y viene y la pieza crece (con el avance real si se conoce). */
function MirarImpresora({ datos }: { datos?: DatosImpresora }) {
  const base = 276
  const alto = 150
  const p = datos?.progreso != null ? Math.max(4, Math.min(100, datos.progreso)) : null
  const hFija = p != null ? (alto * p) / 100 : 0
  const nombre = (datos?.nombre ?? 'Impresora').slice(0, 14)
  return (
    <Marco fondo="#1e293b">
      <rect y="320" width="500" height="90" fill="#334155" />
      <rect x="0" y="40" width="500" height="6" fill="#475569" opacity="0.5" />
      <rect x="0" y="120" width="500" height="3" fill="#475569" opacity="0.35" />
      {/* la impresora */}
      <rect x="262" y="84" width="196" height="214" rx="14" fill="#0f172a" stroke="#94a3b8" strokeWidth="5" />
      <rect x="272" y="94" width="176" height="184" rx="8" fill="#1e293b" />
      <rect x="276" y="276" width="168" height="14" rx="4" fill="#64748b" />
      <rect x="418" y="100" width="22" height="22" rx="4" fill="#22c55e" opacity="0.9">
        <animate attributeName="opacity" values="0.9;0.35;0.9" dur="1.6s" repeatCount="indefinite" />
      </rect>
      {/* la pieza */}
      {p != null ? (
        <>
          <rect x="332" y={base - hFija} width="56" height={hFija} fill="#fb923c" />
          {Array.from({ length: Math.floor(hFija / 8) }, (_, i) => (
            <line key={i} x1="332" y1={base - 8 * (i + 1)} x2="388" y2={base - 8 * (i + 1)} stroke="#ea580c" strokeWidth="1.5" opacity="0.7" />
          ))}
        </>
      ) : (
        <rect x="332" y={base - alto} width="56" height={alto} fill="#fb923c">
          <animate attributeName="y" values={`${base - 12};${base - alto}`} dur="14s" repeatCount="indefinite" />
          <animate attributeName="height" values={`12;${alto}`} dur="14s" repeatCount="indefinite" />
        </rect>
      )}
      {/* el cabezal: barra y boquilla que van y vienen sobre la pieza */}
      <g transform={`translate(0 ${p != null ? base - hFija - 18 : 0})`}>
        {p == null && <animateTransform attributeName="transform" type="translate" values={`0 ${base - 30};0 ${base - alto - 18}`} dur="14s" repeatCount="indefinite" />}
        <rect x="278" y="-6" width="164" height="8" rx="3" fill="#94a3b8" />
        <g>
          <Mover v={[[-26, 0], [26, 0], [-26, 0]]} dur={2.2} />
          <rect x="344" y="-12" width="28" height="18" rx="4" fill="#38bdf8" />
          <path d="M353 6 H363 L358 16 Z" fill="#e2e8f0" />
        </g>
      </g>
      {/* avance */}
      <text x="360" y="318" textAnchor="middle" fill="#e2e8f0" fontSize="20" fontWeight="700">
        {nombre}
      </text>
      <rect x="262" y="330" width="196" height="16" rx="8" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
      {p != null ? (
        <rect x="264" y="332" width={Math.max(10, (192 * p) / 100)} height="12" rx="6" fill="#22c55e" />
      ) : (
        <rect x="264" y="332" width="40" height="12" rx="6" fill="#22c55e">
          <animate attributeName="x" values="264;416;264" dur="3s" repeatCount="indefinite" />
        </rect>
      )}
      <text x="360" y="376" textAnchor="middle" fill="#94a3b8" fontSize="18" fontWeight="600">
        {p != null ? `${Math.round(p)} %${datos?.restante ? ' · ' + datos.restante : ''}` : 'imprimiendo…'}
      </text>
      {/* Nooby mirando con la mano en el mentón */}
      <ellipse cx="140" cy="326" rx="44" ry="8" fill="#0b1224" opacity="0.3" />
      <Figura x={140} y={196} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 3.4 }}>
        <Pierna x={-12} />
        <Pierna x={12} />
        <Torso />
        <Brazo lado={-1} angulo={8} />
        <Cabeza boca="sonrisa" mira={[7, 0]} anima={<Rotar v={[4, 8, 4]} dur={4.4} />} />
        <Brazo lado={1} angulo={146} />
      </Figura>
    </Marco>
  )
}

/** La escena elegida, en el mismo cuadro que la cara. `dia` cambia el cielo (de noche, estrellas y luna). */
export function EscenaNooby({ escena, dia = true, datos }: { escena: EscenaNooby; dia?: boolean; datos?: DatosImpresora }) {
  return (
    <div className="escena-nooby" data-escena={escena} role="img" aria-label={`Nooby: ${escena}`}>
      {escena === 'playa' ? <Playa dia={dia} /> : null}
      {escena === 'paseo' ? <Paseo dia={dia} /> : null}
      {escena === 'paraguas' ? <Paseo dia={dia} paraguas /> : null}
      {escena === 'pescar' ? <Pescar /> : null}
      {escena === 'bici' ? <Bici /> : null}
      {escena === 'soga' ? <Soga /> : null}
      {escena === 'mate' ? <Mate /> : null}
      {escena === 'dormir' ? <Dormir /> : null}
      {escena === 'baile' ? <Baile /> : null}
      {escena === 'hamaca' ? <Hamaca /> : null}
      {escena === 'leer' ? <Leer /> : null}
      {escena === 'impresora' ? <MirarImpresora datos={datos} /> : null}
    </div>
  )
}
