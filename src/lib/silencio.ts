// Silencio nocturno: en ese horario los avisos se ven en la pantalla pero no suenan ni hablan (los temporizadores, recordatorios y tareas
// que pediste vos siguen sonando). Puro, para probarlo.

/** "23:30" → minutos desde la medianoche (1410). null si no es una hora válida. */
export function minutosDeHora(h: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(h.trim())
  if (!m) return null
  const hh = Number(m[1])
  const mm = Number(m[2])
  return hh <= 23 && mm <= 59 ? hh * 60 + mm : null
}

/** ¿Estamos dentro del horario de silencio? Vale aunque cruce la medianoche (23:00 a 07:00). Si las horas no sirven o son iguales, nunca. */
export function enSilencio(ahora: Date, desde: string, hasta: string): boolean {
  const d = minutosDeHora(desde)
  const h = minutosDeHora(hasta)
  if (d === null || h === null || d === h) return false
  const m = ahora.getHours() * 60 + ahora.getMinutes()
  return d < h ? m >= d && m < h : m >= d || m < h
}

/** Valida una hora "HH:MM" que viene de afuera; si no sirve devuelve la de respaldo. */
export function horaValida(v: unknown, respaldo: string): string {
  if (typeof v !== 'string') return respaldo
  const m = minutosDeHora(v)
  return m === null ? respaldo : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
