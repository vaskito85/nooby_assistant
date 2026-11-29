// Servidor local de Nooby (PC). Sin dependencias: solo Node.
//  - Sirve la web (dist/) y el panel en http://127.0.0.1:8777
//  - Guarda los ajustes y se los pasa al celu por SSE
//  - Recibe avisos (POST /api/aviso) y los reenvía al celu
//  - Mantiene el `adb reverse` por USB para que el celu llegue a este servidor
//  - Opcional: escucha un tema de ntfy y lo reenvía (para avisos que vienen de otra máquina, ej. la Raspberry)
import { execFile, spawn } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { homedir, networkInterfaces } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GET as pedirCiudad } from '../api/ciudad.js'
import { GET as pedirClima } from '../api/clima.js'
import { crearBitacora, crearMemoria, esDia, claveDia } from './bitacora.mjs'
import { crearUso, esperaDe } from './uso.mjs'
import { crearListas, leerLista } from './listas.mjs'
import { crearFrases } from './frases.mjs'
import { crearTareas } from './tareas.mjs'
import { BOTONES_DE_FABRICA, buscarBoton, crearAcciones, TIPOS_PC, validarBotones } from './acciones.mjs'
import { charlar, describirCodigo, ErrorIA, ERRORES, limpiarMensajes, MODELO_POR_DEFECTO, MODELOS_ALTERNATIVOS, MODELOS_RETIRADOS, juntarPcm, transcribir } from './ia.mjs'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const WEB = join(RAIZ, 'dist')
const CARPETA = process.env.NOOBY_CARPETA || join(homedir(), '.nooby')
const ARCHIVO = join(CARPETA, 'config.json')
const VERSION = '0.2.0'
const PAQUETE = 'com.nooby.asistente'

// ---------- configuración ----------
const porDefecto = {
  config: { sentadoMin: 60, aguaMin: 45, ciudad: 'Bahía Blanca', lat: -38.72, lon: -62.27, voz: true, modo: 'tablero', descansoMin: 10, silencioActivo: true, silencioDesde: '23:00', silencioHasta: '07:00', silencioErrores: false, nombre: 'Ger', fraseLlamado: 'che nooby', llamadas: [] },
  servidor: {
    puerto: 8777,
    /** '127.0.0.1' = solo esta PC. '0.0.0.0' = también la red local (entonces /api/aviso pide token). */
    escuchar: '127.0.0.1',
    token: '',
    adb: 'adb',
    autoabrir: true,
    ntfy: { servidor: 'https://ntfy.sh', tema: '' },
    /** Charla libre con IA (Groq). La clave vive solo acá: nunca se manda al celu ni a /api/config. */
    ia: { clave: '', modelo: MODELO_POR_DEFECTO, whisper: true, version: 2 },
  },
}

function cargar() {
  try {
    const g = JSON.parse(readFileSync(ARCHIVO, 'utf8'))
    return {
      config: { ...porDefecto.config, ...g.config },
      servidor: { ...porDefecto.servidor, ...g.servidor, ntfy: { ...porDefecto.servidor.ntfy, ...g.servidor?.ntfy }, ia: { ...porDefecto.servidor.ia, ...g.servidor?.ia } },
    }
  } catch {
    return structuredClone(porDefecto)
  }
}
function guardar() {
  mkdirSync(CARPETA, { recursive: true })
  writeFileSync(ARCHIVO, JSON.stringify(estado, null, 2))
}

const estado = cargar()
// Un modelo que Groq ya retiró y quedó guardado se cambia solo por el actual.
if (MODELOS_RETIRADOS.includes(estado.servidor.ia.modelo)) estado.servidor.ia.modelo = MODELO_POR_DEFECTO
if ((estado.servidor.ia.version ?? 1) < 2) {
  // v0.11: el modelo principal pasa a qwen (sin razonamiento), con gpt-oss de respaldo. Una sola vez: después se respeta lo que elijas.
  estado.servidor.ia.modelo = MODELO_POR_DEFECTO
  estado.servidor.ia.version = 2
  guardar()
}
// Variables de entorno: pisan lo guardado, pero nunca se guardan en el archivo.
const PUERTO = Number(process.env.NOOBY_PUERTO) || estado.servidor.puerto
const ADB = process.env.NOOBY_ADB || estado.servidor.adb
if (!existsSync(ARCHIVO)) guardar()

const FRASE_OK = /^[a-záéíóúüñ ]{1,40}$/
/** Variantes entrenadas del llamado: minúsculas, letras y espacios, hasta 5 palabras, máximo 20 sin repetir. */
function validarLlamadas(v) {
  const out = []
  for (const x of Array.isArray(v) ? v : []) {
    if (typeof x !== 'string') continue
    const f = x.toLowerCase().replace(/\s+/g, ' ').trim()
    if (FRASE_OK.test(f) && f.split(' ').length <= 5 && !out.includes(f)) out.push(f)
    if (out.length >= 20) break
  }
  return out
}
const validarFrase = (v, def) =>
  typeof v === 'string' && /^[A-Za-záéíóúüñÁÉÍÓÚÜÑ ]{1,40}$/.test(v.trim()) ? v.trim() : def

/** "HH:MM" válida (de 00:00 a 23:59) o la de respaldo. */
const hora = (v, def) => (typeof v === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v.trim()) ? v.trim().padStart(5, '0') : def)

const num = (v, min, max, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def)

/** Valida lo que llega de afuera (el panel): ignora lo raro y limita los rangos. */
function validarConfig(c, actual) {
  if (typeof c !== 'object' || c === null) return actual
  return {
    sentadoMin: num(c.sentadoMin, 1, 600, actual.sentadoMin),
    aguaMin: num(c.aguaMin, 0, 600, actual.aguaMin),
    ciudad: typeof c.ciudad === 'string' && c.ciudad.length <= 80 ? c.ciudad : actual.ciudad,
    lat: num(c.lat, -90, 90, actual.lat),
    lon: num(c.lon, -180, 180, actual.lon),
    voz: typeof c.voz === 'boolean' ? c.voz : actual.voz,
    modo: c.modo === 'tablero' || c.modo === 'asistente' ? c.modo : actual.modo,
    descansoMin: num(c.descansoMin, 0, 240, actual.descansoMin),
    silencioActivo: typeof c.silencioActivo === 'boolean' ? c.silencioActivo : actual.silencioActivo,
    silencioDesde: hora(c.silencioDesde, actual.silencioDesde),
    silencioHasta: hora(c.silencioHasta, actual.silencioHasta),
    silencioErrores: typeof c.silencioErrores === 'boolean' ? c.silencioErrores : actual.silencioErrores,
    nombre: typeof c.nombre === 'string' && c.nombre.trim() && c.nombre.length <= 30 ? c.nombre.trim() : actual.nombre,
    fraseLlamado: validarFrase(c.fraseLlamado, actual.fraseLlamado),
    llamadas: Array.isArray(c.llamadas) ? validarLlamadas(c.llamadas) : actual.llamadas,
  }
}

