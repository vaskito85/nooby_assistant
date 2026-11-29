import { describe, expect, it } from 'vitest'
import {
  elegirFrase,
  EVENTOS,
  EVENTOS_ORDEN,
  frasesDe,
  limpiarGuardadas,
  PRONUNCIACION_POR_DEFECTO,
  pronunciacionEfectiva,
  pronunciar,
  rellenar,
  type EventoFrase,
} from '../src/lib/frases'

describe('frases de fábrica', () => {
  it('todos los avisos tienen frases, y cada frase solo usa huecos que existen', () => {
    for (const ev of EVENTOS_ORDEN) {
      const def = EVENTOS[ev]
      expect(def.frases.length, ev).toBeGreaterThan(0)
      for (const f of def.frases) {
        for (const [, hueco] of f.matchAll(/\{(\w+)\}/g)) expect(def.variables, `${ev}: {${hueco}}`).toContain(hueco)
      }
    }
  })
  it('la lista de orden cubre todos los avisos, sin repetir', () => {
    expect(new Set(EVENTOS_ORDEN).size).toBe(EVENTOS_ORDEN.length)
    expect(EVENTOS_ORDEN.length).toBe(Object.keys(EVENTOS).length)
  })
  it('con los valores de ejemplo cada frase queda completa (sin llaves ni huecos vacíos)', () => {
    for (const ev of EVENTOS_ORDEN) {
      for (const f of EVENTOS[ev].frases) {
        const dicho = rellenar(f, EVENTOS[ev].ejemplo)
        expect(dicho, ev).not.toMatch(/[{}]/)
        expect(dicho, ev).not.toMatch(/\s{2,}|\s[.,;:!?]/)
        expect(dicho.length, ev).toBeGreaterThan(5)
      }
    }
  })
})

describe('rellenar', () => {
  it('pone los valores y limpia los espacios', () => {
    expect(rellenar('La {impresora} terminó.', { impresora: 'H2C' })).toBe('La H2C terminó.')
    expect(rellenar('{nombre}, llevás {minutos} minutos', { nombre: 'Ger', minutos: 60 })).toBe('Ger, llevás 60 minutos')
  })
  it('un hueco sin valor desaparece sin dejar un espacio antes de la puntuación', () => {
    expect(rellenar('Terminó el temporizador de {duracion}.', {})).toBe('Terminó el temporizador de.')
    expect(rellenar('Hola {nombre}!', {})).toBe('Hola!')
  })
})

describe('frasesDe y elegirFrase', () => {
  it('usa las tuyas si las cambiaste y las de fábrica si no', () => {
    expect(frasesDe('agua', null)).toEqual(EVENTOS.agua.frases)
    expect(frasesDe('agua', { eventos: { agua: ['Tomá agua, campeón.'] }, pronunciacion: [] })).toEqual(['Tomá agua, campeón.'])
    expect(frasesDe('agua', { eventos: { agua: ['  ', ''] }, pronunciacion: [] })).toEqual(EVENTOS.agua.frases) // vacías: se vuelve a la de fábrica
  })
  it('alterna entre varias sin repetir la última', () => {
    const l = ['uno', 'dos', 'tres']
    for (const azar of [0, 0.34, 0.67, 0.99]) {
      for (let ult = -1; ult < 3; ult++) {
        const r = elegirFrase(l, ult, () => azar)
        expect(r.texto).toBe(l[r.indice])
        if (ult >= 0) expect(r.indice).not.toBe(ult)
      }
    }
  })
  it('con una sola frase la repite, y con ninguna no dice nada', () => {
    expect(elegirFrase(['única'], 0).texto).toBe('única')
    expect(elegirFrase([]).texto).toBe('')
  })
})

