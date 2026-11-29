import { limpiarGuardadas } from './frases'
// Canal con el servidor de la PC (por USB: adb reverse). Si la web la sirve ese servidor, se usa esto;
// si no (ej. la versión de Vercel), se usa ntfy.

export interface EstadoServidor {
  nooby: true
  version: string
  puerto: number
  celus: string[]
  pantallas: number
}

/** ¿Esta página la está sirviendo el servidor local de Nooby? */
export async function estadoLocal(): Promise<EstadoServidor | null> {
  try {
    const r = await fetch('/api/estado', { cache: 'no-store' })
    if (!r.ok) return null
    const j = await r.json()
    return j?.nooby === true ? (j as EstadoServidor) : null
  } catch {
    return null
  }
}

export interface AvisoExterno {
  texto: string
  /** Si el agente lo informa: qué dibujo mostrar (terminada, error…). */
  estado?: import('./impresoras').EstadoImpresora
  impresora?: string
}

export interface AgendaItem {
  id: string
  tipo: 'temporizador' | 'recordatorio'
  texto: string
  /** Cuándo vence (hora de la PC, ms). */
  cuando: number
  duracionMs?: number
  /** 'tarea' si salió de una tarea programada del panel. */
  origen?: string
}

export interface Escuchas {
  /** Llegó un aviso de afuera (la impresora, un script…). */
  alAviso: (aviso: AvisoExterno) => void
  alConfig: (config: unknown) => void
  alEstado: (conectado: boolean) => void
  /** El panel de la PC pidió entrenar la frase de despertar. */
  alEntrenar?: (frase: string) => void
  /** La PC informa hace cuánto fue la última tecla o movimiento del mouse (ms). */
  alActividad?: (idleMs: number) => void
  /** El agente de las impresoras mandó un informe nuevo. */
  alImpresoras?: (informe: import('./impresoras').InformeImpresoras) => void
  /** Venció un temporizador o recordatorio de la agenda (el servidor de la PC lo dispara). */
  alAgenda?: (item: AgendaItem) => void
  /** Se cambió el tablero de botones en el panel: hay que volver a pedirlo. */
  alTablero?: () => void
  /** Se cambiaron las frases o la pronunciación en el panel. */
  alFrases?: (frases: import('./frases').FrasesGuardadas) => void
  /** El panel pide que el celu diga una frase (para probar cómo suena). */
  alDecir?: (texto: string) => void
  /** El agente mandó una foto de una impresora (el celu la pide aparte con urlFoto). */
  alFoto?: (foto: { impresora: string; nombre: string; ts: number }) => void
}

/** Dirección de la foto de una impresora; el `ts` evita que el navegador muestre una vieja guardada. */
export const urlFoto = (clave: string, ts: number) => `/api/foto?impresora=${encodeURIComponent(clave)}&t=${ts}`

/** Escucha avisos y cambios del servidor. EventSource reconecta solo. */
export function conectarLocal(e: Escuchas): () => void {
  const es = new EventSource('/api/eventos')
  es.onopen = () => e.alEstado(true)
  es.onerror = () => e.alEstado(false)
  const al = (nombre: string, fn: (datos: Record<string, unknown>) => void) =>
    es.addEventListener(nombre, (ev) => {
      try {
        fn(JSON.parse((ev as MessageEvent).data))
      } catch {
        /* mensaje que no se entiende: se ignora */
      }
    })
  al('aviso', (d) => {
    if (typeof d.texto !== 'string') return
    e.alAviso({
      texto: d.texto,
      estado: typeof d.estado === 'string' ? (d.estado as AvisoExterno['estado']) : undefined,
      impresora: typeof d.impresora === 'string' ? d.impresora : undefined,
    })
  })
  al('actividad', (d) => {
    if (typeof d.idleMs === 'number') e.alActividad?.(d.idleMs)
  })
  al('entrenar', (d) => e.alEntrenar?.(typeof d.frase === 'string' && d.frase ? d.frase : 'che nooby'))
  al('config', (d) => e.alConfig(d))
  al('foto', (d) => {
    if (typeof d.impresora === 'string' && typeof d.ts === 'number') {
      e.alFoto?.({ impresora: d.impresora, nombre: typeof d.nombre === 'string' ? d.nombre : '', ts: d.ts })
    }
  })
  al('agenda', (d) => {
    if ((d.tipo === 'temporizador' || d.tipo === 'recordatorio') && typeof d.cuando === 'number') {
      e.alAgenda?.({
        id: String(d.id ?? ''),
        tipo: d.tipo,
        texto: typeof d.texto === 'string' ? d.texto : '',
        cuando: d.cuando,
        duracionMs: typeof d.duracionMs === 'number' ? d.duracionMs : undefined,
        origen: typeof d.origen === 'string' ? d.origen : undefined,
      })
    }
  })
  al('tablero', () => e.alTablero?.())
  al('frases', (d) => e.alFrases?.(limpiarGuardadas(d)))
  al('decir', (d) => {
    if (typeof d.texto === 'string' && d.texto) e.alDecir?.(d.texto)
  })
  al('impresoras', (d) => {
    if (Array.isArray(d.impresoras)) e.alImpresoras?.(d as unknown as import('./impresoras').InformeImpresoras)
  })
  return () => es.close()
}

