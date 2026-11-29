import { describe, expect, it } from 'vitest'
import { ESCENAS_DESCANSO, elegirEscenaDescanso, escenaDelClima, NOMBRES_ESCENAS, type EscenaNooby } from '../src/lib/escenasNooby'

describe('escenaDelClima', () => {
  it('más de 30 grados: en la playa; hasta 30: paseando', () => {
    expect(escenaDelClima(35, 0)).toBe('playa')
    expect(escenaDelClima(30.1, 2)).toBe('playa')
    expect(escenaDelClima(30, 0)).toBe('paseo')
    expect(escenaDelClima(12, 3)).toBe('paseo')
    expect(escenaDelClima(-2, 71)).toBe('paseo') // nieve: pasea
  })
  it('si llueve, con paraguas (sin importar la temperatura)', () => {
    for (const codigo of [51, 55, 61, 65, 80, 82, 95, 99]) {
      expect(escenaDelClima(20, codigo), String(codigo)).toBe('paraguas')
      expect(escenaDelClima(34, codigo), String(codigo)).toBe('paraguas')
    }
  })
  it('la niebla y las nubes no cuentan como lluvia', () => {
    expect(escenaDelClima(33, 45)).toBe('playa')
    expect(escenaDelClima(33, 3)).toBe('playa')
  })
})

describe('elegirEscenaDescanso', () => {
  it('de noche duerme, siempre', () => {
    for (const azar of [0, 0.5, 0.99]) expect(elegirEscenaDescanso({ noche: true, azar: () => azar })).toBe('dormir')
  })
  it('de día elige entre las del descanso y nunca duerme', () => {
    for (const azar of [0, 0.3, 0.6, 0.99]) {
      const e = elegirEscenaDescanso({ noche: false, azar: () => azar })
      expect(ESCENAS_DESCANSO).toContain(e)
    }
  })
  it('no repite la anterior', () => {
    for (const anterior of ESCENAS_DESCANSO) {
      for (const azar of [0, 0.25, 0.5, 0.75, 0.99]) {
        expect(elegirEscenaDescanso({ noche: false, anterior, azar: () => azar })).not.toBe(anterior)
      }
    }
  })
  it('con el clima conocido a veces toca la escena del clima', () => {
    const vistas = new Set<EscenaNooby>()
    for (const azar of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) vistas.add(elegirEscenaDescanso({ noche: false, clima: { temp: 20, codigo: 61 }, azar: () => azar }))
    expect(vistas.has('paraguas')).toBe(true)
  })
  it('con una impresión en curso a veces mira la impresora; sin impresión nunca', () => {
    const vistas = new Set<EscenaNooby>()
    for (const azar of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) vistas.add(elegirEscenaDescanso({ noche: false, imprimiendo: true, azar: () => azar }))
    expect(vistas.has('impresora')).toBe(true)
    for (const azar of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) expect(elegirEscenaDescanso({ noche: false, azar: () => azar })).not.toBe('impresora')
  })
  it('con impresión en curso tampoco repite la anterior', () => {
    for (const azar of [0, 0.3, 0.6, 0.99]) expect(elegirEscenaDescanso({ noche: false, imprimiendo: true, anterior: 'impresora', azar: () => azar })).not.toBe('impresora')
  })
  it('un azar fuera de rango no rompe nada', () => {
    expect(ESCENAS_DESCANSO).toContain(elegirEscenaDescanso({ noche: false, azar: () => 1 }))
    expect(ESCENAS_DESCANSO).toContain(elegirEscenaDescanso({ noche: false, azar: () => 5 }))
  })
})

describe('nombres', () => {
  it('cada escena tiene su nombre', () => {
    for (const e of ['playa', 'paseo', 'paraguas', 'pescar', 'bici', 'soga', 'mate', 'dormir', 'baile', 'hamaca', 'leer', 'impresora'] as EscenaNooby[]) expect(NOMBRES_ESCENAS[e]).toBeTruthy()
  })
})