describe('pronunciar', () => {
  it('cambia las palabras del diccionario, sin importar mayúsculas y solo palabras enteras', () => {
    expect(pronunciar('La H2C terminó y la h2c quedó libre')).toBe('La hache dos ce terminó y la hache dos ce quedó libre')
    expect(pronunciar('La A1 mini y la A1')).toBe('La a uno mini y la a uno')
    expect(pronunciar('Revisá la Neptune 4')).toBe('Revisá la neptuno cuatro')
    expect(pronunciar('PLA, PETG y ABS')).toBe('pe ele a, pe e te ge y a be ese')
  })
  it('no toca palabras que solo contienen una sigla', () => {
    expect(pronunciar('PCB y APC y A12 y LA1')).toBe('PCB y APC y A12 y LA1')
  })
  it('arregla horas, porcentajes y grados', () => {
    expect(pronunciar('A las 18:42 hay 28°C')).toBe('A las 18 y 42 hay 28 grados')
    expect(pronunciar('Son las 7:00')).toBe('Son las 7 en punto')
    expect(pronunciar('Va al 64%')).toBe('Va al 64 por ciento')
  })
  it('acepta un diccionario propio, y el más largo gana', () => {
    expect(pronunciar('Hola Ger', [{ de: 'Ger', a: 'Guer' }])).toBe('Hola Guer')
    expect(pronunciar('X1', [{ de: 'X', a: 'equis' }, { de: 'X1', a: 'equis uno' }])).toBe('equis uno')
  })
  it('un texto sin nada raro queda igual', () => {
    expect(pronunciar('Hola, ¿cómo andás?')).toBe('Hola, ¿cómo andás?')
  })
  it('los caracteres especiales del diccionario no rompen nada', () => {
    expect(pronunciar('a+b (c)', [{ de: 'a+b', a: 'suma' }, { de: '(c)', a: 'ce' }])).toBe('suma ce')
  })
})

describe('pronunciacionEfectiva', () => {
  it('suma la de fábrica y la tuya; la tuya gana si repetís', () => {
    const p = pronunciacionEfectiva({ eventos: {}, pronunciacion: [{ de: 'h2c', a: 'hache dos cé' }, { de: 'Ger', a: 'Guer' }] })
    expect(p.find((x) => x.de.toLowerCase() === 'h2c')?.a).toBe('hache dos cé')
    expect(p.filter((x) => x.de.toLowerCase() === 'h2c')).toHaveLength(1)
    expect(p.find((x) => x.de === 'Ger')?.a).toBe('Guer')
    expect(p.length).toBe(PRONUNCIACION_POR_DEFECTO.length + 1)
  })
  it('una entrada tuya con "se dice como" vacío saca la de fábrica', () => {
    const p = pronunciacionEfectiva({ eventos: {}, pronunciacion: [{ de: 'PC', a: '' }] })
    expect(p.find((x) => x.de === 'PC')).toBeUndefined()
  })
})

describe('limpiarGuardadas', () => {
  it('acepta lo válido', () => {
    const g = limpiarGuardadas({ eventos: { agua: ['  Tomá agua  '] }, pronunciacion: [{ de: 'Ger', a: 'Guer' }] })
    expect(g).toEqual({ eventos: { agua: ['Tomá agua'] }, pronunciacion: [{ de: 'Ger', a: 'Guer' }] })
  })
  it('descarta lo raro y recorta los largos', () => {
    const g = limpiarGuardadas({
      eventos: { 'MAL NOMBRE': ['x'], agua: 'no es lista', sentado: ['x'.repeat(500), '', 5], tarea: Array.from({ length: 30 }, () => 'frase') },
      pronunciacion: [null, { de: '', a: 'x' }, { de: 'y'.repeat(100), a: 'z'.repeat(100) }],
    })
    expect(g.eventos['MAL NOMBRE']).toBeUndefined()
    expect(g.eventos.agua).toBeUndefined()
    expect(g.eventos.sentado?.[0].length).toBe(200)
    expect(g.eventos.sentado).toHaveLength(1)
    expect(g.eventos.tarea).toHaveLength(10)
    expect(g.pronunciacion).toHaveLength(1)
    expect(g.pronunciacion[0].de.length).toBe(60)
  })
  it('algo que no es un objeto da vacío', () => {
    expect(limpiarGuardadas(null)).toEqual({ eventos: {}, pronunciacion: [] })
    expect(limpiarGuardadas('x')).toEqual({ eventos: {}, pronunciacion: [] })
  })
  it('los avisos conocidos se mantienen tipados', () => {
    const e: EventoFrase = 'agua'
    expect(EVENTOS[e].titulo).toBeTruthy()
  })
})