export async function leerConfigLocal(): Promise<unknown> {
  const r = await fetch('/api/config', { cache: 'no-store' })
  if (!r.ok) throw new Error(`config ${r.status}`)
  return r.json()
}

export async function guardarConfigLocal(config: unknown) {
  const r = await fetch('/api/config', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(config),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
}

export async function avisoLocal(texto: string) {
  const r = await fetch('/api/aviso', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ texto }),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
}

/** Le pide al celu que arranque el entrenamiento de la frase de despertar. */
export async function entrenarLocal(frase: string) {
  const r = await fetch('/api/entrenar', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ frase }),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
  return (await r.json()) as { ok: boolean; pantallas: number }
}

export interface Red {
  /** ¿Acepta avisos desde otras máquinas de la red (con token)? */
  lan: boolean
  puerto: number
  /** Solo viene cuando el acceso por red está activado. */
  token: string
  direcciones: string[]
}

export async function leerRed(): Promise<Red> {
  const r = await fetch('/api/red', { cache: 'no-store' })
  if (!r.ok) throw new Error(`red ${r.status}`)
  return r.json()
}

/** Abre o cierra el acceso desde la red, o genera un token nuevo. */
export async function guardarRed(cambio: { lan?: boolean; regenerarToken?: boolean }): Promise<Red> {
  const r = await fetch('/api/red', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cambio),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
  return r.json()
}

export async function leerImpresoras(): Promise<import('./impresoras').InformeImpresoras> {
  const r = await fetch('/api/impresoras', { cache: 'no-store' })
  if (!r.ok) throw new Error(`impresoras ${r.status}`)
  return r.json()
}

/** Le pide al agente (a través del servidor) una foto de la impresora. */
export async function pedirFoto(impresora: string) {
  const r = await fetch('/api/pedido', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ impresora }),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
}

/** Cancela el pedido de foto (si el agente todavía no lo atendió). */
export async function cancelarPedidoFoto(impresora: string) {
  await fetch('/api/pedido', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ impresora, cancelar: true }),
  })
}

/** La agenda pendiente, con la hora de la PC ("ahora") para calcular cuentas regresivas sin depender del reloj del celu. */
export async function leerAgenda(): Promise<{ ahora: number; items: AgendaItem[] }> {
  const r = await fetch('/api/agenda', { cache: 'no-store' })
  if (!r.ok) throw new Error(`agenda ${r.status}`)
  return r.json()
}

/** Anota un temporizador ({enMs}) o un recordatorio ({cuando}). */
export async function crearAgenda(cuerpo: { tipo: 'temporizador' | 'recordatorio'; texto: string; enMs?: number; cuando?: number }) {
  const r = await fetch('/api/agenda', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
}

/** Cancela uno ({id}), todos los de un tipo ({tipo}) o todo ({todos: true}). Devuelve cuántos canceló. */
export async function cancelarAgendaServidor(cuerpo: { id?: string; tipo?: 'temporizador' | 'recordatorio'; todos?: boolean }): Promise<number> {
  const r = await fetch('/api/agenda/cancelar', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  })
  if (!r.ok) throw new Error(`el servidor respondió ${r.status}`)
  return (await r.json()).canceladas ?? 0
}

// ---------- charla libre con IA (la clave vive solo en el servidor de la PC) ----------
export interface MensajeCharla {
  rol: 'yo' | 'nooby'
  texto: string
}

/** Respuesta de la IA. Si hay `error`, `texto` igual trae algo para decir en voz alta (ej. "me quedé sin cupo"). */
export interface RespuestaCharla {
  texto: string
  error?: 'sin_clave' | 'clave' | 'cupo' | 'red' | 'ia'
  /** Lo que respondió la API cuando falló (solo para mostrar en el panel). */
  detalle?: string
}