// ---------- celus conectados (SSE) ----------
const clientes = new Set()
function emitir(evento, datos) {
  const msg = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`
  for (const res of clientes) res.write(msg)
}

// ---------- adb por USB ----------
const dispositivos = new Map() // serial -> { reverse: bool } (solo los autorizados)
const avisadosEstado = new Set()
function adb(args) {
  return new Promise((resolve) =>
    execFile(ADB, args, { timeout: 8000, windowsHide: true }, (e, so) =>
      resolve({ e, so: String(so ?? '') }),
    ),
  )
}

async function cicloAdb() {
  const { e, so } = await adb(['devices'])
  if (e) {
    if (!cicloAdb.avisado) console.log(`[adb] no pude ejecutar "${ADB}": ${e.message}`)
    cicloAdb.avisado = true
    return
  }
  cicloAdb.avisado = false
  const puerto = PUERTO
  const vistos = new Set()
  for (const linea of so.split(/\r?\n/).slice(1)) {
    const [serial, st] = linea.trim().split(/\s+/)
    if (!serial) continue
    if (st !== 'device') {
      if (!avisadosEstado.has(serial + st)) console.log(`[adb] ${serial}: ${st} (aceptá la depuración USB en el celu)`)
      avisadosEstado.add(serial + st)
      continue
    }
    vistos.add(serial)
    const lista = await adb(['-s', serial, 'reverse', '--list'])
    if (!lista.so.includes(`tcp:${puerto}`)) {
      const r = await adb(['-s', serial, 'reverse', `tcp:${puerto}`, `tcp:${puerto}`])
      console.log(r.e ? `[adb] ${serial}: falló el reverse (${r.e.message})` : `[adb] ${serial}: celu conectado, puerto ${puerto} compartido`)
      if (!r.e && estado.servidor.autoabrir) {
        await adb(['-s', serial, 'shell', 'am', 'start', '-n', `${PAQUETE}/.MainActivity`])
      }
    }
    dispositivos.set(serial, { reverse: true })
  }
  for (const k of [...dispositivos.keys()]) {
    if (!vistos.has(k)) {
      console.log(`[adb] ${k}: celu desconectado`)
      dispositivos.delete(k)
    }
  }
}

// ---------- puente opcional desde ntfy ----------
async function puenteNtfy() {
  const { servidor, tema } = estado.servidor.ntfy
  if (!tema) return
  const base = servidor.replace(/\/+$/, '')
  for (;;) {
    try {
      const r = await fetch(`${base}/${encodeURIComponent(tema)}/json`)
      console.log(`[ntfy] escuchando el tema (${r.status})`)
      let resto = ''
      for await (const trozo of r.body) {
        resto += Buffer.from(trozo).toString('utf8')
        const lineas = resto.split('\n')
        resto = lineas.pop() ?? ''
        for (const l of lineas) {
          try {
            const m = JSON.parse(l)
            if (m.event === 'message' && typeof m.message === 'string') emitir('aviso', { texto: m.message.slice(0, 300) })
          } catch {
            /* línea que no es JSON */
          }
        }
      }
    } catch (e) {
      console.log(`[ntfy] se cortó (${e.message}); reintento en 10 s`)
    }
    await new Promise((r) => setTimeout(r, 10_000))
  }
}

// ---------- HTTP ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.tflite': 'application/octet-stream',
  '.png': 'image/png',
}

function leerCuerpo(req, max = 8192) {
  return new Promise((resolve, reject) => {
    let t = ''
    req.on('data', (c) => {
      t += c
      if (t.length > max) {
        reject(new Error('cuerpo muy grande'))
        req.destroy()
      }
    })
    req.on('end', () => resolve(t))
    req.on('error', reject)
  })
}

// ---------- pedidos de foto ----------
// La cara le pide una foto de una impresora; el agente (otra máquina) consulta GET /api/pedidos, saca la foto y la manda
// por POST /api/foto. Así Nooby nunca tiene que entrar a la red del agente.
const PEDIDO_VIDA_MS = 45_000 // si el agente no responde en este tiempo, el pedido se descarta
const pedidos = new Map() // clave de la impresora -> { id, nombre, clave, hasta }
const esperandoPedidos = new Set() // agentes con una consulta larga abierta

function pedidosVigentes() {
  const ahora = Date.now()
  for (const [k, p] of pedidos) if (p.hasta <= ahora) pedidos.delete(k)
  return [...pedidos.values()].map((p) => ({ id: p.id, impresora: p.nombre, clave: p.clave, restanteMs: p.hasta - ahora }))
}

/** Le avisa de inmediato a los agentes que estaban esperando (consulta larga) que hay un pedido nuevo. */
function despertarEsperando() {
  const lista = pedidosVigentes()
  for (const w of [...esperandoPedidos]) {
    clearTimeout(w.timer)
    esperandoPedidos.delete(w)
    if (!w.res.writableEnded) json(w.res, 200, { pedidos: lista })
  }
}

// ---------- agenda: temporizadores y recordatorios ----------
// Viven acá (en la PC, que está siempre prendida) y no en el celu: así sobreviven si se recarga la página o se reinicia el celu.
// Al llegar la hora se manda el evento "agenda" por SSE y la cara hace sonar la alarma. Si en ese momento no hay ninguna cara
// conectada, queda pendiente y se entrega apenas se conecte una (hasta 24 h después).
const ARCHIVO_AGENDA = join(CARPETA, 'agenda.json')
const AGENDA_MAX = 50
const TIPOS_AGENDA = ['temporizador', 'recordatorio']

function cargarAgenda() {
  try {
    const j = JSON.parse(readFileSync(ARCHIVO_AGENDA, 'utf8'))
    return Array.isArray(j) ? j.filter((i) => i && TIPOS_AGENDA.includes(i.tipo) && Number.isFinite(i.cuando)) : []
  } catch {
    return []
  }
}
let agenda = cargarAgenda()
function guardarAgenda() {
  mkdirSync(CARPETA, { recursive: true })
  writeFileSync(ARCHIVO_AGENDA, JSON.stringify(agenda))
}
const pendientesAgenda = () => agenda.filter((i) => i.estado === 'pendiente')
const publicoAgenda = (i) => ({ id: i.id, tipo: i.tipo, texto: i.texto, cuando: i.cuando, duracionMs: i.duracionMs, origen: i.origen })

/** Valida lo que manda la cara: tipo, texto corto y un momento futuro (hasta 400 días). null si no sirve. */
function itemAgenda(c, ahora) {
  if (typeof c !== 'object' || c === null || !TIPOS_AGENDA.includes(c.tipo)) return null
  let cuando
  if (typeof c.enMs === 'number' && Number.isFinite(c.enMs)) cuando = ahora + c.enMs
  else if (typeof c.cuando === 'number' && Number.isFinite(c.cuando)) cuando = c.cuando
  else return null
  if (cuando < ahora + 500 || cuando > ahora + 400 * 86_400_000) return null
  return {
    id: randomBytes(6).toString('hex'),
    tipo: c.tipo,
    texto: String(c.texto ?? '').trim().slice(0, 120),
    cuando,
    duracionMs: c.tipo === 'temporizador' && typeof c.enMs === 'number' ? Math.min(Math.round(c.enMs), 7 * 86_400_000) : undefined,
    creado: ahora,
    estado: 'pendiente',
    origen: c.origen === 'tarea' ? 'tarea' : undefined,
  }
}

/** Una vez por segundo: lo que venció se avisa (o queda pendiente si no hay cara conectada). */
function revisarAgenda() {
  const ahora = Date.now()
  let cambio = false
  for (const it of agenda) {
    if (it.estado !== 'pendiente' || it.cuando > ahora) continue
    if (clientes.size > 0) {
      emitir('agenda', publicoAgenda(it))
      it.estado = 'avisado'
      it.avisado = ahora
      cambio = true
    } else if (ahora - it.cuando > 24 * 3_600_000) {
      it.estado = 'perdido'
      it.avisado = ahora
      cambio = true
    }
  }
  const antes = agenda.length
  agenda = agenda.filter((it) => it.estado === 'pendiente' || ahora - (it.avisado ?? it.cuando) < 3_600_000)
  if (cambio || agenda.length !== antes) guardarAgenda()
}

// ---------- bitácora y memoria ----------
const bitacora = crearBitacora(join(CARPETA, 'bitacora'))
const memoria = crearMemoria(join(CARPETA, 'memoria.json'))
// Cuánto se usa la IA (tokens, minutos de audio, cupo): se ve en el panel y se le puede preguntar a Nooby.
const uso = crearUso(join(CARPETA, 'uso.json'))
const listas = crearListas(join(CARPETA, 'listas.json'))

// ---------- tablero: los botones del celu y lo que hacen en la PC ----------
const ARCHIVO_TABLERO = join(CARPETA, 'tablero.json')
function cargarTablero() {
  try {
    const archivo = JSON.parse(readFileSync(ARCHIVO_TABLERO, 'utf8'))
    let guardados = archivo.botones
    // Migración (v0.18): el botón "Me levanté" se agrega una sola vez a los tableros guardados antes (después, si lo sacás, no vuelve).
    if (Array.isArray(guardados) && (archivo.version ?? 1) < 2 && !guardados.some((b) => b && b.tipo === 'levante')) {
      const i = guardados.findIndex((b) => b && b.id === 'impresoras')
      guardados = [...guardados.slice(0, i + 1), structuredClone(BOTONES_DE_FABRICA.find((f) => f.id === 'levante')), ...guardados.slice(i + 1)]
    }
    // Migración (v0.17): el botón suelto de impresoras pasa a ser el submenú Impresoras (estado, fotos…).
    const nuevo = Array.isArray(guardados) ? guardados.map((b) => (b && b.id === 'impresoras' && b.tipo === 'impresoras' ? structuredClone(BOTONES_DE_FABRICA.find((f) => f.id === 'impresoras')) : b)) : guardados
    const v = validarBotones(nuevo)
    if (v.botones) return v.botones
  } catch {
    /* sin archivo: se usan los de fábrica */
  }
  return structuredClone(BOTONES_DE_FABRICA)
}
let tablero = cargarTablero()
function guardarTablero() {
  mkdirSync(CARPETA, { recursive: true })
  writeFileSync(ARCHIVO_TABLERO, JSON.stringify({ version: 2, botones: tablero }, null, 2))
}
const acciones = crearAcciones()
const frases = crearFrases(join(CARPETA, 'frases.json'))

// ---------- tareas con horario ----------
const tareas = crearTareas(join(CARPETA, 'tareas.json'))
/** Una tarea sale como un recordatorio de la agenda: así llega aunque el celu esté apagado en ese momento. */
function dispararTarea(t) {
  try {
    agregarAgenda({ tipo: 'recordatorio', texto: t.texto, enMs: 800, origen: 'tarea' })
  } catch (e) {
    console.log('[tareas] no se pudo disparar: ' + (e instanceof Error ? e.message : e))
  }
}
function revisarTareas() {
  for (const t of tareas.vencidas()) dispararTarea(t)
}
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
/** Una escena hace varias cosas seguidas (con una pausa entre cada una para que las apps alcancen a abrir). Los errores no la frenan. */
async function ejecutarEscena(b) {
  const errores = []
  for (const p of b.pasos ?? []) {
    try {
      if (p.tipo === 'decir') emitir('decir', { texto: p.texto })
      else if (p.tipo === 'temporizador') agregarAgenda({ tipo: 'temporizador', texto: '', enMs: p.minutos * 60_000 })
      else {
        const r = await acciones.ejecutar(p)
        if (!r.ok) errores.push(r.error)
      }
    } catch (e) {
      errores.push(e instanceof Error ? e.message : String(e))
    }
    await pausa(700)
  }
  return errores.length === 0 ? { ok: true } : { ok: false, error: errores[0] }
}
const pulsos = [] // para no ejecutar más de 8 acciones por segundo (un toque colgado no puede abrir 500 ventanas)
function pulsoPermitido() {
  const t = Date.now()
  while (pulsos.length > 0 && t - pulsos[0] > 1000) pulsos.shift()
  if (pulsos.length >= 8) return false
  pulsos.push(t)
  return true
}

// ---------- charla con IA: herramientas que puede usar ----------
const claveIA = () => process.env.GROQ_API_KEY || estado.servidor.ia.clave
const CLAVE_OK = /^[A-Za-z0-9_\-]{10,200}$/
const MODELO_OK = /^[A-Za-z0-9_.\-/:]{1,80}$/
const llamadasIA = [] // para no gastar el cupo gratis por un bucle o un error: máximo 20 por minuto
function cupoLocalIA() {
  const t = Date.now()
  while (llamadasIA.length > 0 && t - llamadasIA[0] > 60_000) llamadasIA.shift()
  if (llamadasIA.length >= 20) return false
  llamadasIA.push(t)
  return true
}
const horaLocal = (ms) => new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', hour12: false }).format(ms)

const llamadasSTT = [] // transcripciones por minuto (máximo 15: el plan gratis de Groq tiene su propio tope)
function cupoLocalSTT() {
  const t = Date.now()
  while (llamadasSTT.length > 0 && t - llamadasSTT[0] > 60_000) llamadasSTT.shift()
  if (llamadasSTT.length >= 15) return false
  llamadasSTT.push(t)
  return true
}

function agregarAgenda(c) {
  if (pendientesAgenda().length >= AGENDA_MAX) throw new Error('hay demasiadas cosas pendientes')
  const it = itemAgenda(c, Date.now())
  if (!it) throw new Error('el momento tiene que ser futuro (hasta 400 días)')
  agenda.push(it)
  guardarAgenda()
  return it
}

/** Ejecuta una herramienta pedida por la IA. Devuelve un objeto simple (o tira un Error con el motivo). */
async function herramientaIA(nombre, a) {
  const ahora = Date.now()
  switch (nombre) {
    case 'poner_temporizador': {
      const min = Number(a.minutos)
      if (!Number.isFinite(min) || min <= 0) throw new Error('minutos inválidos')
      const it = agregarAgenda({ tipo: 'temporizador', texto: String(a.etiqueta ?? ''), enMs: Math.round(min * 60_000) })
      return { ok: true, suena_a_las: horaLocal(it.cuando) }
    }
    case 'crear_recordatorio': {
      const texto = String(a.texto ?? '').trim()
      if (!texto) throw new Error('falta el texto')
      let cuando
      if (a.en_minutos != null && Number.isFinite(Number(a.en_minutos))) cuando = ahora + Number(a.en_minutos) * 60_000
      else {
        const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/.exec(String(a.fecha_hora ?? '').trim())
        if (!m) throw new Error('falta en_minutos o fecha_hora con formato AAAA-MM-DD HH:MM')
        cuando = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime()
      }
      const it = agregarAgenda({ tipo: 'recordatorio', texto, cuando: Math.round(cuando) })
      return { ok: true, suena: horaLocal(it.cuando) }
    }
    case 'ver_agenda':
      return {
        pendientes: pendientesAgenda()
          .sort((x, y) => x.cuando - y.cuando)
          .map((i) => ({ tipo: i.tipo, texto: i.texto, en_minutos: Math.max(0, Math.round((i.cuando - ahora) / 60_000)), a_las: horaLocal(i.cuando) })),
      }
    case 'cancelar_agenda': {
      const cuales = String(a.cuales ?? '')
      if (!['temporizador', 'recordatorio', 'todos'].includes(cuales)) throw new Error('cuales inválido')
      const antes = agenda.length
      agenda = agenda.filter((i) => !(i.estado === 'pendiente' && (cuales === 'todos' || i.tipo === cuales)))
      guardarAgenda()
      return { canceladas: antes - agenda.length }
    }
    case 'lista_agregar': {
      const items = Array.isArray(a.items) ? a.items : [a.items]
      const r = listas.agregar(String(a.lista ?? ''), items.map(String))
      return { ok: true, lista: r.nombre, agregados: r.sumados, ya_estaban: r.repetidos, ahora: r.items.map((i) => i.texto + (i.hecho ? ' (tachado)' : '')) }
    }
    case 'lista_ver': {
      if (!a.lista) return { listas: listas.todas().map((l) => ({ lista: l.nombre, items: l.items.map((i) => i.texto + (i.hecho ? ' (tachado)' : '')) })) }
      const v = listas.ver(String(a.lista))
      return v ? { lista: v.nombre, items: v.items.map((i) => i.texto + (i.hecho ? ' (tachado)' : '')) } : { error: 'esa lista no existe' }
    }
    case 'lista_marcar': {
      const r = listas.marcar(String(a.lista ?? ''), String(a.item ?? ''), a.hecho !== false)
      return r ? { ok: true, item: r.item } : { error: 'no encontré ese ítem en esa lista' }
    }
    case 'lista_quitar': {
      const r = listas.quitar(String(a.lista ?? ''), String(a.item ?? ''))
      return r ? { ok: true, item: r.item } : { error: 'no encontré ese ítem en esa lista' }
    }
    case 'lista_reordenar': {
      const r = listas.reordenar(String(a.lista ?? ''), String(a.accion ?? ''), a.item == null ? undefined : String(a.item))
      return r ? { ok: true, ahora: r.items.map((i) => i.texto) } : { error: 'no pude reordenar (revisá la lista y el ítem)' }
    }
    case 'lista_borrar': {
      const nombre = String(a.lista ?? '')
      if (a.solo_tachados) return listas.limpiarHechos(nombre) ? { ok: true } : { error: 'esa lista no existe' }
      if (a.solo_vaciar) return listas.vaciar(nombre) ? { ok: true } : { error: 'esa lista no existe' }
      return listas.borrar(nombre) ? { ok: true } : { error: 'esa lista no existe' }
    }
    case 'ver_uso': {
      const r = uso.resumen()
      return {
        hoy: { pedidos: r.hoy.chat.pedidos, tokens: r.hoy.chat.entrada + r.hoy.chat.salida, avisos_de_cupo: r.hoy.chat.cupo, minutos_de_audio: Math.round(r.hoy.stt.segundos / 6) / 10 },
        ultimo_aviso_de_cupo: r.ultimoCupo ? { detalle: r.ultimoCupo.detalle, hace_minutos: Math.round((r.ahora - r.ultimoCupo.en) / 60_000) } : null,
        groq_informa: r.limites.chat ?? null,
      }
    }
    case 'leer_bitacora': {
      const t = bitacora.rango(String(a.desde ?? ''), a.hasta ? String(a.hasta) : undefined)
      return t ? { bitacora: t } : { bitacora: '', aviso: 'no hay nada guardado en esas fechas' }
    }
    case 'buscar_bitacora': {
      const r = bitacora.buscar(String(a.texto ?? ''), 20)
      return { resultados: r.map((e) => `[${e.dia} ${e.hora}] ${e.rol === 'nooby' ? 'Nooby' : e.rol === 'nota' ? 'Nota' : e.quien || 'Yo'}: ${e.texto}`) }
    }
    case 'anotar_en_bitacora':
      if (!bitacora.anotar('nota', String(a.texto ?? ''))) throw new Error('falta el texto')
      return { ok: true }
    case 'recordar_dato':
      if (!memoria.agregar(String(a.texto ?? ''))) throw new Error('falta el dato')
      return { ok: true }
    case 'olvidar_dato':
      return { olvidados: memoria.olvidar(String(a.texto ?? '')) }
    case 'ver_clima': {
      const { lat, lon, ciudad } = estado.config
      const r = await pedirClima(new Request(`http://local/api/clima?lat=${lat}&lon=${lon}`))
      if (!r.ok) throw new Error('no pude consultar el clima')
      const j = await r.json()
      return {
        ciudad,
        temperatura: j.current?.temperature_2m,
        sensacion: j.current?.apparent_temperature,
        cielo: describirCodigo(j.current?.weather_code),
        maxima_hoy: j.daily?.temperature_2m_max?.[0],
        minima_hoy: j.daily?.temperature_2m_min?.[0],
        probabilidad_lluvia_pct: j.daily?.precipitation_probability_max?.[0],
      }
    }
    case 'ver_impresoras': {
      if (impresoras.ts == null) return { error: 'todavía no llegó ningún informe de las impresoras' }
      return { informe_hace_minutos: Math.round((ahora - impresoras.ts) / 60_000), impresoras: impresoras.impresoras }
    }
    default:
      throw new Error('herramienta desconocida')
  }
}

