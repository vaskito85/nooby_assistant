import { describe, expect, it } from 'vitest'
import { enSilencio, horaValida, minutosDeHora } from '../src/lib/silencio'

const a = (h: number, m = 0) => new Date(2026, 10, 29, h, m)

describe('minutosDeHora', () => {
  it('lee horas válidas', () => {
    expect(minutosDeHora('00:00')).toBe(0)
    expect(minutosDeHora('7:05')).toBe(425)
    expect(minutosDeHora('23:59')).toBe(1439)
  })
  it('rechaza lo que no es una hora', () => {
    for (const x of ['', '24:00', '12:60', 'abc', '12', '12:5', '1:2:3']) expect(minutosDeHora(x), x).toBeNull()
  })
})

describe('enSilencio', () => {
  it('un horario que cruza la medianoche (23:00 a 07:00)', () => {
    expect(enSilencio(a(23, 0), '23:00', '07:00')).toBe(true)
    expect(enSilencio(a(2, 30), '23:00', '07:00')).toBe(true)
    expect(enSilencio(a(6, 59), '23:00', '07:00')).toBe(true)
    expect(enSilencio(a(7, 0), '23:00', '07:00')).toBe(false)
    expect(enSilencio(a(12, 0), '23:00', '07:00')).toBe(false)
    expect(enSilencio(a(22, 59), '23:00', '07:00')).toBe(false)
  })
  it('un horario dentro del mismo día (13:00 a 15:00)', () => {
    expect(enSilencio(a(14, 0), '13:00', '15:00')).toBe(true)
    expect(enSilencio(a(15, 0), '13:00', '15:00')).toBe(false)
    expect(enSilencio(a(12, 59), '13:00', '15:00')).toBe(false)
  })
  it('horas iguales o inválidas: nunca hay silencio', () => {
    expect(enSilencio(a(3), '23:00', '23:00')).toBe(false)
    expect(enSilencio(a(3), 'x', '07:00')).toBe(false)
    expect(enSilencio(a(3), '23:00', '')).toBe(false)
  })
})

describe('horaValida', () => {
  it('normaliza o usa el respaldo', () => {
    expect(horaValida('7:05', '23:00')).toBe('07:05')
    expect(horaValida('23:30', '07:00')).toBe('23:30')
    expect(horaValida('mal', '23:00')).toBe('23:00')
    expect(horaValida(5, '23:00')).toBe('23:00')
    expect(horaValida(undefined, '07:00')).toBe('07:00')
  })
})
