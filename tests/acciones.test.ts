import { describe, expect, it } from 'vitest'
// @ts-ignore — módulo .mjs del servidor, sin tipos
import { ACCIONES_SISTEMA, BOTONES_DE_FABRICA, buscarBoton, crearAcciones, TECLAS, validarBotones } from '../servidor/acciones.mjs'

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
  let alDato: ((d: string) => void) | null = null
  let respuestaMusica = '{"estado":"playing","titulo":"Canción","artista":"Artista","app":"Spotify"}'
  const lanzar = () => {
    lanzados++
    return {
      killed: false,
      exitCode: null,
      on: () => undefined,
      kill: () => undefined,
      stdout: { setEncoding: () => undefined, on: (_e: string, f: (d: string) => void) => (alDato = f) },
      stdin: {
        write: (t: string) => {
          lineas.push(t.trim())
          if (t.trim() === 'musica') setTimeout(() => alDato?.(respuestaMusica + '\n'), 0)
        },
      },
    }
  }
  return { llamadas, lineas, ejecutarArchivo, lanzar, lanzados: () => lanzados, responderMusica: (j: string) => (respuestaMusica = j) }
}

describe('botones de fábrica', () => {
  it('son válidos, con IDs únicos en todo el tablero (también los de adentro de los submenús)', () => {
    const v = validarBotones(BOTONES_DE_FABRICA)
    expect(v.error).toBeUndefined()
    expect(v.botones).toHaveLength(BOTONES_DE_FABRICA.length)
    const todos = v.botones.flatMap((b: { id: string; hijos?: { id: string }[] }) => [b.id, ...(b.hijos ?? []).map((h) => h.id)])
    expect(new Set(todos).size).toBe(todos.length)
  })
  it('incluyen lo que pediste: impresoras, calculadora, clima y los submenús de Spotify y Controles PC', () => {
    const ids = BOTONES_DE_FABRICA.map((b: { id: string }) => b.id)
    for (const x of ['impresoras', 'levante', 'calc', 'spotify', 'clima', 'controles']) expect(ids).toContain(x)
    const spotify = BOTONES_DE_FABRICA.find((b: { id: string }) => b.id === 'spotify')
    expect(spotify.tipo).toBe('submenu')
    expect(spotify.destino).toBe('spotify:')
    expect(spotify.hijos.map((h: { tecla: string }) => h.tecla)).toEqual(['anterior', 'playpause', 'siguiente'])
  })
  it('el sonido y los controles de la PC están en el submenú Controles PC, no sueltos', () => {
    const sueltos = BOTONES_DE_FABRICA.filter((b: { tipo: string }) => b.tipo === 'sistema' || b.tipo === 'medio')
    expect(sueltos).toHaveLength(0)
    const pc = BOTONES_DE_FABRICA.find((b: { id: string }) => b.id === 'controles')
    expect(pc.tipo).toBe('submenu')
    expect(pc.nombre).toBe('Controles PC')
    expect(pc.destino).toBeUndefined() // entrar no abre ninguna app
    const claves = pc.hijos.map((h: { tecla?: string; accion?: string }) => h.tecla ?? h.accion)
    expect(claves).toEqual(['vol_menos', 'vol_mas', 'silencio', 'bloquear', 'pantalla_off', 'suspender', 'apagar'])
  })
  it('los controles de música ya no están sueltos: viven en el submenú', () => {
    expect(BOTONES_DE_FABRICA.filter((b: { tipo: string }) => b.tipo === 'medio')).toHaveLength(0)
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
    expect(v.botones[0].icono.length).toBe(12)
  })
  it('el submenú Impresoras de fábrica trae estado, fotos y los resúmenes, con el ícono de impresora 3D', () => {
    const imp = BOTONES_DE_FABRICA.find((b: { id: string }) => b.id === 'impresoras')
    expect(imp.tipo).toBe('submenu')
    expect(imp.icono).toBe('svg:imp3d')
    expect(imp.hijos.map((h: { tipo: string }) => h.tipo)).toEqual(['impresoras', 'fotos', 'impresoras', 'impresoras'])
    const v = validarBotones([imp])
    expect(v.error).toBeUndefined()
    expect(v.botones[0].icono).toBe('svg:imp3d')
  })
  it('valida el filtro de impresoras y la impresora de un botón de foto', () => {
    expect(validarBotones([{ tipo: 'impresoras', nombre: 'Solo imprimiendo', icono: 'x', filtro: 'imprimiendo' }]).botones[0].filtro).toBe('imprimiendo')
    expect(validarBotones([{ tipo: 'impresoras', nombre: 'Raro', icono: 'x', filtro: 'cualquiera' }]).error).toMatch(/filtro/)
    expect(validarBotones([{ tipo: 'foto', nombre: 'H2C', icono: '📷', impresora: 'H2C' }]).botones[0].impresora).toBe('H2C')
    expect(validarBotones([{ tipo: 'foto', nombre: 'Sin', icono: '📷' }]).error).toMatch(/impresora/)
    expect(validarBotones([{ tipo: 'fotos', nombre: 'Fotos', icono: '📷' }]).botones[0].tipo).toBe('fotos')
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

describe('submenús', () => {
  const sub = { tipo: 'submenu', nombre: 'Música', icono: '🎵', destino: 'spotify:', hijos: [{ tipo: 'medio', nombre: 'Play', tecla: 'playpause' }] }

  it('validan sus botones de adentro y les generan ID', () => {
    const v = validarBotones([sub])
    expect(v.error).toBeUndefined()
    expect(v.botones[0].hijos[0]).toMatchObject({ tipo: 'medio', tecla: 'playpause' })
    expect(v.botones[0].hijos[0].id).toMatch(/^b[0-9a-f]{6}$/)
    expect(v.botones[0].destino).toBe('spotify:')
  })
  it('el destino es opcional', () => {
    const { destino: _d, ...sinDestino } = sub
    expect(validarBotones([sinDestino]).botones[0].destino).toBeUndefined()
  })
  it('un submenú no puede tener otro adentro, ni hijos inválidos, ni demasiados', () => {
    expect(validarBotones([{ ...sub, hijos: [sub] }]).error).toMatch(/dentro de otro/)
    expect(validarBotones([{ ...sub, hijos: [{ tipo: 'medio', nombre: 'x', tecla: 'rara' }] }]).error).toMatch(/tecla/)
    expect(validarBotones([{ ...sub, hijos: 'no' }]).error).toMatch(/necesita sus botones/)
    expect(validarBotones([{ ...sub, hijos: Array.from({ length: 17 }, () => ({ tipo: 'medio', nombre: 'x', tecla: 'playpause' })) }]).error).toMatch(/demasiados/)
    expect(validarBotones([{ ...sub, destino: 'a"b' }]).error).toMatch(/destino/)
  })
  it('un ID repetido entre un submenú y un botón de afuera se arregla', () => {
    const v = validarBotones([{ ...sub, id: 'a', hijos: [{ id: 'dup', tipo: 'medio', nombre: 'x', tecla: 'playpause' }] }, { id: 'dup', tipo: 'clima', nombre: 'Clima' }])
    expect(v.botones[1].id).not.toBe(v.botones[0].hijos[0].id)
  })
  it('buscarBoton encuentra por ID también adentro de los submenús', () => {
    const v = validarBotones([{ ...sub, id: 'musica', hijos: [{ id: 'pp', tipo: 'medio', nombre: 'Play', tecla: 'playpause' }] }])
    expect(buscarBoton(v.botones, 'musica').nombre).toBe('Música')
    expect(buscarBoton(v.botones, 'pp').tecla).toBe('playpause')
    expect(buscarBoton(v.botones, 'zzz')).toBeNull()
  })
  it('entrar a un submenú abre su app; sin destino no hace nada', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect((await a.ejecutar({ tipo: 'submenu', destino: 'spotify:' })).ok).toBe(true)
    expect(f.llamadas[0].env?.NOOBY_DESTINO).toBe('spotify:')
    expect((await a.ejecutar({ tipo: 'submenu' })).ok).toBe(true)
    expect(f.llamadas).toHaveLength(1)
  })
})

describe('música (lo que suena en la PC)', () => {
  it('lee el estado, título y artista', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect(await a.musica()).toEqual({ estado: 'playing', titulo: 'Canción', artista: 'Artista', app: 'Spotify' })
    expect(f.lineas).toContain('musica')
  })
  it('reutiliza el mismo PowerShell', async () => {
    const f = falsos()
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    await a.musica()
    await a.musica()
    expect(f.lanzados()).toBe(1)
  })
  it('una respuesta rota o fuera de Windows da "ninguna" y no tira error', async () => {
    const f = falsos()
    f.responderMusica('esto no es json')
    const a = crearAcciones({ plataforma: 'win32', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect((await a.musica()).estado).toBe('ninguna')
    const b = crearAcciones({ plataforma: 'linux', ejecutarArchivo: f.ejecutarArchivo, lanzar: f.lanzar })
    expect((await b.musica()).estado).toBe('ninguna')
  })
})

describe('escenas', () => {
  const escena = { tipo: 'escena', nombre: 'A trabajar', icono: '💼', pasos: [{ tipo: 'decir', texto: 'Dale' }, { tipo: 'temporizador', minutos: 25 }] }

  it('de fábrica hay dos y son válidas', () => {
    const ids = BOTONES_DE_FABRICA.filter((b: { tipo: string }) => b.tipo === 'escena').map((b: { id: string }) => b.id)
    expect(ids).toEqual(['trabajar', 'fin'])
    expect(validarBotones(BOTONES_DE_FABRICA).error).toBeUndefined()
  })
  it('validan sus pasos', () => {
    const v = validarBotones([escena])
    expect(v.error).toBeUndefined()
    expect(v.botones[0].pasos).toEqual([{ tipo: 'decir', texto: 'Dale' }, { tipo: 'temporizador', minutos: 25 }])
  })
  it('aceptan abrir, tocar una tecla, bloquear y apagar la pantalla', () => {
    const v = validarBotones([{ ...escena, pasos: [{ tipo: 'abrir', destino: 'calc.exe' }, { tipo: 'medio', tecla: 'playpause' }, { tipo: 'sistema', accion: 'bloquear' }, { tipo: 'sistema', accion: 'pantalla_off' }] }])
    expect(v.error).toBeUndefined()
    expect(v.botones[0].pasos).toHaveLength(4)
  })
  it('una escena NO puede suspender ni apagar la PC (eso solo con su botón, que pide confirmar)', () => {
    for (const accion of ['suspender', 'apagar']) {
      expect(validarBotones([{ ...escena, pasos: [{ tipo: 'sistema', accion }] }]).error).toMatch(/no puede suspender ni apagar/)
    }
  })
  it('rechaza pasos inválidos, vacíos o demasiados', () => {
    expect(validarBotones([{ ...escena, pasos: [] }]).error).toMatch(/al menos un paso/)
    expect(validarBotones([{ ...escena, pasos: 'no' }]).error).toMatch(/al menos un paso/)
    expect(validarBotones([{ ...escena, pasos: [{ tipo: 'borrar_todo' }] }]).error).toMatch(/paso inválido/)
    expect(validarBotones([{ ...escena, pasos: [{ tipo: 'decir', texto: '  ' }] }]).error).toMatch(/falta la frase/)
    expect(validarBotones([{ ...escena, pasos: [{ tipo: 'temporizador', minutos: 0 }] }]).error).toMatch(/minutos/)
    expect(validarBotones([{ ...escena, pasos: [{ tipo: 'abrir', destino: 'a"b' }] }]).error).toMatch(/destino/)
    expect(validarBotones([{ ...escena, pasos: Array.from({ length: 13 }, () => ({ tipo: 'decir', texto: 'x' })) }]).error).toMatch(/demasiados/)
  })
  it('no se puede poner una escena dentro de un submenú', () => {
    expect(validarBotones([{ tipo: 'submenu', nombre: 'Menú', hijos: [escena] }]).error).toMatch(/dentro de un submenú/)
  })
})