/** Lee el cuerpo como bytes (para la foto). Corta si supera el máximo. */
function leerBinario(req, max) {
  return new Promise((resolve, reject) => {
    const trozos = []
    let total = 0
    let corte = false
    req.on('data', (c) => {
      if (corte) return // lo que sigue se descarta, pero se lee hasta el final para poder contestar el error
      total += c.length
      if (total > max) {
        corte = true
        trozos.length = 0
        reject(new Error('demasiado grande'))
        return
      }
      trozos.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(trozos)))
    req.on('error', reject)
  })
}

// ---------- fotos de las impresoras (solo en memoria: no se guardan en disco) ----------
const FOTO_MAX_BYTES = 2 * 1024 * 1024
const FOTOS_MAX = 6 // las más recientes; las demás se descartan
const fotos = new Map() // clave de la impresora -> { ts, nombre, buf }
const claveImpresora = (n) => (n || 'general').toLowerCase().replace(/[^a-z0-9ñ_-]+/g, '-').slice(0, 40) || 'general'
const esJpeg = (b) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff

const json = (res, codigo, obj) => {
  res.writeHead(codigo, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(obj))
}

const soloLocal = () => ['127.0.0.1', 'localhost', '::1'].includes(estado.servidor.escuchar)
const DIRS_LOCALES = ['127.0.0.1', '::1', '::ffff:127.0.0.1']

