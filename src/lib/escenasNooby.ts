// Qué dibujo animado de Nooby (con cuerpo) corresponde: para el clima (playa, paseo, paraguas) y para el descanso (pescar, bicicleta,
// saltar la soga, tomar mate, dormir). Lógica pura, sin DOM.

import { escenaClima } from './escenas'

export type EscenaNooby = 'playa' | 'paseo' | 'paraguas' | 'pescar' | 'bici' | 'soga' | 'mate' | 'dormir' | 'baile'

export const NOMBRES_ESCENAS: Record<EscenaNooby, string> = {
  playa: 'En la playa',
  paseo: 'Paseando',
  paraguas: 'Con paraguas',
  pescar: 'Pescando',
  bici: 'En bicicleta',
  soga: 'Saltando la soga',
  mate: 'Tomando mate',
  dormir: 'Durmiendo',
  baile: 'Bailando',
}

/** Las que se van turnando mientras el celu descansa de día. */
export const ESCENAS_DESCANSO: EscenaNooby[] = ['pescar', 'bici', 'soga', 'mate']

/** Con más de 30 grados está en la playa; si no, pasea; y si llueve, con paraguas. */
export function escenaDelClima(temp: number, codigo: number): 'playa' | 'paseo' | 'paraguas' {
  const e = escenaClima(codigo, true)
  if (e === 'lluvia' || e === 'tormenta') return 'paraguas'
  return temp > 30 ? 'playa' : 'paseo'
}

/**
 * La escena del descanso. De noche (horario de silencio) duerme. De día se turnan las escenas, sin repetir la anterior; si se conoce el
 * clima, a veces toca la del clima (por ejemplo el paraguas si está lloviendo).
 */
export function elegirEscenaDescanso({
  noche,
  anterior,
  clima,
  azar = Math.random,
}: {
  noche: boolean
  anterior?: EscenaNooby | null
  clima?: { temp: number; codigo: number } | null
  azar?: () => number
}): EscenaNooby {
  if (noche) return 'dormir'
  const candidatas: EscenaNooby[] = [...ESCENAS_DESCANSO]
  if (clima) candidatas.push(escenaDelClima(clima.temp, clima.codigo))
  const posibles = candidatas.filter((e) => e !== anterior)
  const lista = posibles.length > 0 ? posibles : candidatas
  const i = Math.min(lista.length - 1, Math.floor(azar() * lista.length))
  return lista[i]
}
