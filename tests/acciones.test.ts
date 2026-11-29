import { describe, expect, it } from 'vitest'
// @ts-ignore — módulo .mjs del servidor, sin tipos
import { ACCIONES_SISTEMA, BOTONES_DE_FABRICA, crearAcciones, TECLAS, validarBotones } from '../servidor/acciones.mjs'

type Llamada = { cmd: string; args: string[]; env?: Record<string, string> }

/** Un ejecutor de mentira: anota qué se pidió y no toca la PC. */
function falsos(falla = false) {
  const llamadas: Llamada[] = []
  const lineas: string[] = []
  let lanzados = 0
  const ejecutarArchivo = (cmd: string, args: string[], op: { env?: Record<string, string> }, cb: (e: Error | null) => void) => {
    llamadas.push({ cmd, args, env: op.env })
    cb(falla ? new Error('no existe') : null)
  }
  const lanzar = () => {
    lanzados++
    return { killed: false, exitCode: null, on: () => undefined, kill: () => undefined, stdin: { write: (t: string) => lineas.push(t.trim()) } }
  }
  return { llamadas, lineas, ejecutarArchivo, lanzar, lanzados: () => lanzados }
}

describe('botones de fábrica', () => {
  it('son válidos, con IDs únicos', () => {
    const v = validarBotones(BOTONES_DE_FABRICA)
    expect(v.error).toBeUndefined()
    expect(v.botones).toHaveLength(BOTONES_DE_FABRICA.length)
    expect(new Set(v.botones.map((b: { id: string }) => b.id)).size).toBe(v.botones.length)
  })
  it('incluyen lo que pediste: impresoras, calculadora, música y los controles', () => {
    const tipos = BOTONES_DE_FABRICA.map((b: { tecla?: string; id: string }) => b.tecla ?? b.id)
    for (const x of ['impresoras', 'calc', 'spotify', 'playpause', 'siguiente', 'anterior', 'vol_mas', 'vol_menos', 'suspender', 'apagar']) expect(tipos).toContain(x)
  })
})

describe('validarBotones', () => {
  const ok = { tipo: 'abrir', nombre: 'Bloc', icono: '📝', destino: 'notepad.exe' }
  it('acepta uno bien armado y le genera ID', () => {
    const v = validarBotones([ok])
    expect(v.botones[0]).toMatchObject({ tipo: 'abrir', nombre: 'Bloc', destino: 'notepad.exe' })
    expect(v.botones[0].id).toMatch(/^b[0-9a-f]{6}$/)
  })
  it('conserva el ID si es válido y arregla los repetidos', () => {
    const v = validarBotones([{ ...ok, id: 'uno' }, { ...ok, id: 'uno' }])
    expect(v.botones[0].id).toBe('uno')
    expect(v.botones[1].id).not.toBe('uno')
  })
  it('rechaza tipos y valores inválidos', () => {
    expect(validarBotones([{ ...ok, tipo: 'raro' }]).error).toMatch(/tipo desconocido/)
    expect(validarBotones([{ ...ok, nombre: '  ' }]).error).toMatch(/nombre/)
    expect(validarBotones([{ ...ok, destino: '' }]).error).toMatch(/destino/)
    expect(validarBotones([{ ...ok, destino: 'a"b' }]).error).toMatch(/destino/)
    expect(validarBotones([{ ...ok, destino: 'a\nb' }]).error).toMatch(/destino/)
    expect(validarBotones([{ tipo: 'medio', nombre: 'x', tecla: 'borrar_todo' }]).error).toMatch(/tecla/)
    expect(validarBotones([{ tipo: 'sistema', nombre: 'x', accion: 'formatear' }]).error).toMatch(/acción/)
    expect(validarBotones([{ tipo: 'temporizador', nombre: 'x', minutos: 0 }]).error).toMatch(/minutos/)
    expect(validarBotones([{ tipo: 'temporizador', nombre: 'x', minutos: 9999 }]).error).toMatch(/minutos/)
    expect(validarBotones('no es lista').error).toBeDefined()
    expect(validarBotones([null]).error).toBeDefined()
  })
  it('hay un tope de botones y los campos de más se descartan', () => {
    expect(validarBotones(Array.from({ length: 41 }, () => ok)).error).toMatch(/demasiados/)
    const v = validarBotones([{ ...ok, comando: 'del /s /q c:\\', extra: 1 }])
    expect(v.botones[0].comando).toBeUndefined()
    expect(v.botones[0].extra).toBeUndefined()
  })
  it('recorta nombre e ícono largos', () => {
    const v = validarBotones([{ ...ok, nombre: 'x'.repeat(80), icono: 'y'.repeat(40) }])
    expect(v.botones[0].nombre.length).toBe(24)
    expect(v.botones[0].icono.length).toBe(8)
  })
})

