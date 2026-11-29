// Tareas con horario: una frase que Nooby dice a cierta hora ("a las 9 pedir filamento", "los viernes a las 17 limpiar el taller").
// Se guardan en ~/.nooby/tareas.json y el servidor las dispara solo (como un recordatorio, así llegan aunque el celu estuviera apagado).
// Sin dependencias y sin tocar la red: se prueba con una carpeta temporal.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { dirname } from 'node:path'

const MAX_TAREAS = 60
/** Si la PC estaba apagada a esa hora, la tarea todavía suena hasta 6 horas después (el mismo día). */
const VENTANA_MIN = 360

const claveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const minutosDe = (h) => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(h ?? '').trim())
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** Valida la lista que viene de afuera (el panel). */
export function limpiarTareas(crudo) {
  if (!Array.isArray(crudo)) return []
  const usados = new Set()
  const salida = []
  for (const t of crudo.slice(0, MAX_TAREAS)) {
    if (typeof t !== 'object' || t === null) continue
    const texto = typeof t.texto === 'string' ? t.texto.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
    const m = minutosDe(t.hora)
    if (!texto || m === null) continue
    let id = typeof t.id === 'string' && /^[a-z0-9_-]{1,24}$/.test(t.id) ? t.id : ''
    if (!id || usados.has(id)) id = 't' + randomBytes(3).toString('hex')
    usados.add(id)
    const dias = Array.isArray(t.dias) ? [...new Set(t.dias.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []
    salida.push({
      id,
      texto,
      hora: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
      dias: dias.length === 7 ? [] : dias, // [] = todos los días
      activa: t.activa !== false,
      ultima: typeof t.ultima === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.ultima) ? t.ultima : null,
    })
  }
  return salida
}

/** ¿Hay que decirla ahora? Activa, toca hoy, todavía no sonó hoy y ya pasó la hora (hasta 6 horas). */
export function debeSonar(t, ahora) {
  if (!t.activa) return false
  if (t.dias.length > 0 && !t.dias.includes(ahora.getDay())) return false
  if (t.ultima === claveDia(ahora)) return false
  const m = minutosDe(t.hora)
  if (m === null) return false
  const actual = ahora.getHours() * 60 + ahora.getMinutes()
  return actual >= m && actual - m <= VENTANA_MIN
}

export function crearTareas(archivo, { ahora = () => new Date() } = {}) {
  let lista = []
  try {
    lista = limpiarTareas(JSON.parse(readFileSync(archivo, 'utf8')).tareas)
  } catch {
    /* sin archivo: no hay tareas */
  }
  const guardar = () => {
    try {
      if (!existsSync(dirname(archivo))) mkdirSync(dirname(archivo), { recursive: true })
      writeFileSync(archivo, JSON.stringify({ tareas: lista }, null, 2))
    } catch {
      /* sin disco: sigue en memoria */
    }
  }
  return {
    ver: () => lista,
    /** Reemplaza la lista. Una tarea que cambió de hora o de días vuelve a estar pendiente para hoy. */
    guardar(crudo) {
      const nueva = limpiarTareas(crudo)
      for (const t of nueva) {
        const vieja = lista.find((x) => x.id === t.id)
        if (vieja && (vieja.hora !== t.hora || vieja.dias.join() !== t.dias.join() || vieja.texto !== t.texto)) t.ultima = null
        else if (vieja && !t.ultima) t.ultima = vieja.ultima
      }
      lista = nueva
      guardar()
      return lista
    },
    /** Las que hay que decir ahora; las marca como dichas hoy para que no se repitan. */
    vencidas() {
      const d = ahora()
      const hoy = claveDia(d)
      const salen = lista.filter((t) => debeSonar(t, d))
      for (const t of salen) t.ultima = hoy
      if (salen.length > 0) guardar()
      return salen
    },
    buscar: (id) => lista.find((t) => t.id === id) ?? null,
  }
}