export async function charlarIA(mensajes: MensajeCharla[], sentadoMin: number): Promise<RespuestaCharla> {
  const r = await fetch('/api/charla', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mensajes, sentadoMin }),
  })
  if (!r.ok) throw new Error(`charla ${r.status}`)
  return r.json()
}

export interface InfoIA {
  configurada: boolean
  /** La clave viene de la variable de entorno GROQ_API_KEY (no se puede borrar desde el panel). */
  entorno: boolean
  modelo: string
  /** ¿Se usa Whisper (en la nube de Groq) para entender mejor lo que decís? */
  whisper: boolean
}

export async function leerIA(): Promise<InfoIA> {
  const r = await fetch('/api/ia', { cache: 'no-store' })
  if (!r.ok) throw new Error(`ia ${r.status}`)
  return r.json()
}

/** Guarda la clave y/o el modelo (o borra la clave). El servidor nunca devuelve la clave. */
export async function guardarIA(cambio: { clave?: string; modelo?: string; borrar?: boolean; whisper?: boolean }): Promise<InfoIA> {
  const r = await fetch('/api/ia', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cambio),
  })
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? `el servidor respondió ${r.status}`)
  return r.json()
}

/** Audio de lo que dijiste (trozos PCM 16 kHz en base64, como los manda el APK) → texto de Whisper. Devuelve null si no se pudo. */
export async function transcribirAudio(pcm: string[]): Promise<string | null> {
  const r = await fetch('/api/transcribir', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pcm }),
  })
  if (!r.ok) return null
  const j = (await r.json()) as { texto?: string; error?: string }
  return typeof j.texto === 'string' ? j.texto : null
}

// ---------- bitácora y memoria (archivos en la PC) ----------
export interface EntradaBitacora {
  hora: string
  rol: 'yo' | 'nooby' | 'nota'
  quien: string
  texto: string
}
export interface ResultadoBitacora extends EntradaBitacora {
  dia: string
}

/** Guarda una línea de lo que se habló (o una nota). Si falla no pasa nada: la charla sigue. */
export async function guardarBitacora(rol: 'yo' | 'nooby' | 'nota', texto: string): Promise<boolean> {
  try {
    const r = await fetch('/api/bitacora', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ rol, texto }),
    })
    return r.ok
  } catch {
    return false
  }
}

/** Borra las últimas entradas de hoy (por defecto el último intercambio: lo que dijiste y lo que contestó). */
export async function quitarUltimasBitacora(cuantas = 2): Promise<number> {
  const r = await fetch('/api/bitacora?ultimas=' + cuantas, { method: 'DELETE' })
  if (!r.ok) throw new Error('bitácora ' + r.status)
  return ((await r.json()) as { quitadas: number }).quitadas
}

export async function leerDiasBitacora(): Promise<{ hoy: string; dias: { dia: string; entradas: number }[] }> {
  const r = await fetch('/api/bitacora', { cache: 'no-store' })
  if (!r.ok) throw new Error('bitácora ' + r.status)
  return r.json()
}

export async function leerDiaBitacora(dia: string): Promise<EntradaBitacora[]> {
  const r = await fetch('/api/bitacora?dia=' + encodeURIComponent(dia), { cache: 'no-store' })
  if (!r.ok) throw new Error('bitácora ' + r.status)
  return ((await r.json()) as { entradas: EntradaBitacora[] }).entradas
}

export async function buscarBitacora(q: string): Promise<ResultadoBitacora[]> {
  const r = await fetch('/api/bitacora?q=' + encodeURIComponent(q), { cache: 'no-store' })
  if (!r.ok) throw new Error('bitácora ' + r.status)
  return ((await r.json()) as { resultados: ResultadoBitacora[] }).resultados
}

export async function borrarDiaBitacora(dia: string): Promise<void> {
  const r = await fetch('/api/bitacora?dia=' + encodeURIComponent(dia), { method: 'DELETE' })
  if (!r.ok) throw new Error('bitácora ' + r.status)
}

export interface DatoMemoria {
  id: string
  texto: string
  creado: number
}

export async function leerMemoria(): Promise<DatoMemoria[]> {
  const r = await fetch('/api/memoria', { cache: 'no-store' })
  if (!r.ok) throw new Error('memoria ' + r.status)
  return ((await r.json()) as { datos: DatoMemoria[] }).datos
}

export async function agregarMemoria(texto: string): Promise<void> {
  const r = await fetch('/api/memoria', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto }) })
  if (!r.ok) throw new Error('memoria ' + r.status)
}

