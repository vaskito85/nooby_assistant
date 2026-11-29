// @ts-ignore — módulos de node (el proyecto no trae @types/node)
import { mkdtempSync, rmSync } from 'node:fs'
// @ts-ignore
import { tmpdir } from 'node:os'
// @ts-ignore
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
// @ts-ignore — módulo .mjs del servidor, sin tipos
import { crearTareas, debeSonar, limpiarTareas } from '../servidor/tareas.mjs'

let carpeta = ''
beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'nooby-tareas-'))
})
afterEach(() => rmSync(carpeta, { recursive: true, force: true }))

// 29/11/2026 es domingo
const a = (h: number, m = 0, dia = 29) => new Date(2026, 10, dia, h, m)
const tarea = (extra = {}) => ({ id: 't1', texto: 'pedir filamento', hora: '09:00', dias: [], activa: true, ultima: null, ...extra })

describe('limpiarTareas', () => {
  it('normaliza la hora, ordena los días y usa [] para "todos los días"', () => {
    const [t] = limpiarTareas([{ texto: '  pedir   filamento ', hora: '9:05', dias: [5, 1, 1, 9, 'x'] }])
    expect(t).toMatchObject({ texto: 'pedir filamento', hora: '09:05', dias: [1, 5], activa: true, ultima: null })
    expect(t.id).toMatch(/^t[0-9a-f]{6}$/)
    expect(limpiarTareas([{ texto: 'x', hora: '10:00', dias: [0, 1, 2, 3, 4, 5, 6] }])[0].dias).toEqual([])
  })
  it('descarta lo inválido', () => {
    expect(limpiarTareas([{ texto: '', hora: '09:00' }, { texto: 'x', hora: '25:00' }, { texto: 'x' }, null, 5])).toEqual([])
    expect(limpiarTareas('no es lista')).toEqual([])
  })
  it('arregla IDs repetidos, recorta textos largos y respeta el tope', () => {
    const l = limpiarTareas([{ id: 'a', texto: 'x', hora: '10:00' }, { id: 'a', texto: 'y', hora: '11:00' }])
    expect(l[0].id).toBe('a')
    expect(l[1].id).not.toBe('a')
    expect(limpiarTareas([{ texto: 'z'.repeat(300), hora: '10:00' }])[0].texto.length).toBe(120)
    expect(limpiarTareas(Array.from({ length: 80 }, () => ({ texto: 'x', hora: '10:00' })))).toHaveLength(60)
  })
})

describe('debeSonar', () => {
  it('suena a partir de su hora y no antes', () => {
    expect(debeSonar(tarea(), a(8, 59))).toBe(false)
    expect(debeSonar(tarea(), a(9, 0))).toBe(true)
    expect(debeSonar(tarea(), a(9, 30))).toBe(true)
  })
  it('no suena si ya sonó hoy, pero sí mañana', () => {
    expect(debeSonar(tarea({ ultima: '2026-11-29' }), a(10))).toBe(false)
    expect(debeSonar(tarea({ ultima: '2026-11-28' }), a(10))).toBe(true)
  })
  it('si la PC estaba apagada, todavía suena hasta 6 horas después; más tarde ya no', () => {
    expect(debeSonar(tarea(), a(15, 0))).toBe(true)
    expect(debeSonar(tarea(), a(15, 1))).toBe(false)
  })
  it('respeta los días de la semana', () => {
    const lunes = tarea({ dias: [1] })
    expect(debeSonar(lunes, a(10, 0, 29))).toBe(false) // domingo
    expect(debeSonar(lunes, a(10, 0, 30))).toBe(true) // lunes
    expect(debeSonar(tarea({ dias: [0] }), a(10, 0, 29))).toBe(true)
  })
  it('una tarea apagada nunca suena', () => {
    expect(debeSonar(tarea({ activa: false }), a(10))).toBe(false)
  })
})

describe('crearTareas', () => {
  const nueva = (hora: () => Date) => crearTareas(join(carpeta, 'tareas.json'), { ahora: hora })

  it('dispara una vez por día y se acuerda aunque se reinicie el servidor', () => {
    let ahora = a(9, 5)
    const t = nueva(() => ahora)
    t.guardar([tarea()])
    expect(t.vencidas()).toHaveLength(1)
    expect(t.vencidas()).toHaveLength(0)
    expect(nueva(() => ahora).vencidas()).toHaveLength(0) // otro arranque, mismo día
    ahora = a(9, 5, 30)
    expect(nueva(() => ahora).vencidas()).toHaveLength(1) // al día siguiente vuelve
  })

  it('si cambiás la hora de una tarea que ya sonó hoy, vuelve a estar pendiente', () => {
    const ahora = a(10, 0)
    const t = nueva(() => ahora)
    t.guardar([tarea({ hora: '09:00' })])
    expect(t.vencidas()).toHaveLength(1)
    t.guardar([tarea({ hora: '09:30' })])
    expect(t.vencidas()).toHaveLength(1)
  })

  it('guardar sin cambios no vuelve a disparar una que ya sonó', () => {
    const ahora = a(10, 0)
    const t = nueva(() => ahora)
    t.guardar([tarea()])
    t.vencidas()
    t.guardar([tarea()]) // el panel manda la lista de nuevo, sin "ultima"
    expect(t.vencidas()).toHaveLength(0)
  })

  it('busca por ID', () => {
    const t = nueva(() => a(8))
    t.guardar([tarea({ id: 'x1' })])
    expect(t.buscar('x1')?.texto).toBe('pedir filamento')
    expect(t.buscar('nada')).toBeNull()
  })
})