/** ¿El pedido viene de esta misma PC? (el navegador de la PC, o el celu por el cable USB: llega como localhost) */
const esDeEstaPc = (req) => DIRS_LOCALES.includes(req.socket.remoteAddress ?? '')

/** Anti DNS-rebinding: a lo que llega por localhost, el Host tiene que ser local. */
function hostValido(req) {
  return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host ?? '')
}

/** Compara el encabezado X-Token con el token guardado, en tiempo constante. */
function tokenValido(req) {
  const t = req.headers['x-token']
  const real = estado.servidor.token
  if (typeof t !== 'string' || !real || t.length !== real.length) return false
  return timingSafeEqual(Buffer.from(t), Buffer.from(real))
}

// ---------- red: otras máquinas (ej. la Raspberry) ----------
function infoRed() {
  const lan = !soloLocal()
  const direcciones = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address)
  return { lan, puerto: PUERTO, token: lan ? estado.servidor.token : '', direcciones }
}

// ---------- informe de impresoras (lo manda el agente del taller) ----------
const ESTADOS_IMPRESORA = ['imprimiendo', 'libre', 'pausa', 'error', 'offline', 'terminada']
let impresoras = { ts: null, impresoras: [] }

function validarImpresoras(v) {
  if (!Array.isArray(v)) return null
  const out = []
  for (const p of v.slice(0, 20)) {
    if (typeof p !== 'object' || p === null) continue
    const nombre = typeof p.nombre === 'string' ? p.nombre.trim().slice(0, 40) : ''
    if (!nombre || !ESTADOS_IMPRESORA.includes(p.estado)) continue
    const item = { nombre, estado: p.estado }
    if (typeof p.id === 'string') item.id = p.id.slice(0, 40)
    if (typeof p.progreso === 'number' && Number.isFinite(p.progreso)) item.progreso = Math.min(100, Math.max(0, Math.round(p.progreso)))
    if (typeof p.restanteMin === 'number' && Number.isFinite(p.restanteMin) && p.restanteMin >= 0) {
      item.restanteMin = Math.min(100000, Math.round(p.restanteMin))
    }
    if (typeof p.trabajo === 'string') item.trabajo = p.trabajo.trim().slice(0, 80)
    out.push(item)
  }
  return out
}

