// Frases guardadas: lo que Nooby dice en cada aviso, con huecos como {impresora} o {minutos}, y cómo se pronuncian las palabras raras
// ("H2C" → "hache dos ce"). Puro (sin DOM ni red) para poder probarlo. Las frases propias se editan en el panel y se guardan en la PC;
// lo que no se cambió usa las de fábrica de acá.

export type EventoFrase =
  | 'sentado'
  | 'agua'
  | 'bateria_baja'
  | 'temporizador'
  | 'temporizador_etiqueta'
  | 'recordatorio'
  | 'recordatorio_vacio'
  | 'tarea'
  | 'impresora_terminada'
  | 'impresora_error'
  | 'impresora_pausa'
  | 'impresora_imprimiendo'

export interface DefinicionFrase {
  titulo: string
  /** Cuándo se dice. */
  cuando: string
  /** Los huecos que se pueden usar en las frases de este aviso. */
  variables: string[]
  /** Valores de ejemplo para probar la frase desde el panel. */
  ejemplo: Record<string, string>
  /** Frases de fábrica. Si hay varias se alternan, para que no suene siempre igual. */
  frases: string[]
}

export const EVENTOS: Record<EventoFrase, DefinicionFrase> = {
  impresora_terminada: {
    titulo: 'Una impresión terminó',
    cuando: 'Cuando el agente avisa que una impresora terminó.',
    variables: ['impresora', 'texto'],
    ejemplo: { impresora: 'H2C', texto: 'La impresión terminó' },
    frases: ['La {impresora} terminó la impresión.', 'Che, la {impresora} ya terminó. Podés ir a buscar la pieza.'],
  },
  impresora_error: {
    titulo: 'Una impresora tiene un error',
    cuando: 'Cuando el agente avisa de un error.',
    variables: ['impresora', 'texto'],
    ejemplo: { impresora: 'A1', texto: 'Error de filamento' },
    frases: ['Ojo, la {impresora} tiene un error. Mirala cuando puedas.', 'Atención: problema en la {impresora}.'],
  },
  impresora_pausa: {
    titulo: 'Una impresora quedó en pausa',
    cuando: 'Cuando el agente avisa que una impresión se pausó.',
    variables: ['impresora', 'texto'],
    ejemplo: { impresora: 'Neptune 4', texto: 'Pausa' },
    frases: ['La {impresora} quedó en pausa.'],
  },
  impresora_imprimiendo: {
    titulo: 'Una impresión empezó',
    cuando: 'Cuando el agente avisa que una impresora empezó a imprimir.',
    variables: ['impresora', 'texto'],
    ejemplo: { impresora: 'H2C', texto: 'Empezó la impresión' },
    frases: ['La {impresora} empezó a imprimir.'],
  },
  temporizador: {
    titulo: 'Terminó un temporizador (sin nombre)',
    cuando: 'Cuando vence un temporizador de los botones (5 min, Pomodoro…).',
    variables: ['duracion'],
    ejemplo: { duracion: '25 minutos' },
    frases: ['Terminó el temporizador de {duracion}.'],
  },
  temporizador_etiqueta: {
    titulo: 'Terminó un temporizador (con nombre)',
    cuando: 'Cuando vence un temporizador que tiene un nombre.',
    variables: ['etiqueta', 'duracion'],
    ejemplo: { etiqueta: 'los huevos', duracion: '10 minutos' },
    frases: ['Terminó el temporizador de {etiqueta}.'],
  },
  recordatorio: {
    titulo: 'Un recordatorio',
    cuando: 'Cuando llega la hora de un recordatorio.',
    variables: ['texto'],
    ejemplo: { texto: 'llamar al contador' },
    frases: ['Recordatorio: {texto}.'],
  },
  recordatorio_vacio: {
    titulo: 'Un recordatorio sin texto',
    cuando: 'Cuando un aviso de hora no trae mensaje.',
    variables: [],
    ejemplo: {},
    frases: ['Te aviso: ya es la hora.'],
  },
  tarea: {
    titulo: 'Una tarea programada',
    cuando: 'Cuando llega la hora de una tarea (sección Tareas del panel).',
    variables: ['texto'],
    ejemplo: { texto: 'pedir filamento' },
    frases: ['Es hora de: {texto}.'],
  },
  sentado: {
    titulo: 'Llevás mucho tiempo sentado',
    cuando: 'Cuando pasás el tiempo seguido sentado que elegiste en Ajustes.',
    variables: ['minutos', 'nombre'],
    ejemplo: { minutos: '60', nombre: 'Ger' },
    frases: ['Llevás {minutos} minutos sentado. Levantate un ratito.', '{nombre}, ya van {minutos} minutos sentado. Estirá un poco las piernas.'],
  },
  bateria_baja: {
    titulo: 'Al celu le queda poca batería',
    cuando: 'Cuando la batería baja del 15 % y no está enchufado.',
    variables: ['nivel'],
    ejemplo: { nivel: '14' },
    frases: ['Me queda poca batería, un {nivel} por ciento. Enchufame, por favor.'],
  },
  agua: {
    titulo: 'Tomá agua',
    cuando: 'Cada tanto, según lo que elegiste en Ajustes.',
    variables: ['nombre'],
    ejemplo: { nombre: 'Ger' },
    frases: ['Che, tomá un poco de agua.', '{nombre}, un vasito de agua te va a hacer bien.'],
  },
}

