import { useId, type ReactNode } from 'react'
import type { EscenaNooby } from './lib/escenasNooby'

// Nooby con cuerpo, en escenas animadas (SVG con animaciones SMIL, lentas y suaves). Cada escena ocupa el mismo cuadro que la cara
// (500 × 400), así nada se corre. Hay dos usos: el clima (playa, paseo, paraguas) y el descanso (pescar, bici, soga, mate, dormir).

const TEAL = '#2dd4bf'
const TEAL_OSC = '#0f766e'
const PLACA = '#16243f'
const RIM = '#5eead4'
const CEJA = '#9af0e3'
const SPLINE = '0.45 0 0.55 1'

// ---------- animaciones ----------
const tiempos = (n: number) => Array.from({ length: n }, (_, i) => (i / (n - 1)).toFixed(3)).join(';')
const curvas = (n: number) => Array.from({ length: n - 1 }, () => SPLINE).join(';')

/** Gira un grupo entre ángulos (en grados) alrededor de (cx, cy). */
function Rotar({ v, dur, demora = 0, cx = 0, cy = 0, lineal = false }: { v: number[]; dur: number; demora?: number; cx?: number; cy?: number; lineal?: boolean }) {
  return (
    <animateTransform
      attributeName="transform"
      type="rotate"
      values={v.map((a) => `${a} ${cx} ${cy}`).join(';')}
      keyTimes={tiempos(v.length)}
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

// ---------- el cuerpo de Nooby (origen: la base del cuello; la cabeza queda arriba, el torso abajo) ----------
type Boca = 'sonrisa' | 'abierta' | 'o'

function Cabeza({ gafas = false, boca = 'sonrisa', dormida = false, extra }: { gafas?: boolean; boca?: Boca; dormida?: boolean; extra?: ReactNode }) {
  return (
    <g transform="translate(0 -50)">
      <rect x="-60" y="-48" width="120" height="96" rx="34" fill={PLACA} stroke={RIM} strokeWidth="4" />
      <ellipse cx="-38" cy="14" rx="11" ry="7" fill="#ff8fab" opacity="0.35" />
      <ellipse cx="38" cy="14" rx="11" ry="7" fill="#ff8fab" opacity="0.35" />
      {dormida ? (
        <g fill="none" stroke="#eef4ff" strokeWidth="4" strokeLinecap="round">
          <path d="M-38 -6 Q-24 4 -10 -6" />
          <path d="M10 -6 Q24 4 38 -6" />
        </g>
      ) : (
        <>
          <ellipse cx="-24" cy="-8" rx="13" ry="15" fill="#eef4ff" />
          <ellipse cx="24" cy="-8" rx="13" ry="15" fill="#eef4ff" />
          <circle cx="-22" cy="-6" r="8" fill={TEAL} />
          <circle cx="26" cy="-6" r="8" fill={TEAL} />
          <circle cx="-22" cy="-6" r="4" fill="#0b1224" />
          <circle cx="26" cy="-6" r="4" fill="#0b1224" />
          <circle cx="-25" cy="-9" r="2.2" fill="#fff" />
          <circle cx="23" cy="-9" r="2.2" fill="#fff" />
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
      {boca === 'sonrisa' && <path d="M-16 24 Q0 38 16 24" fill="none" stroke={RIM} strokeWidth="5" strokeLinecap="round" />}
      {boca === 'abierta' && (
        <>
          <path d="M-18 24 Q0 50 18 24 Z" fill="#3b1624" stroke={RIM} strokeWidth="4" strokeLinejoin="round" />
          <path d="M-9 27 Q0 33 9 27 Z" fill="#f6f8ff" />
        </>
      )}
      {boca === 'o' && <ellipse cx="0" cy="30" rx="6" ry="7" fill="#3b1624" stroke={RIM} strokeWidth="3.5" />}
    </g>
  )
}

function Torso() {
  return (
    <g>
      <rect x="-30" y="-4" width="60" height="74" rx="18" fill={TEAL} stroke={TEAL_OSC} strokeWidth="3" />
      <circle cx="0" cy="30" r="9" fill="#0b1224" opacity="0.28" />
      <circle cx="0" cy="30" r="4" fill="#eef4ff" opacity="0.8" />
    </g>
  )
}

/** Un brazo o una pierna: un palito grueso con la punta redonda. Sale de (x, y) y apunta hacia abajo; `angulo` lo gira (o `giro` lo balancea). */
function Miembro({ x, y, largo, angulo = 0, giro, ancho = 13, mano = true, children }: { x: number; y: number; largo: number; angulo?: number; giro?: { v: number[]; dur: number; demora?: number; lineal?: boolean }; ancho?: number; mano?: boolean; children?: ReactNode }) {
  const cuerpo = (
    <>
      <line x1="0" y1="0" x2="0" y2={largo} stroke={TEAL} strokeWidth={ancho} strokeLinecap="round" />
      {mano && <circle cx="0" cy={largo} r={ancho / 2 + 2} fill="#99f6e4" stroke={TEAL_OSC} strokeWidth="2" />}
      {children}
    </>
  )
  return giro ? (
    <g transform={`translate(${x} ${y})`}>
      <g>
        <Rotar v={giro.v} dur={giro.dur} demora={giro.demora} lineal={giro.lineal} />
        {cuerpo}
      </g>
    </g>
  ) : (
    <g transform={`translate(${x} ${y}) rotate(${angulo})`}>{cuerpo}</g>
  )
}

/** La figura entera ubicada en la escena. `bote` hace que suba y baje (caminar, saltar). */
function Figura({ x, y, k = 0.9, bote, children }: { x: number; y: number; k?: number; bote?: { v: [number, number][]; dur: number; demora?: number; tiempos?: number[]; lineal?: boolean }; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g>
        {bote && <Mover v={bote.v} dur={bote.dur} demora={bote.demora} tiemposPropios={bote.tiempos} lineal={bote.lineal} />}
        {children}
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
      <Figura x={300} y={196} k={0.92} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 2.4 }}>
        <Miembro x={-14} y={66} largo={56} angulo={4} />
        <Miembro x={14} y={66} largo={56} angulo={-4} />
        <Torso />
        <Miembro x={-30} y={14} largo={44} angulo={24}>
          <rect x="-8" y="40" width="16" height="22" rx="3" fill="#fb923c" stroke="#fff" strokeWidth="2" />
          <line x1="3" y1="40" x2="9" y2="22" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </Miembro>
        <Miembro x={30} y={14} largo={46} giro={{ v: [-150, -178, -150], dur: 0.9 }} />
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
      <Figura x={250} y={206} k={0.92} bote={{ v: [[0, 0], [0, -4], [0, 0]], dur: 0.9 }}>
        <Miembro x={-14} y={66} largo={58} giro={{ v: [-26, 26, -26], dur: 1.8 }} />
        <Miembro x={14} y={66} largo={58} giro={{ v: [26, -26, 26], dur: 1.8 }} />
        <Torso />
        <Miembro x={-30} y={14} largo={46} giro={{ v: [24, -24, 24], dur: 1.8 }} />
        {paraguas ? (
          <>
            <Miembro x={30} y={14} largo={46} angulo={-100} />
            <line x1="75" y1="-108" x2="75" y2="22" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
            <path d="M-62 -108 A92 62 0 0 1 122 -108 Z" fill="#f43f5e" />
            <path d="M-62 -108 q23 14 46 0 q23 14 46 0 q23 14 46 0 q23 14 46 0" fill="#f43f5e" stroke="#f43f5e" strokeWidth="2" />
            <path d="M30 -170 L30 -108" stroke="#fff" strokeWidth="3" opacity="0.5" />
          </>
        ) : (
          <Miembro x={30} y={14} largo={46} giro={{ v: [-24, 24, -24], dur: 1.8 }} />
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

/** Pescando en el muelle al atardecer: el flotador sube y baja y de vez en cuando salta un pez. */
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
      <Figura x={228} y={200} k={0.88} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 3 }}>
        <Miembro x={-14} y={64} largo={50} giro={{ v: [10, 22, 10], dur: 2.6 }} />
        <Miembro x={14} y={64} largo={50} giro={{ v: [16, 4, 16], dur: 2.6 }} />
        <Torso />
        <Miembro x={-30} y={14} largo={40} angulo={30} />
        <Miembro x={30} y={14} largo={44} angulo={-72} />
        <Cabeza boca="sonrisa" />
      </Figura>
      <line x1="288" y1="204" x2="420" y2="116" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
      <line x1="420" y1="116" x2="420" y2="292" stroke="#f8fafc" strokeWidth="1.6" opacity="0.9" />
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

/** Dónde queda la rodilla de una pierna de dos tramos (cadera → rodilla → pie), con la rodilla hacia adelante. */
function rodilla(cx: number, cy: number, px: number, py: number, l1: number, l2: number): [number, number] {
  const dx = px - cx
  const dy = py - cy
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const ux = dx / Math.hypot(dx, dy)
  const uy = dy / Math.hypot(dx, dy)
  return [cx + a * ux + h * uy, cy + a * uy - h * ux]
}

/** En bicicleta: las ruedas giran, las piernas pedalean y el paisaje pasa. */
function Bici() {
  const cadera: [number, number] = [226, 252]
  const pedal: [number, number] = [248, 326]
  const R = 17
  const pasos = 12
  // Las piernas siguen los pedales (con un solo ciclo de 12 posiciones; la otra pierna va a medio ciclo de distancia).
  const trazo = (fase: number) => {
    const ds: string[] = []
    const ps: [number, number][] = []
    for (let i = 0; i <= pasos; i++) {
      const ang = ((i / pasos) * 360 + fase) * (Math.PI / 180)
      const p: [number, number] = [pedal[0] + R * Math.cos(ang), pedal[1] + R * Math.sin(ang)]
      const k = rodilla(cadera[0], cadera[1], p[0], p[1], 48, 48)
      ds.push(`M${cadera[0]} ${cadera[1]} L${k[0].toFixed(1)} ${k[1].toFixed(1)} L${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
      ps.push(p)
    }
    return { ds: ds.join(';'), ps }
  }
  const pierna1 = trazo(0)
  const pierna2 = trazo(180)
  const rueda = (cx: number) => (
    <g transform={`translate(${cx} 326)`}>
      <circle r="52" fill="none" stroke="#1e293b" strokeWidth="7" />
      <g>
        <Rotar v={[0, 360]} dur={0.9} lineal />
        {[0, 45, 90, 135].map((a) => (
          <line key={a} x1="0" y1="-50" x2="0" y2="50" stroke="#94a3b8" strokeWidth="2" transform={`rotate(${a})`} />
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
      <rect y="352" width="500" height="50" fill="#94a3b8" />
      <g>
        <Mover v={[[0, 0], [-100, 0]]} dur={0.6} lineal />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={i * 100 + 10} y="374" width="52" height="6" rx="3" fill="#f8fafc" />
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
        {rueda(172)}
        {rueda(342)}
        <g stroke="#ef4444" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M172 326 L248 326 L228 254 Z" />
          <path d="M248 326 L320 254 L228 254" />
          <path d="M320 254 L342 326" />
          <path d="M320 254 L336 236" />
        </g>
        <path d="M214 248 h30" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
        {/* piernas que siguen los pedales */}
        <path d={pierna2.ds.split(';')[0]} fill="none" stroke={TEAL_OSC} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="d" values={pierna2.ds} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
        </path>
        <Figura x={226} y={252 - 58 * 0.88} k={0.88}>
          <Torso />
          <Miembro x={-30} y={14} largo={104} angulo={-72} />
          <Miembro x={30} y={14} largo={104} angulo={-72} />
          <Cabeza boca="abierta" />
        </Figura>
        <path d={pierna1.ds.split(';')[0]} fill="none" stroke={TEAL} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
          <animate attributeName="d" values={pierna1.ds} dur="1.1s" repeatCount="indefinite" calcMode="linear" />
        </path>
      </g>
    </Marco>
  )
}

/** Saltando la soga: la soga pasa por encima y por abajo en cada salto. */
function Soga() {
  const arriba = 'M184 232 Q250 -90 316 232'
  const medio = 'M184 232 Q250 232 316 232'
  const abajo = 'M184 232 Q250 460 316 232'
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
      <ellipse cx="250" cy="322" rx="52" ry="8" fill="#0b1224" opacity="0.18">
        <animate attributeName="rx" values="52;38;52;52;52" keyTimes="0;0.25;0.5;0.75;1" dur="1.2s" repeatCount="indefinite" />
      </ellipse>
      <Figura x={250} y={206} k={0.9} bote={{ v: [[0, 0], [0, -8], [0, -50], [0, -8], [0, 0]], dur: 1.2 }}>
        <Miembro x={-14} y={66} largo={56} giro={{ v: [0, 12, 0, 12, 0], dur: 1.2 }} />
        <Miembro x={14} y={66} largo={56} giro={{ v: [0, -12, 0, -12, 0], dur: 1.2 }} />
        <Torso />
        <Miembro x={-30} y={14} largo={48} angulo={70} />
        <Miembro x={30} y={14} largo={48} angulo={-70} />
        <Cabeza boca="abierta" />
      </Figura>
      <path d={medio} fill="none" stroke="#ef4444" strokeWidth="5" strokeLinecap="round">
        <animate attributeName="d" values={`${arriba};${medio};${abajo};${medio};${arriba}`} keyTimes="0;0.25;0.5;0.75;1" dur="1.2s" repeatCount="indefinite" calcMode="spline" keySplines={curvas(5)} />
      </path>
    </Marco>
  )
}

/** Tomando mate en la mesa, con el termo y la ventana al atardecer. */
function Mate() {
  return (
    <Marco fondo="#fcd9a8">
      <rect x="320" y="46" width="130" height="130" rx="10" fill="#7dd3fc" stroke="#92400e" strokeWidth="8" />
      <rect x="324" y="110" width="122" height="62" fill="#fb923c" />
      <circle cx="388" cy="132" r="24" fill="#fde047" />
      <line x1="385" y1="46" x2="385" y2="176" stroke="#92400e" strokeWidth="6" />
      <line x1="320" y1="110" x2="450" y2="110" stroke="#92400e" strokeWidth="6" />
      <rect y="336" width="500" height="70" fill="#b45309" />
      <Figura x={236} y={208} k={0.92} bote={{ v: [[0, 0], [0, -2], [0, 0]], dur: 3.4 }}>
        <Torso />
        <Miembro x={-30} y={14} largo={50} angulo={52} />
        <Miembro x={30} y={14} giro={{ v: [-66, -66, -158, -158, -66], dur: 5 }} largo={48}>
          <rect x="-11" y="40" width="22" height="26" rx="6" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <rect x="-8" y="36" width="16" height="6" rx="2" fill="#16a34a" />
          <line x1="4" y1="38" x2="14" y2="12" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
        </Miembro>
        <Cabeza
          boca="sonrisa"
          extra={
            <g fill={PLACA} opacity="0">
              <Parpadear valores={[0, 0, 0, 1, 1, 0, 0]} dur={5} />
              <ellipse cx="-24" cy="-8" rx="15" ry="17" />
              <ellipse cx="24" cy="-8" rx="15" ry="17" />
              <path d="M-36 -8 Q-24 -1 -12 -8 M12 -8 Q24 -1 36 -8" fill="none" stroke="#eef4ff" strokeWidth="4" strokeLinecap="round" />
            </g>
          }
        />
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
          <Cabeza dormida boca="o" />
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

/** La escena elegida, en el mismo cuadro que la cara. `dia` cambia el cielo (de noche, estrellas y luna). */
export function EscenaNooby({ escena, dia = true }: { escena: EscenaNooby; dia?: boolean }) {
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
    </div>
  )
}