// ---------- actividad de la PC (teclado y mouse) ----------
// Si estás usando la PC estás sentado, aunque no mires la cámara del celu. Solo se lee "hace cuánto fue la última
// tecla o movimiento" (GetLastInputInfo): no se registra qué se escribe ni dónde se hace clic.
let actividadPc = null // { idleMs, en }
let procesoActividad = null
const GUION_ACTIVIDAD = [
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public static class NoobyIdle {',
  '  [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }',
  '  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO p);',
  '  public static uint Ms() { LASTINPUTINFO i = new LASTINPUTINFO(); i.cbSize = (uint)Marshal.SizeOf(i); GetLastInputInfo(ref i); return (uint)Environment.TickCount - i.dwTime; }',
  '}',
  '"@',
  'while ($true) { [NoobyIdle]::Ms(); Start-Sleep -Seconds 5 }',
].join('\n')

function vigilarActividadPc() {
  if (process.platform !== 'win32') return
  procesoActividad = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(GUION_ACTIVIDAD, 'utf16le').toString('base64')],
    { windowsHide: true },
  )
  let resto = ''
  procesoActividad.stdout.on('data', (d) => {
    resto += d.toString('utf8')
    const lineas = resto.split(/\r?\n/)
    resto = lineas.pop() ?? ''
    for (const l of lineas) {
      const n = Number(l.trim())
      if (l.trim() && Number.isFinite(n)) {
        actividadPc = { idleMs: n, en: Date.now() }
        emitir('actividad', { idleMs: n })
      }
    }
  })
  procesoActividad.on('error', (e) => console.log('[actividad] no pude leer la actividad de la PC:', e.message))
  procesoActividad.on('exit', () => {
    procesoActividad = null
    setTimeout(vigilarActividadPc, 10_000)
  })
}
process.on('exit', () => {
  acciones.cerrar()
  try {
    procesoActividad?.kill()
  } catch {
    /* ya terminó */
  }
})

let comparando = false
/**
 * Prueba cada modelo con 4 pedidos típicos de Nooby (saludo, temporizador, lista, recordatorio sin hora) y cuenta aciertos, demora y tokens.
 * Las herramientas son de mentira (no crean nada de verdad). Cuesta unos 5 mil tokens por modelo.
 */