export async function borrarMemoria(id: string): Promise<void> {
  const r = await fetch('/api/memoria?id=' + encodeURIComponent(id), { method: 'DELETE' })
  if (!r.ok) throw new Error('memoria ' + r.status)
}

// ---------- uso de la inteligencia artificial ----------
export interface UsoChat {
  pedidos: number
  entrada: number
  salida: number
  errores: number
  cupo: number
}
export interface UsoStt {
  pedidos: number
  segundos: number
  errores: number
  cupo: number
}
export interface UsoDia {
  dia: string
  chat: UsoChat
  stt: UsoStt
  modelos: Record<string, { pedidos: number; tokens: number }>
}
export interface LimitesGroq {
  pedidosLimite: number | null
  pedidosQuedan: number | null
  tokensLimite: number | null
  tokensQuedan: number | null
  reinicioPedidos: string | null
  reinicioTokens: string | null
  modelo?: string
  en: number
}
export interface AvisoUso {
  tipo: 'chat' | 'stt'
  modelo: string | null
  kind: string
  detalle: string
  esperaMin?: number | null
  en: number
}
export interface ResumenUso {
  hoy: UsoDia
  dias: UsoDia[]
  limites: { chat?: LimitesGroq; stt?: LimitesGroq }
  ultimoCupo: AvisoUso | null
  ultimoError: AvisoUso | null
  ahora: number
}

export async function leerUso(): Promise<ResumenUso> {
  const r = await fetch('/api/uso', { cache: 'no-store' })
  if (!r.ok) throw new Error('uso ' + r.status)
  return r.json()
}

// ---------- listas (compras, pendientes…) ----------
export interface ItemLista {
  n: number
  id: string
  texto: string
  hecho: boolean
}
export interface ListaVista {
  nombre: string
  items: ItemLista[]
  /** Cómo se lee en voz alta (viene del servidor). */
  texto?: string
  sumados?: number
  repetidos?: string[]
  quitados?: number
  item?: string
}

export async function leerListas(): Promise<ListaVista[]> {
  const r = await fetch('/api/listas', { cache: 'no-store' })
  if (!r.ok) throw new Error('listas ' + r.status)
  return ((await r.json()) as { listas: ListaVista[] }).listas
}

/** Una acción sobre una lista. Devuelve la lista como quedó, o null si no se encontró (la lista o el ítem). */
export async function accionLista(cuerpo: {
  accion: 'agregar' | 'ver' | 'marcar' | 'quitar' | 'reordenar' | 'limpiar_hechos' | 'vaciar' | 'borrar'
  lista?: string
  items?: string[]
  item?: string
  hecho?: boolean
  orden?: 'invertir' | 'primero' | 'ultimo'
}): Promise<ListaVista | null> {
  const r = await fetch('/api/listas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'listas ' + r.status)
  return r.json()
}

// ---------- comparar modelos de IA ----------
export interface FilaComparacion {
  id: string
  ok: boolean
  ms: number
  texto: string
  llamadas: string[]
  error: string | null
}
export interface ResultadoModelo {
  modelo: string
  aciertos: number
  de: number
  msPromedio: number
  tokens: number
  filas: FilaComparacion[]
}
export async function compararModelos(): Promise<{ resultados: ResultadoModelo[]; actual: string } | { error: string }> {
  const r = await fetch('/api/ia/comparar', { method: 'POST' })
  return r.json()
}

// ---------- tablero de botones ----------
export type TipoBoton = 'abrir' | 'medio' | 'sistema' | 'submenu' | 'escena' | 'impresoras' | 'fotos' | 'foto' | 'levante' | 'clima' | 'temporizador'

/** Un paso de una escena (la PC lo ejecuta). */
export interface PasoEscena {
  tipo: 'abrir' | 'medio' | 'sistema' | 'temporizador' | 'decir'
  destino?: string
  tecla?: string
  accion?: string
  minutos?: number
  texto?: string
}

export interface BotonTablero {
  id: string
  tipo: TipoBoton
  nombre: string
  icono: string
  /** abrir: programa, página o carpeta. */
  destino?: string
  /** medio: playpause | siguiente | anterior | vol_mas | vol_menos | silencio. */
  tecla?: string
  /** sistema: bloquear | pantalla_off | suspender | apagar. */
  accion?: string
  /** impresoras: solo las que están imprimiendo, o solo las que tienen algún problema. */
  filtro?: 'imprimiendo' | 'problemas'
  /** foto: de qué impresora se pide la foto. */
  impresora?: string
  /** temporizador: duración. */
  minutos?: number
  /** escena: los pasos que hace, uno atrás de otro. */
  pasos?: PasoEscena[]
  /** submenu: los botones de adentro (se muestran en media pantalla; destino = la app que se abre al entrar). */
  hijos?: BotonTablero[]
}

export async function leerTablero(): Promise<BotonTablero[]> {
  const r = await fetch('/api/tablero', { cache: 'no-store' })
  if (!r.ok) throw new Error('tablero ' + r.status)
  return ((await r.json()) as { botones: BotonTablero[] }).botones
}

/** Guarda la lista de botones (el celu la recibe al instante). Devuelve la lista validada o tira el motivo. */
export async function guardarTablero(botones: Omit<BotonTablero, 'id'>[] | BotonTablero[]): Promise<BotonTablero[]> {
  const r = await fetch('/api/tablero', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ botones }) })
  const j = (await r.json().catch(() => ({}))) as { botones?: BotonTablero[]; error?: string }
  if (!r.ok || !j.botones) throw new Error(j.error ?? 'tablero ' + r.status)
  return j.botones
}

