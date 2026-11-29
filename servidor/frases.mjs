// Frases propias de los avisos y diccionario de pronunciación (lo que cambiaste en el panel). Se guarda en ~/.nooby/frases.json.
// Lo que no cambiaste lo pone el celu (src/lib/frases.ts). Sin dependencias.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Valida lo que viene de afuera: avisos con nombre simple, hasta 10 frases de 200 letras, hasta 100 palabras del diccionario. */
export function limpiarFrases(crudo) {
  const salida = { eventos: {}, pronunciacion: [] }
  if (typeof crudo !== 'object' || crudo === null) return salida
  if (typeof crudo.eventos === 'object' && crudo.eventos !== null) {
    for (const [k, v] of Object.entries(crudo.eventos)) {
      if (!/^[a-z_]{1,30}$/.test(k) || !Array.isArray(v)) continue
      const lista = v
        .filter((x) => typeof x === 'string')
        .map((x) => x.trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 10)
      if (lista.length > 0) salida.eventos[k] = lista
    }
  }
  if (Array.isArray(crudo.pronunciacion)) {
    for (const p of crudo.pronunciacion.slice(0, 100)) {
      if (typeof p !== 'object' || p === null) continue
      const de = typeof p.de === 'string' ? p.de.trim().slice(0, 60) : ''
      const a = typeof p.a === 'string' ? p.a.trim().slice(0, 60) : ''
      if (de) salida.pronunciacion.push({ de, a })
    }
  }
  return salida
}

export function crearFrases(archivo) {
  let datos = { eventos: {}, pronunciacion: [] }
  try {
    datos = limpiarFrases(JSON.parse(readFileSync(archivo, 'utf8')))
  } catch {
    /* sin archivo: todo de fábrica */
  }
  return {
    ver: () => datos,
    guardar(crudo) {
      datos = limpiarFrases(crudo)
      try {
        if (!existsSync(dirname(archivo))) mkdirSync(dirname(archivo), { recursive: true })
        writeFileSync(archivo, JSON.stringify(datos, null, 2))
      } catch {
        /* sin disco: queda en memoria */
      }
      return datos
    },
  }
}