describe('crearAcciones', () => {
  it('abre una app con Start-Process y pasa el destino por una variable de entorno (no por la línea de comandos)', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    const r = await a.ejecutar({ tipo: 'abrir', destino: 'calc.exe' })
    expect(r.ok).toBe(true)
    expect(f.llamadas[0].cmd).toBe('powershell.exe')
    expect(f.llamadas[0].args.join(' ')).toContain('Start-Process -FilePath $env:NOOBY_DESTINO')
    expect(f.llamadas[0].args.join(' ')).not.toContain('calc.exe')
    expect(f.llamadas[0].env?.NOOBY_DESTINO).toBe('calc.exe')
  })

  it('un destino con símbolos de comando no se interpreta: viaja tal cual en el entorno', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    await a.ejecutar({ tipo: 'abrir', destino: 'https://sitio.com/?a=1&b=2 & calc.exe' })
    expect(f.llamadas[0].args.join(' ')).not.toContain('sitio.com')
    expect(f.llamadas[0].env?.NOOBY_DESTINO).toContain('& calc.exe')
  })

  it('si no se puede abrir, lo dice', async () => {
    const f = falsos(true)
    const r = await crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar }).ejecutar({ tipo: 'abrir', destino: 'no-existe.exe' })
    expect(r.ok).toBe(false)
    expect(r.error).toMatch(/no se pudo/)
  })

  it('las teclas multimedia van por un PowerShell que queda abierto (se lanza una sola vez)', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    await a.ejecutar({ tipo: 'medio', tecla: 'playpause' })
    await a.ejecutar({ tipo: 'medio', tecla: 'vol_mas' })
    await a.ejecutar({ tipo: 'medio', tecla: 'siguiente' })
    expect(f.lineas).toEqual([`tecla ${TECLAS.playpause}`, `tecla ${TECLAS.vol_mas}`, `tecla ${TECLAS.siguiente}`])
    expect(f.lanzados()).toBe(1)
  })

  it('bloquear y apagar pantalla no piden confirmar', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect((await a.ejecutar({ tipo: 'sistema', accion: 'bloquear' })).ok).toBe(true)
    expect(f.llamadas[0]).toMatchObject({ cmd: 'rundll32.exe', args: ['user32.dll,LockWorkStation'] })
    expect((await a.ejecutar({ tipo: 'sistema', accion: 'pantalla_off' })).ok).toBe(true)
    expect(f.lineas).toContain('pantalla_off')
  })

  it('suspender y apagar NO se ejecutan sin confirmación', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    for (const accion of ['suspender', 'apagar']) {
      const r = await a.ejecutar({ tipo: 'sistema', accion })
      expect(r).toMatchObject({ ok: false, confirmar: true })
    }
    expect(f.llamadas).toHaveLength(0)
    expect(f.lineas).toHaveLength(0)
    expect(f.lanzados()).toBe(0)
  })

  it('con confirmación sí: suspende y apaga con 15 segundos de aviso', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect((await a.ejecutar({ tipo: 'sistema', accion: 'suspender' }, { confirmado: true })).ok).toBe(true)
    expect(f.lineas).toContain('suspender')
    expect((await a.ejecutar({ tipo: 'sistema', accion: 'apagar' }, { confirmado: true })).ok).toBe(true)
    expect(f.llamadas.at(-1)).toMatchObject({ cmd: 'shutdown.exe' })
    expect(f.llamadas.at(-1)?.args.slice(0, 3)).toEqual(['/s', '/t', '15'])
  })

  it('fuera de Windows no hace nada', async () => {
    const f = falsos()
    const r = await crearAcciones({ plataforma: 'linux', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar }).ejecutar({ tipo: 'medio', tecla: 'playpause' })
    expect(r.ok).toBe(false)
    expect(f.llamadas).toHaveLength(0)
  })

  it('los botones que resuelve el celu no hacen nada en la PC', async () => {
    const f = falsos()
    const r = await crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar }).ejecutar({ tipo: 'impresoras' })
    expect(r.ok).toBe(false)
    expect(f.llamadas).toHaveLength(0)
  })

  it('las acciones de sistema conocidas son exactamente cuatro', () => {
    expect(ACCIONES_SISTEMA).toEqual(['bloquear', 'pantalla_off', 'suspender', 'apagar'])
  })
})