export async function restaurarTablero(): Promise<BotonTablero[]> {
  const r = await fetch('/api/tablero', { method: 'DELETE' })
  if (!r.ok) throw new Error('tablero ' + r.status)
  return ((await r.json()) as { botones: BotonTablero[] }).botones
}

export interface ResultadoBoton {
  ok: boolean
  error?: string
  /** Hay que preguntar "¿seguro?" y volver a mandar con confirmado: true. */
  confirmar?: boolean
}

/** Le pide a la PC que ejecute un botón (por su ID: la PC decide qué hace). */
export async function ejecutarBoton(id: string, confirmado = false): Promise<ResultadoBoton> {
  try {
    const r = await fetch('/api/boton', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, confirmado }) })
    return (await r.json()) as ResultadoBoton
  } catch {
    return { ok: false, error: 'no hay conexión con la PC' }
  }
}

export interface EstadoMusica {
  /** playing | paused | stopped | ninguna (nada suena o la PC no lo informa). */
  estado: string
  titulo: string
  artista: string
  app?: string
}

/** Qué suena en la PC ahora (Windows lo informa para Spotify y otros reproductores). */
export async function leerMusica(): Promise<EstadoMusica> {
  const r = await fetch('/api/musica', { cache: 'no-store' })
  if (!r.ok) throw new Error('musica ' + r.status)
  return r.json()
}

// ---------- frases guardadas y pronunciación ----------
export async function leerFrases(): Promise<import('./frases').FrasesGuardadas> {
  const r = await fetch('/api/frases', { cache: 'no-store' })
  if (!r.ok) throw new Error('frases ' + r.status)
  return limpiarGuardadas(await r.json())
}

export async function guardarFrases(f: import('./frases').FrasesGuardadas): Promise<import('./frases').FrasesGuardadas> {
  const r = await fetch('/api/frases', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) })
  if (!r.ok) throw new Error('frases ' + r.status)
  return limpiarGuardadas(await r.json())
}

/** Que el celu diga una frase ahora (con la pronunciación aplicada). Devuelve cuántos celus la recibieron. */
export async function decirEnCelu(texto: string): Promise<number> {
  const r = await fetch('/api/decir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto }) })
  if (!r.ok) throw new Error('decir ' + r.status)
  return ((await r.json()) as { pantallas: number }).pantallas
}

// ---------- tareas con horario ----------
export interface TareaProgramada {
  id: string
  texto: string
  /** "HH:MM". */
  hora: string
  /** 0 = domingo … 6 = sábado. Vacío = todos los días. */
  dias: number[]
  activa: boolean
  ultima: string | null
}

export async function leerTareas(): Promise<TareaProgramada[]> {
  const r = await fetch('/api/tareas', { cache: 'no-store' })
  if (!r.ok) throw new Error('tareas ' + r.status)
  return ((await r.json()) as { tareas: TareaProgramada[] }).tareas
}

export async function guardarTareas(tareas: Omit<TareaProgramada, 'ultima'>[] | TareaProgramada[]): Promise<TareaProgramada[]> {
  const r = await fetch('/api/tareas', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tareas }) })
  if (!r.ok) throw new Error('tareas ' + r.status)
  return ((await r.json()) as { tareas: TareaProgramada[] }).tareas
}

export async function dispararTareaYa(id: string): Promise<boolean> {
  const r = await fetch('/api/tareas/disparar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })
  return r.ok
}