async function compararModelos(res) {
  if (!claveIA()) return json(res, 200, { error: 'sin_clave' })
  if (comparando) return json(res, 429, { error: 'ya hay una comparación en curso' })
  comparando = true
  try {
    const pruebas = [
      { id: 'saludo', texto: 'Hola, ¿cómo andás? Contame en una frase qué podés hacer.', ok: (r) => r.llamadas.length === 0 && r.palabras <= 45 },
      { id: 'temporizador', texto: 'Poneme un temporizador de 3 minutos para los fideos.', ok: (r) => r.llamadas.some((l) => l.nombre === 'poner_temporizador') },
      { id: 'lista', texto: 'Armame una lista de cosas para el taller: limpiar, ordenar los filamentos y calibrar la H2C.', ok: (r) => r.llamadas.some((l) => l.nombre === 'lista_agregar') },
      { id: 'sin_hora', texto: 'Recordame llamar al contador.', ok: (r) => r.llamadas.length === 0 && /\?/.test(r.texto) },
    ]
    const resultados = []
    for (const modelo of MODELOS_ALTERNATIVOS) {
      const filas = []
      let tokens = 0
      for (const p of pruebas) {
        const llamadas = []
        const t0 = Date.now()
        let texto = ''
        let error = null
        try {
          const r = await charlar({
            clave: claveIA(),
            modelo,
            soloEste: true,
            historial: [{ role: 'user', content: p.texto }],
            contexto: { nombre: estado.config.nombre, ciudad: estado.config.ciudad, ahora: new Date(), sentadoMin: 0, memoria: [] },
            ejecutar: async (nombre, args) => {
              llamadas.push({ nombre, args })
              return { ok: true } // de mentira: acá no se crea nada
            },
            alUso: (u) => {
              uso.registrar(u)
              tokens += Number(u.usage?.total_tokens ?? 0)
            },
            alError: (e) => uso.registrarError(e),
          })
          texto = r.texto
        } catch (e) {
          error = e instanceof ErrorIA ? (e.detalle ? e.tipo + ': ' + e.detalle : e.tipo) : String(e)
          if (e instanceof ErrorIA) uso.registrarError({ tipo: 'chat', modelo, kind: e.tipo, detalle: e.detalle, headers: e.headers })
        }
        const palabras = texto.split(/\s+/).filter(Boolean).length
        const ingles = /\b(the user|we need|let's|should respond)\b/i.test(texto)
        const ok = !error && !ingles && p.ok({ llamadas, texto, palabras })
        filas.push({ id: p.id, ok, ms: Date.now() - t0, texto: texto.slice(0, 200), llamadas: llamadas.map((l) => l.nombre), error })
      }
      resultados.push({ modelo, aciertos: filas.filter((f) => f.ok).length, de: filas.length, msPromedio: Math.round(filas.reduce((a, f) => a + f.ms, 0) / filas.length), tokens, filas })
    }
    return json(res, 200, { resultados, actual: estado.servidor.ia.modelo })
  } finally {
    comparando = false
  }
}

async function manejar(req, res) {
  if (esDeEstaPc(req)) {
    if (!hostValido(req)) return json(res, 403, { error: 'host no permitido' })
  } else {
    // Otra máquina de la red (ej. la Raspberry): solo puede mandar avisos e informes de impresoras, y con token.
    const ruta0 = new URL(req.url ?? '/', 'http://local').pathname
    const permitido =
      (req.method === 'POST' && (ruta0 === '/api/aviso' || ruta0 === '/api/impresoras' || ruta0 === '/api/foto')) ||
      (req.method === 'GET' && ruta0 === '/api/pedidos')
    if (!permitido) {
      return json(res, 403, { error: 'desde la red solo se aceptan POST /api/aviso, /api/impresoras, /api/foto y GET /api/pedidos' })
    }
    if (!tokenValido(req)) return json(res, 401, { error: 'falta el encabezado X-Token o no coincide' })
  }
  const url = new URL(req.url ?? '/', 'http://local')
  const ruta = url.pathname

  if (ruta === '/api/estado') {
    return json(res, 200, {
      nooby: true,
      version: VERSION,
      puerto: PUERTO,
      celus: [...dispositivos.keys()],
      pantallas: clientes.size,
      actividadPcMs: actividadPc ? actividadPc.idleMs : null,
      impresorasTs: impresoras.ts,
      fotos: fotos.size,
      pedidos: pedidosVigentes().length,
      agenda: pendientesAgenda().length,
      ia: Boolean(claveIA()),
    })
  }

  if (ruta === '/api/config') {
    if (req.method === 'GET') return json(res, 200, estado.config)
    if (req.method === 'PUT') {
      // Si no es JSON, el navegador exige permiso previo (preflight): una web ajena no puede cambiar la config.
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        estado.config = validarConfig(JSON.parse(await leerCuerpo(req)), estado.config)
        guardar()
        emitir('config', estado.config)
        return json(res, 200, estado.config)
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/eventos' && req.method === 'GET') {
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    res.write(`retry: 3000\nevent: config\ndata: ${JSON.stringify(estado.config)}\n\n`)
    if (actividadPc) res.write(`event: actividad\ndata: ${JSON.stringify({ idleMs: actividadPc.idleMs })}\n\n`)
    {
      const ahora = Date.now()
      const vencidos = pendientesAgenda().filter((i) => i.cuando <= ahora)
      for (const it of vencidos) {
        res.write(`event: agenda\ndata: ${JSON.stringify(publicoAgenda(it))}\n\n`)
        it.estado = 'avisado'
        it.avisado = ahora
      }
      if (vencidos.length > 0) guardarAgenda()
    }
    clientes.add(res)
    const latido = setInterval(() => res.write(': ♥\n\n'), 20_000)
    req.on('close', () => {
      clearInterval(latido)
      clientes.delete(res)
    })
    return
  }

  if (ruta === '/api/aviso' && req.method === 'POST') {
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json: {"texto":"..."}' })
    try {
      const { texto, estado: est, impresora } = JSON.parse(await leerCuerpo(req))
      if (typeof texto !== 'string' || !texto.trim()) return json(res, 400, { error: 'falta texto' })
      // Opcionales: con "estado" la cara dibuja la impresora que corresponde (terminada, error…); si no, lo deduce del texto.
      emitir('aviso', {
        texto: texto.trim().slice(0, 300),
        estado: ESTADOS_IMPRESORA.includes(est) ? est : undefined,
        impresora: typeof impresora === 'string' && impresora.trim() ? impresora.trim().slice(0, 40) : undefined,
      })
      return json(res, 200, { ok: true, pantallas: clientes.size })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/entrenar' && req.method === 'POST') {
    // Lo pide el panel: el celu muestra "decí tu frase (1 de 5)" y vuelve con las variantes que entendió.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      const { frase } = JSON.parse(await leerCuerpo(req))
      emitir('entrenar', { frase: validarFrase(frase, estado.config.fraseLlamado) })
      return json(res, 200, { ok: true, pantallas: clientes.size })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/red') {
    if (req.method === 'GET') return json(res, 200, infoRed())
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const c = JSON.parse(await leerCuerpo(req))
        const antes = estado.servidor.escuchar
        if (typeof c.lan === 'boolean') estado.servidor.escuchar = c.lan ? '0.0.0.0' : '127.0.0.1'
        if ((!soloLocal() && !estado.servidor.token) || c.regenerarToken === true) {
          estado.servidor.token = randomBytes(24).toString('base64url')
        }
        guardar()
        json(res, 200, infoRed())
        if (estado.servidor.escuchar !== antes) setTimeout(reiniciarEscucha, 150)
        return
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/impresoras') {
    if (req.method === 'GET') return json(res, 200, impresoras)
    if (req.method === 'POST') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const lista = validarImpresoras(JSON.parse(await leerCuerpo(req, 32768)).impresoras)
        if (!lista) return json(res, 400, { error: 'falta "impresoras": [...]' })
        impresoras = { ts: Date.now(), impresoras: lista }
        emitir('impresoras', impresoras)
        return json(res, 200, { ok: true, recibidas: lista.length })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/agenda' && req.method === 'GET') {
    // "ahora" es la hora de la PC: la cara la usa para calcular "mañana a las 9" y las cuentas regresivas sin depender de su reloj.
    return json(res, 200, { ahora: Date.now(), items: pendientesAgenda().sort((a, b) => a.cuando - b.cuando).map(publicoAgenda) })
  }

  if (ruta === '/api/agenda' && req.method === 'POST') {
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      if (pendientesAgenda().length >= AGENDA_MAX) return json(res, 429, { error: 'demasiados pendientes' })
      const it = itemAgenda(JSON.parse(await leerCuerpo(req)), Date.now())
      if (!it) return json(res, 400, { error: 'tipo, texto y momento futuro (enMs o cuando)' })
      agenda.push(it)
      guardarAgenda()
      return json(res, 200, { ok: true, id: it.id, cuando: it.cuando })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/agenda/cancelar' && req.method === 'POST') {
    // { "id": "..." } uno; { "tipo": "temporizador" } todos de ese tipo; { "todos": true } todo lo pendiente.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      const c = JSON.parse(await leerCuerpo(req))
      const sacar = (i) => i.estado === 'pendiente' && (c.todos === true || (c.id && i.id === c.id) || (c.tipo && i.tipo === c.tipo))
      const antes = agenda.length
      agenda = agenda.filter((i) => !sacar(i))
      guardarAgenda()
      return json(res, 200, { ok: true, canceladas: antes - agenda.length })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/bitacora') {
    // Lo usan la cara (para guardar lo que se habla) y el panel (para verlo). Solo por localhost.
    if (req.method === 'POST') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const c = JSON.parse(await leerCuerpo(req))
        const ok = bitacora.anotar(String(c.rol), c.texto, estado.config.nombre)
        return json(res, ok ? 200 : 400, ok ? { ok: true } : { error: 'rol (yo|nooby|nota) y texto' })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
    if (req.method === 'GET') {
      const dia = url.searchParams.get('dia')
      const q = url.searchParams.get('q')
      if (q != null) return json(res, 200, { resultados: bitacora.buscar(q, 60) })
      if (dia == null) return json(res, 200, { hoy: claveDia(), dias: bitacora.dias() })
      if (!esDia(dia)) return json(res, 400, { error: 'dia con formato AAAA-MM-DD' })
      if (url.searchParams.get('formato') === 'md') {
        const md = bitacora.markdown(dia)
        if (md == null) return json(res, 404, { error: 'no hay bitácora de ese día' })
        res.writeHead(200, { 'content-type': 'text/markdown; charset=utf-8', 'content-disposition': `attachment; filename="bitacora-${dia}.md"` })
        return res.end(md)
      }
      return json(res, 200, { dia, entradas: bitacora.entradas(dia) })
    }
    if (req.method === 'DELETE') {
      const dia = url.searchParams.get('dia')
      if (url.searchParams.get('ultimas') != null) return json(res, 200, { quitadas: bitacora.quitarUltimas(Math.min(10, Math.max(1, Number(url.searchParams.get('ultimas')) || 2))) })
      if (!esDia(dia)) return json(res, 400, { error: 'dia con formato AAAA-MM-DD' })
      return json(res, 200, { borrado: bitacora.borrarDia(dia) })
    }
  }

  if (ruta === '/api/memoria') {
    if (req.method === 'GET') return json(res, 200, { datos: memoria.listar() })
    if (req.method === 'POST') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const item = memoria.agregar(JSON.parse(await leerCuerpo(req)).texto)
        return json(res, item ? 200 : 400, item ? { ok: true, dato: item } : { error: 'falta texto' })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
    if (req.method === 'DELETE') return json(res, 200, { borrados: memoria.borrarId(String(url.searchParams.get('id') ?? '')) })
  }

  if (ruta === '/api/musica' && req.method === 'GET') {
    // Qué suena en la PC (para que Nooby baile y muestre el título). Lo consulta el celu mientras está en el submenú de música.
    return json(res, 200, await acciones.musica())
  }

  if (ruta === '/api/tareas') {
    if (req.method === 'GET') return json(res, 200, { tareas: tareas.ver() })
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        return json(res, 200, { tareas: tareas.guardar(JSON.parse(await leerCuerpo(req, 65536)).tareas) })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/tareas/disparar' && req.method === 'POST') {
    // "Probar ahora" desde el panel: suena como si fuera la hora (sin marcarla como hecha hoy).
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      const t = tareas.buscar(String(JSON.parse(await leerCuerpo(req)).id))
      if (!t) return json(res, 404, { error: 'no existe esa tarea' })
      dispararTarea(t)
      return json(res, 200, { ok: true })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/frases') {
    // Frases propias y diccionario de pronunciación (el celu las pide al arrancar y cuando cambian).
    if (req.method === 'GET') return json(res, 200, frases.ver())
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const g = frases.guardar(JSON.parse(await leerCuerpo(req, 65536)))
        emitir('frases', g)
        return json(res, 200, g)
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/decir' && req.method === 'POST') {
    // Para probar cómo suena una frase en el celu (la pronunciación se aplica ahí).
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      const t = String(JSON.parse(await leerCuerpo(req)).texto ?? '').trim().slice(0, 300)
      if (!t) return json(res, 400, { error: 'falta texto' })
      emitir('decir', { texto: t })
      return json(res, 200, { ok: true, pantallas: clientes.size })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/tablero') {
    if (req.method === 'GET') return json(res, 200, { botones: tablero })
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const v = validarBotones(JSON.parse(await leerCuerpo(req, 65536)).botones)
        if (v.error) return json(res, 400, { error: v.error })
        tablero = v.botones
        guardarTablero()
        emitir('tablero', { botones: tablero })
        return json(res, 200, { botones: tablero })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
    if (req.method === 'DELETE') {
      // Volver a los botones de fábrica.
      tablero = structuredClone(BOTONES_DE_FABRICA)
      guardarTablero()
      emitir('tablero', { botones: tablero })
      return json(res, 200, { botones: tablero })
    }
  }

  if (ruta === '/api/boton' && req.method === 'POST') {
    // El celu (o el botón "Probar" del panel) manda el ID de un botón; lo que hace lo decide la lista guardada, nunca el pedido.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    let c
    try {
      c = JSON.parse(await leerCuerpo(req))
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
    const b = buscarBoton(tablero, String(c.id))
    if (!b) return json(res, 404, { error: 'no existe ese botón' })
    if (!TIPOS_PC.includes(b.tipo)) return json(res, 400, { error: 'ese botón lo resuelve el celu' })
    if (!pulsoPermitido()) return json(res, 429, { error: 'demasiados toques seguidos' })
    const r = b.tipo === 'escena' ? await ejecutarEscena(b) : await acciones.ejecutar(b, { confirmado: c.confirmado === true })
    if (!r.ok) console.log(`[boton] ${b.nombre}: ${r.error}`)
    return json(res, r.ok ? 200 : r.confirmar ? 409 : 500, r)
  }

  if (ruta === '/api/listas') {
    // La usan la cara (por voz: "agregá leche a la lista") y el panel. Solo por localhost.
    if (req.method === 'GET') {
      const nombre = url.searchParams.get('lista')
      if (nombre == null) return json(res, 200, { listas: listas.todas() })
      const v = listas.ver(nombre)
      return v ? json(res, 200, { ...v, texto: leerLista(v) }) : json(res, 404, { error: 'no_existe' })
    }
    if (req.method === 'POST') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const c = JSON.parse(await leerCuerpo(req))
        const nombre = String(c.lista ?? '')
        const item = String(c.item ?? '')
        let r = null
        switch (c.accion) {
          case 'agregar':
            r = listas.agregar(nombre, Array.isArray(c.items) ? c.items.map(String) : [String(c.items ?? '')])
            break
          case 'ver':
            r = listas.ver(nombre)
            break
          case 'marcar':
            r = listas.marcar(nombre, item, c.hecho !== false)
            break
          case 'quitar':
            r = listas.quitar(nombre, item)
            break
          case 'reordenar':
            r = listas.reordenar(nombre, String(c.orden ?? ''), item)
            break
          case 'limpiar_hechos':
            r = listas.limpiarHechos(nombre)
            break
          case 'vaciar':
            r = listas.vaciar(nombre)
            break
          case 'borrar':
            return json(res, 200, { ok: listas.borrar(nombre) })
          default:
            return json(res, 400, { error: 'accion: agregar|ver|marcar|quitar|reordenar|limpiar_hechos|vaciar|borrar' })
        }
        return r ? json(res, 200, { ...r, texto: leerLista(r) }) : json(res, 404, { error: 'no_encontrado' })
      } catch (e) {
        return json(res, 400, { error: e instanceof Error ? e.message : 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/ia/comparar' && req.method === 'POST') return compararModelos(res)

  if (ruta === '/api/uso' && req.method === 'GET') return json(res, 200, uso.resumen())

  if (ruta === '/api/ia') {
    // Nunca devuelve la clave: solo si hay una y qué modelo se usa.
    if (req.method === 'GET') return json(res, 200, { configurada: Boolean(claveIA()), entorno: Boolean(process.env.GROQ_API_KEY), modelo: estado.servidor.ia.modelo, whisper: estado.servidor.ia.whisper !== false })
    if (req.method === 'PUT') {
      if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
      try {
        const c = JSON.parse(await leerCuerpo(req))
        if (c.borrar === true) estado.servidor.ia.clave = ''
        if (typeof c.clave === 'string' && c.clave.trim()) {
          if (!CLAVE_OK.test(c.clave.trim())) return json(res, 400, { error: 'la clave tiene caracteres raros' })
          estado.servidor.ia.clave = c.clave.trim()
        }
        if (typeof c.modelo === 'string' && c.modelo.trim()) {
          if (!MODELO_OK.test(c.modelo.trim())) return json(res, 400, { error: 'modelo inválido' })
          estado.servidor.ia.modelo = c.modelo.trim()
        }
        if (typeof c.whisper === 'boolean') estado.servidor.ia.whisper = c.whisper
        guardar()
        return json(res, 200, { configurada: Boolean(claveIA()), entorno: Boolean(process.env.GROQ_API_KEY), modelo: estado.servidor.ia.modelo, whisper: estado.servidor.ia.whisper !== false })
      } catch {
        return json(res, 400, { error: 'JSON inválido' })
      }
    }
  }

  if (ruta === '/api/transcribir' && req.method === 'POST') {
    // La cara manda el audio de lo que dijiste (trozos PCM en base64) y recibe el texto que entendió Whisper. Solo por localhost.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    let c
    try {
      c = JSON.parse(await leerCuerpo(req, 4_000_000))
    } catch {
      return json(res, 400, { error: 'JSON inválido o demasiado grande' })
    }
    const pcm = juntarPcm(c.pcm)
    if (!pcm) return json(res, 400, { error: 'audio inválido (de 0,4 a 40 s, PCM 16 kHz en base64)' })
    if (!claveIA()) return json(res, 200, { error: 'sin_clave' })
    if (estado.servidor.ia.whisper === false) return json(res, 200, { error: 'apagado' })
    if (!cupoLocalSTT()) {
      uso.registrarError({ tipo: 'stt', kind: 'tope_local', detalle: 'tope local de 15 transcripciones por minuto' })
      return json(res, 200, { error: 'cupo' })
    }
    try {
      return json(res, 200, { texto: await transcribir({ clave: claveIA(), pcm, alUso: (u) => uso.registrar(u) }) })
    } catch (e) {
      const tipo = e instanceof ErrorIA ? e.tipo : 'ia'
      uso.registrarError({ tipo: 'stt', modelo: 'whisper', kind: tipo, detalle: e instanceof ErrorIA ? e.detalle : String(e), headers: e instanceof ErrorIA ? e.headers : null })
      console.log(`[stt] ${tipo}${e instanceof ErrorIA && e.detalle ? ': ' + e.detalle : ''}`)
      return json(res, 200, { error: tipo })
    }
  }

  if (ruta === '/api/charla' && req.method === 'POST') {
    // La cara manda lo que oyó (con el historial corto) y recibe qué decir. Solo por localhost.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    let c
    try {
      c = JSON.parse(await leerCuerpo(req, 16384))
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
    const historial = limpiarMensajes(c.mensajes)
    if (historial.length === 0) return json(res, 400, { error: 'falta mensajes (el último tiene que ser del usuario)' })
    if (!claveIA()) return json(res, 200, { error: 'sin_clave', texto: ERRORES.sin_clave })
    if (!cupoLocalIA()) {
      uso.registrarError({ tipo: 'chat', modelo: estado.servidor.ia.modelo, kind: 'tope_local', detalle: 'tope local de 20 pedidos por minuto' })
      return json(res, 200, { error: 'cupo', texto: ERRORES.cupo })
    }
    try {
      const { texto, modelo: usado, cambio } = await charlar({
        alUso: (u) => uso.registrar(u),
        alError: (e) => uso.registrarError(e),
        clave: claveIA(),
        modelo: estado.servidor.ia.modelo,
        historial,
        contexto: {
          nombre: estado.config.nombre,
          ciudad: estado.config.ciudad,
          ahora: new Date(),
          sentadoMin: num(c.sentadoMin, 0, 1440, 0),
          memoria: memoria.listar().map((m) => m.texto),
        },
        ejecutar: herramientaIA,
      })
      // Si el modelo guardado ya no existe y otro respondió, queda ese para la próxima. Si fue solo porque a ese modelo se le acabó el
      // cupo, no se cambia nada: mañana vuelve a andar con el de siempre (el otro se usa solo mientras tanto).
      if (usado && usado !== estado.servidor.ia.modelo && cambio === '404') {
        estado.servidor.ia.modelo = usado
        guardar()
        console.log(`[ia] modelo cambiado a ${usado}`)
      } else if (cambio === 'cupo') console.log(`[ia] sin cupo en ${estado.servidor.ia.modelo}: respondió ${usado}`)
      return json(res, 200, { texto })
    } catch (e) {
      const tipo = e instanceof ErrorIA ? e.tipo : 'ia'
      if (!(e instanceof ErrorIA)) console.log('[ia] error:', e)
      else console.log(`[ia] ${tipo}${e.detalle ? ': ' + e.detalle : ''}`)
      const detalle = e instanceof ErrorIA ? e.detalle : undefined
      uso.registrarError({ tipo: 'chat', modelo: estado.servidor.ia.modelo, kind: tipo, detalle: detalle ?? String(e), headers: e instanceof ErrorIA ? e.headers : null })
      // Si Groq dice cuándo se vuelve a poder, se lo decimos en voz alta.
      const espera = tipo === 'cupo' ? esperaDe(detalle) : null
      const texto = espera ? `Me quedé sin cupo de la inteligencia. Probá de nuevo en unos ${espera} minutos.` : (ERRORES[tipo] ?? ERRORES.ia)
      return json(res, 200, { error: tipo, texto, detalle })
    }
  }

  if (ruta === '/api/pedidos' && req.method === 'GET') {
    // Lo consulta el agente. Con ?espera=20 la respuesta espera hasta 20 s a que haya un pedido (así contesta casi al instante
    // sin tener que consultar cada segundo).
    const espera = Math.min(25, Math.max(0, Number(url.searchParams.get('espera')) || 0))
    const lista = pedidosVigentes()
    if (lista.length > 0 || espera === 0) return json(res, 200, { pedidos: lista })
    const w = {
      res,
      timer: setTimeout(() => {
        esperandoPedidos.delete(w)
        if (!res.writableEnded) json(res, 200, { pedidos: [] })
      }, espera * 1000),
    }
    esperandoPedidos.add(w)
    res.on('close', () => {
      clearTimeout(w.timer)
      esperandoPedidos.delete(w)
    })
    return
  }

  if (ruta === '/api/pedido' && req.method === 'POST') {
    // Lo manda la cara (por localhost): { "impresora": "H2C" } pide una foto; { "impresora": "H2C", "cancelar": true } la cancela.
    if (!String(req.headers['content-type']).includes('application/json')) return json(res, 415, { error: 'usá application/json' })
    try {
      const c = JSON.parse(await leerCuerpo(req))
      const nombre = String(c.impresora ?? '').trim().slice(0, 40)
      const clave = claveImpresora(nombre)
      if (c.cancelar === true) {
        pedidos.delete(clave)
        return json(res, 200, { ok: true })
      }
      pedidos.set(clave, { id: randomBytes(6).toString('hex'), nombre, clave, hasta: Date.now() + PEDIDO_VIDA_MS })
      despertarEsperando()
      return json(res, 200, { ok: true, clave, esperando: esperandoPedidos.size })
    } catch {
      return json(res, 400, { error: 'JSON inválido' })
    }
  }

  if (ruta === '/api/foto') {
    if (req.method === 'GET') {
      // La pide el celu (por localhost) para mostrarla en el panel.
      const f = fotos.get(claveImpresora(url.searchParams.get('impresora') ?? ''))
      if (!f) return json(res, 404, { error: 'no hay foto' })
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store', 'content-length': f.buf.length })
      return res.end(f.buf)
    }
    if (req.method === 'POST') {
      // La manda el agente de las impresoras: el JPEG tal cual en el cuerpo. La impresora va en ?impresora=H2C
      // (o en el encabezado X-Impresora).
      if (!String(req.headers['content-type']).includes('image/jpeg')) return json(res, 415, { error: 'usá Content-Type: image/jpeg' })
      let buf
      try {
        buf = await leerBinario(req, FOTO_MAX_BYTES)
      } catch {
        res.setHeader('connection', 'close')
        return json(res, 413, { error: 'la foto supera los 2 MB' })
      }
      if (!esJpeg(buf)) return json(res, 400, { error: 'no es un JPEG válido' })
      const nombre = String(url.searchParams.get('impresora') ?? req.headers['x-impresora'] ?? '').trim().slice(0, 40)
      const clave = claveImpresora(nombre)
      fotos.delete(clave) // re-insertar la deja como la más reciente
      fotos.set(clave, { ts: Date.now(), nombre, buf })
      while (fotos.size > FOTOS_MAX) fotos.delete(fotos.keys().next().value)
      pedidos.delete(clave) // llegó la foto que se había pedido: el agente no tiene que mandarla de nuevo
      emitir('foto', { impresora: clave, nombre, ts: Date.now() })
      return json(res, 200, { ok: true, impresora: clave, bytes: buf.length })
    }
  }

  if (ruta === '/api/ciudad' || ruta === '/api/clima') {
    const r = await (ruta === '/api/ciudad' ? pedirCiudad : pedirClima)(new Request('http://local' + req.url))
    res.writeHead(r.status, { 'content-type': 'application/json' })
    return res.end(await r.text())
  }

  if (ruta.startsWith('/api/')) return json(res, 404, { error: 'no existe' })

  // Archivos de la web (dist/)
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'método no permitido' })
  let rel = decodeURIComponent(ruta)
  if (rel.endsWith('/')) rel += 'index.html'
  const archivo = normalize(join(WEB, rel))
  if (archivo !== WEB && !archivo.startsWith(WEB + sep)) return json(res, 403, { error: 'ruta no permitida' })
  if (!existsSync(WEB)) {
    res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' })
    return res.end('Falta compilar la web: corré "npm run build" (o "npm run pc").')
  }
  const final = existsSync(archivo) && !archivo.endsWith(sep) ? archivo : join(WEB, 'index.html')
  res.writeHead(200, {
    'content-type': MIME[extname(final)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  })
  res.end(readFileSync(final))
}

const servidorHttp = http.createServer((req, res) => {
  manejar(req, res).catch((e) => {
    console.log('[http] error:', e)
    if (!res.headersSent) json(res, 500, { error: 'error interno' })
  })
})

servidorHttp.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`El puerto ${PUERTO} ya está en uso. Cambialo en ${ARCHIVO} (servidor.puerto) o con NOOBY_PUERTO.`)
  } else console.error(e)
  process.exit(1)
})

let tareasIniciadas = false
function escuchar() {
  servidorHttp.listen(PUERTO, estado.servidor.escuchar, () => {
    const lan = !soloLocal()
    console.log(`Nooby ${VERSION} en http://127.0.0.1:${PUERTO}  (panel: /#/panel)${lan ? '  [acceso desde la red ACTIVADO, con token]' : ''}`)
    console.log(`Config: ${ARCHIVO}`)
    if (tareasIniciadas) return
    tareasIniciadas = true
    void cicloAdb()
    setInterval(() => void cicloAdb(), 4000)
    void puenteNtfy()
    vigilarActividadPc()
    setInterval(revisarAgenda, 1000)
    setInterval(revisarTareas, 20_000)
    revisarTareas()
  })
}

/** Cambia entre "solo esta PC" y "también la red" sin matar el proceso. */
function reiniciarEscucha() {
  console.log(`[red] cambiando la escucha a ${estado.servidor.escuchar}`)
  servidorHttp.close(() => escuchar())
  servidorHttp.closeAllConnections?.() // el celu y el panel se reconectan solos
}

escuchar()