export const EVENTOS_ORDEN: EventoFrase[] = [
  'impresora_terminada',
  'impresora_error',
  'impresora_pausa',
  'impresora_imprimiendo',
  'temporizador',
  'temporizador_etiqueta',
  'recordatorio',
  'recordatorio_vacio',
  'tarea',
  'sentado',
  'agua',
  'bateria_baja',
]

/** Lo que guarda la PC: solo lo que cambiaste (las frases que no tocaste siguen siendo las de fábrica). */
export interface FrasesGuardadas {
  eventos: Partial<Record<string, string[]>>
  pronunciacion: Pronunciacion[]
}

export interface Pronunciacion {
  /** Cómo está escrito ("H2C"). */
  de: string
  /** Cómo se dice ("hache dos ce"). */
  a: string
}

/** Cómo se pronuncian las palabras que el motor de voz suele leer mal. Se pueden sacar o cambiar en el panel. */
export const PRONUNCIACION_POR_DEFECTO: Pronunciacion[] = [
  { de: 'H2C', a: 'hache dos ce' },
  { de: 'H2D', a: 'hache dos de' },
  { de: 'A1 mini', a: 'a uno mini' },
  { de: 'A1', a: 'a uno' },
  { de: 'P1S', a: 'pe uno ese' },
  { de: 'P1P', a: 'pe uno pe' },
  { de: 'X1C', a: 'equis uno ce' },
  { de: 'Neptune 4', a: 'neptuno cuatro' },
  { de: 'Bambu', a: 'bambú' },
  { de: 'PETG', a: 'pe e te ge' },
  { de: 'PLA', a: 'pe ele a' },
  { de: 'ABS', a: 'a be ese' },
  { de: 'TPU', a: 'te pe u' },
  { de: 'STL', a: 'ese te ele' },
  { de: 'USB', a: 'u ese be' },
  { de: 'PC', a: 'pe ce' },
  { de: 'WiFi', a: 'guaifai' },
]

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Rellena los huecos {nombre} con los valores. Un hueco sin valor desaparece. */
export function rellenar(plantilla: string, vars: Record<string, string | number | undefined>): string {
  return plantilla
    .replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Las frases de un aviso: las tuyas si las cambiaste (y no están vacías), si no las de fábrica. */
export function frasesDe(evento: EventoFrase, guardadas?: FrasesGuardadas | null): string[] {
  const propias = (guardadas?.eventos?.[evento] ?? []).map((f) => f.trim()).filter(Boolean)
  return propias.length > 0 ? propias : EVENTOS[evento].frases
}

/** Elige una frase sin repetir la última que se dijo (si hay más de una). Devuelve el texto y su lugar en la lista. */
export function elegirFrase(lista: string[], ultimo = -1, azar: () => number = Math.random): { texto: string; indice: number } {
  if (lista.length === 0) return { texto: '', indice: -1 }
  if (lista.length === 1) return { texto: lista[0], indice: 0 }
  let i = Math.floor(azar() * lista.length)
  if (i >= lista.length) i = lista.length - 1
  if (i === ultimo) i = (i + 1) % lista.length
  return { texto: lista[i], indice: i }
}

/** La pronunciación que vale: la de fábrica con lo tuyo encima (si repetís una palabra, gana la tuya; una con "se dice como" vacío la anula). */
export function pronunciacionEfectiva(guardadas?: FrasesGuardadas | null): Pronunciacion[] {
  const propias = (guardadas?.pronunciacion ?? []).filter((p) => p.de.trim())
  const propiasDe = new Set(propias.map((p) => p.de.trim().toLowerCase()))
  return [...PRONUNCIACION_POR_DEFECTO.filter((p) => !propiasDe.has(p.de.toLowerCase())), ...propias].filter((p) => p.a.trim())
}

/**
 * Prepara un texto para decirlo en voz alta: cambia las palabras del diccionario (sin importar mayúsculas, y solo palabras enteras) y
 * arregla lo que el motor lee mal (horas "18:42", porcentajes, grados). El texto que se muestra en pantalla no cambia.
 */
export function pronunciar(texto: string, diccionario: Pronunciacion[] = PRONUNCIACION_POR_DEFECTO): string {
  let t = texto
  // Primero las entradas más largas ("A1 mini" antes que "A1").
  for (const { de, a } of [...diccionario].sort((x, y) => y.de.length - x.de.length)) {
    const d = de.trim()
    if (!d) continue
    t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapar(d)}(?![\\p{L}\\p{N}])`, 'giu'), a)
  }
  return t
    .replace(/\b(\d{1,2}):00\b/g, '$1 en punto')
    .replace(/\b(\d{1,2}):(\d{2})\b/g, '$1 y $2')
    .replace(/(\d)\s*%/g, '$1 por ciento')
    .replace(/(\d)\s*°\s*C\b/g, '$1 grados')
    .replace(/°/g, ' grados')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Valida lo que viene de afuera (la PC): solo textos cortos y cantidades razonables. */
export function limpiarGuardadas(crudo: unknown): FrasesGuardadas {
  const vacio: FrasesGuardadas = { eventos: {}, pronunciacion: [] }
  if (typeof crudo !== 'object' || crudo === null) return vacio
  const c = crudo as Record<string, unknown>
  const eventos: Record<string, string[]> = {}
  if (typeof c.eventos === 'object' && c.eventos !== null) {
    for (const [k, v] of Object.entries(c.eventos as Record<string, unknown>)) {
      if (!/^[a-z_]{1,30}$/.test(k) || !Array.isArray(v)) continue
      const lista = v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 10)
      if (lista.length > 0) eventos[k] = lista
    }
  }
  const pronunciacion: Pronunciacion[] = []
  if (Array.isArray(c.pronunciacion)) {
    for (const p of c.pronunciacion.slice(0, 100)) {
      if (typeof p !== 'object' || p === null) continue
      const de = typeof (p as Pronunciacion).de === 'string' ? (p as Pronunciacion).de.trim().slice(0, 60) : ''
      const a = typeof (p as Pronunciacion).a === 'string' ? (p as Pronunciacion).a.trim().slice(0, 60) : ''
      if (de) pronunciacion.push({ de, a })
    }
  }
  return { eventos, pronunciacion }
}
