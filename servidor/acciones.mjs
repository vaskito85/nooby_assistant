// Botones del tablero y acciones que se ejecutan en la PC. Solo corre lo que está en la lista de botones que armaste en el panel:
// el celu manda el ID de un botón y el servidor busca qué hace; nunca recibe un comando suelto. Sin dependencias.

import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'

/** Teclas multimedia de Windows (códigos de tecla virtual). */
export const TECLAS = { playpause: 179, siguiente: 176, anterior: 177, vol_mas: 175, vol_menos: 174, silencio: 173 }
export const ACCIONES_SISTEMA = ['bloquear', 'pantalla_off', 'suspender', 'apagar']
/** Estas dos piden confirmar antes (en el celu). */
export const CON_CONFIRMACION = new Set(['suspender', 'apagar'])
/** Tipos que ejecuta la PC; los demás ("impresoras", "clima", "temporizador") los resuelve el celu. Un submenú abre su app (si tiene destino). */
export const TIPOS_PC = ['abrir', 'medio', 'sistema', 'submenu', 'escena']
export const TIPOS = [...TIPOS_PC, 'impresoras', 'fotos', 'foto', 'levante', 'clima', 'temporizador']
/** Filtros del botón de impresoras: solo las que están imprimiendo, o solo las que tienen algún problema. */
export const FILTROS_IMPRESORAS = ['imprimiendo', 'problemas']

const MAX_BOTONES = 40
const MAX_HIJOS = 16
const MAX_PASOS = 12
/** Una escena puede abrir, tocar teclas, poner un temporizador, decir algo, bloquear o apagar la pantalla. Suspender y apagar solo con su botón (que pide confirmar). */
export const TIPOS_PASO = ['abrir', 'medio', 'sistema', 'temporizador', 'decir']

/** Impresoras: un submenú con el estado, las fotos (una lista que arma el celu con las impresoras que conoce) y dos resúmenes. */
const hijosImpresoras = [
  { id: 'imp_estado', tipo: 'impresoras', nombre: 'Estado', icono: '📋' },
  { id: 'imp_fotos', tipo: 'fotos', nombre: 'Fotos', icono: '📷' },
  { id: 'imp_curso', tipo: 'impresoras', nombre: 'En curso', icono: '⏳', filtro: 'imprimiendo' },
  { id: 'imp_problemas', tipo: 'impresoras', nombre: 'Problemas', icono: '⚠️', filtro: 'problemas' },
]

/** Spotify: un submenú con sus controles (se muestran en media pantalla, con Nooby bailando mientras suena). */
const hijosSpotify = [
  { id: 'sp_ant', tipo: 'medio', nombre: 'Anterior', icono: '⏮️', tecla: 'anterior' },
  { id: 'sp_pp', tipo: 'medio', nombre: 'Play / pausa', icono: '⏯️', tecla: 'playpause' },
  { id: 'sp_sig', tipo: 'medio', nombre: 'Siguiente', icono: '⏭️', tecla: 'siguiente' },
]

/** Controles PC: el sonido (volumen, silencio) y el sistema (bloquear, apagar pantalla, suspender, apagar). Suspender y apagar piden confirmar. */
const hijosControlesPc = [
  { id: 'vol_menos', tipo: 'medio', nombre: 'Volumen −', icono: '🔉', tecla: 'vol_menos' },
  { id: 'vol_mas', tipo: 'medio', nombre: 'Volumen +', icono: '🔊', tecla: 'vol_mas' },
  { id: 'silencio', tipo: 'medio', nombre: 'Silencio', icono: '🔇', tecla: 'silencio' },
  { id: 'bloquear', tipo: 'sistema', nombre: 'Bloquear PC', icono: '🔒', accion: 'bloquear' },
  { id: 'pantalla', tipo: 'sistema', nombre: 'Apagar pantalla', icono: '🖥️', accion: 'pantalla_off' },
  { id: 'suspender', tipo: 'sistema', nombre: 'Suspender', icono: '🌙', accion: 'suspender' },
  { id: 'apagar', tipo: 'sistema', nombre: 'Apagar PC', icono: '⏻', accion: 'apagar' },
]

export const BOTONES_DE_FABRICA = [
  { id: 'impresoras', tipo: 'submenu', nombre: 'Impresoras', icono: 'svg:imp3d', hijos: hijosImpresoras },
  { id: 'levante', tipo: 'levante', nombre: 'Me levanté', icono: '🚶' },
  { id: 'spotify', tipo: 'submenu', nombre: 'Spotify', icono: '🎵', destino: 'spotify:', hijos: hijosSpotify },
  {
    id: 'trabajar',
    tipo: 'escena',
    nombre: 'A trabajar',
    icono: '💼',
    pasos: [
      { tipo: 'decir', texto: 'Dale, a trabajar. Pomodoro de 25 minutos.' },
      { tipo: 'temporizador', minutos: 25 },
    ],
  },
  {
    id: 'fin',
    tipo: 'escena',
    nombre: 'Fin de jornada',
    icono: '🌇',
    pasos: [
      { tipo: 'decir', texto: 'Listo por hoy. Bloqueo la PC. Hasta mañana.' },
      { tipo: 'sistema', accion: 'bloquear' },
    ],
  },
  { id: 'calc', tipo: 'abrir', nombre: 'Calculadora', icono: '🧮', destino: 'calc.exe' },
  { id: 'clima', tipo: 'clima', nombre: 'Clima', icono: '🌦️' },
  { id: 'temp5', tipo: 'temporizador', nombre: '5 min', icono: '⏱️', minutos: 5 },
  { id: 'temp25', tipo: 'temporizador', nombre: 'Pomodoro 25', icono: '🍅', minutos: 25 },
  { id: 'controles', tipo: 'submenu', nombre: 'Controles PC', icono: '🖥️', hijos: hijosControlesPc },
]

const sinControl = (s) => !/[\u0000-\u001f\u007f]/.test(s)
const texto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** Valida el destino de "abrir": un programa, una página o una carpeta (sin comillas ni caracteres de control). */
function destinoValido(d) {
  return typeof d === 'string' && d.trim().length > 0 && d.trim().length <= 260 && sinControl(d) && !d.includes('"')
}

/** Un paso de una escena: sin nombre ni ícono (se ve en la lista del panel). */
function limpiarPaso(p) {
  if (typeof p !== 'object' || p === null || !TIPOS_PASO.includes(p.tipo)) return { error: 'paso inválido en una escena' }
  if (p.tipo === 'abrir') return destinoValido(p.destino) ? { tipo: 'abrir', destino: p.destino.trim() } : { error: 'destino inválido en un paso de escena' }
  if (p.tipo === 'medio') return p.tecla in TECLAS ? { tipo: 'medio', tecla: p.tecla } : { error: 'tecla inválida en un paso de escena' }
  if (p.tipo === 'sistema') {
    if (!ACCIONES_SISTEMA.includes(p.accion)) return { error: 'acción inválida en un paso de escena' }
    if (CON_CONFIRMACION.has(p.accion)) return { error: 'una escena no puede suspender ni apagar la PC: usá el botón, que pide confirmar' }
    return { tipo: 'sistema', accion: p.accion }
  }
  if (p.tipo === 'temporizador') {
    const minutos = Number(p.minutos)
    return Number.isInteger(minutos) && minutos >= 1 && minutos <= 600 ? { tipo: 'temporizador', minutos } : { error: 'los minutos van de 1 a 600 en un paso de escena' }
  }
  const t = texto(p.texto, 200)
  return t ? { tipo: 'decir', texto: t } : { error: 'falta la frase en un paso de escena' }
}

/** Valida un botón que viene de afuera (el panel). Devuelve el botón limpio o { error }. `anidado`: dentro de un submenú (no puede haber otro). */
function limpiarBoton(b, anidado = false) {
  if (typeof b !== 'object' || b === null) return { error: 'botón inválido' }
  if (!TIPOS.includes(b.tipo)) return { error: 'tipo desconocido: ' + String(b.tipo) }
  const nombre = texto(b.nombre, 24)
  if (!nombre) return { error: 'falta el nombre' }
  const icono = texto(b.icono, 12) || '🔘'
  const id = typeof b.id === 'string' && /^[a-z0-9_-]{1,24}$/.test(b.id) ? b.id : ''
  const base = { id, tipo: b.tipo, nombre, icono }
  if (b.tipo === 'abrir') {
    if (!destinoValido(b.destino)) return { error: 'destino inválido en "' + nombre + '"' }
    return { ...base, destino: b.destino.trim() }
  }
  if (b.tipo === 'medio') {
    if (!(b.tecla in TECLAS)) return { error: 'tecla inválida en "' + nombre + '"' }
    return { ...base, tecla: b.tecla }
  }
  if (b.tipo === 'sistema') {
    if (!ACCIONES_SISTEMA.includes(b.accion)) return { error: 'acción inválida en "' + nombre + '"' }
    return { ...base, accion: b.accion }
  }
  if (b.tipo === 'impresoras') {
    if (b.filtro != null && b.filtro !== '' && !FILTROS_IMPRESORAS.includes(b.filtro)) return { error: 'filtro inválido en "' + nombre + '"' }
    return { ...base, ...(b.filtro ? { filtro: b.filtro } : {}) }
  }
  if (b.tipo === 'foto') {
    const impresora = texto(b.impresora, 24)
    if (!impresora) return { error: 'falta el nombre de la impresora en "' + nombre + '"' }
    return { ...base, impresora }
  }
  if (b.tipo === 'temporizador') {
    const minutos = Number(b.minutos)
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > 600) return { error: 'los minutos van de 1 a 600 en "' + nombre + '"' }
    return { ...base, minutos }
  }
  if (b.tipo === 'escena') {
    if (anidado) return { error: 'no se puede poner una escena dentro de un submenú ("' + nombre + '")' }
    if (!Array.isArray(b.pasos) || b.pasos.length === 0) return { error: 'la escena "' + nombre + '" necesita al menos un paso' }
    if (b.pasos.length > MAX_PASOS) return { error: 'la escena "' + nombre + '" tiene demasiados pasos (máximo ' + MAX_PASOS + ')' }
    const pasos = []
    for (const p of b.pasos) {
      const l = limpiarPaso(p)
      if (l.error) return l
      pasos.push(l)
    }
    return { ...base, pasos }
  }
  if (b.tipo === 'submenu') {
    if (anidado) return { error: 'no se puede poner un submenú dentro de otro ("' + nombre + '")' }
    if (b.destino != null && b.destino !== '' && !destinoValido(b.destino)) return { error: 'destino inválido en "' + nombre + '"' }
    if (!Array.isArray(b.hijos)) return { error: 'el submenú "' + nombre + '" necesita sus botones' }
    if (b.hijos.length > MAX_HIJOS) return { error: 'el submenú "' + nombre + '" tiene demasiados botones (máximo ' + MAX_HIJOS + ')' }
    const hijos = []
    for (const h of b.hijos) {
      const l = limpiarBoton(h, true)
      if (l.error) return l
      hijos.push(l)
    }
    return { ...base, ...(b.destino ? { destino: b.destino.trim() } : {}), hijos }
  }
  return base
}

/** Valida la lista entera: hasta 40 botones (más los de adentro de los submenús), IDs únicos en todo el tablero (los que faltan se generan). */
export function validarBotones(lista) {
  if (!Array.isArray(lista)) return { error: 'falta la lista de botones' }
  if (lista.length > MAX_BOTONES) return { error: 'hay demasiados botones (máximo ' + MAX_BOTONES + ')' }
  const usados = new Set()
  const nuevoId = (b) => {
    if (!b.id || usados.has(b.id)) b.id = 'b' + randomBytes(3).toString('hex')
    usados.add(b.id)
  }
  const botones = []
  for (const crudo of lista) {
    const b = limpiarBoton(crudo)
    if (b.error) return { error: b.error }
    nuevoId(b)
    for (const h of b.hijos ?? []) nuevoId(h)
    botones.push(b)
  }
  return { botones }
}

/** Busca un botón por ID en todo el tablero (también adentro de los submenús). */
export function buscarBoton(botones, id) {
  for (const b of botones) {
    if (b.id === id) return b
    const h = b.hijos?.find((x) => x.id === id)
    if (h) return h
  }
  return null
}

/** Script de PowerShell que queda corriendo: recibe órdenes por la entrada estándar (una por línea): teclas, pantalla, suspender y "musica". */
const GUION_TECLAS = [
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public static class NoobyTeclas {',
  '  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);',
  '  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);',
  '}',
  '"@',
  'Add-Type -AssemblyName System.Windows.Forms',
  'Add-Type -AssemblyName System.Runtime.WindowsRuntime',
  "$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]",
  '[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]',
  '[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]',
  'function Musica {',
  '  $r = @{ estado = "ninguna"; titulo = ""; artista = ""; app = "" }',
  '  try {',
  '    $tipoM = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]',
  '    $t = $asTask.MakeGenericMethod($tipoM).Invoke($null, @($tipoM::RequestAsync()))',
  '    [void]$t.Wait(3000)',
  '    $s = $t.Result.GetCurrentSession()',
  '    if ($s) {',
  '      $r.estado = $s.GetPlaybackInfo().PlaybackStatus.ToString().ToLower()',
  '      $r.app = [string]$s.SourceAppUserModelId',
  '      $tipoP = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]',
  '      $t2 = $asTask.MakeGenericMethod($tipoP).Invoke($null, @($s.TryGetMediaPropertiesAsync()))',
  '      [void]$t2.Wait(3000)',
  '      $r.titulo = [string]$t2.Result.Title',
  '      $r.artista = [string]$t2.Result.Artist',
  '    }',
  '  } catch { }',
  '  [Console]::Out.WriteLine(($r | ConvertTo-Json -Compress))',
  '}',
  'while (($l = [Console]::In.ReadLine()) -ne $null) {',
  '  $p = $l.Trim().Split(" ")',
  '  if ($p[0] -eq "tecla") { $vk = [byte][int]$p[1]; [NoobyTeclas]::keybd_event($vk, 0, 0, [UIntPtr]::Zero); [NoobyTeclas]::keybd_event($vk, 0, 2, [UIntPtr]::Zero) }',
  '  elseif ($p[0] -eq "pantalla_off") { [void][NoobyTeclas]::SendMessage([IntPtr]0xFFFF, 0x0112, [IntPtr]0xF170, [IntPtr]2) }',
  '  elseif ($p[0] -eq "suspender") { [void][System.Windows.Forms.Application]::SetSuspendState("Suspend", $false, $false) }',
  '  elseif ($p[0] -eq "musica") { Musica }',
  '}',
].join('\n')

/**
 * El ejecutor de acciones. Se le pasan `ejecutarArchivo` y `lanzar` (por defecto los de Node) para poder probarlo sin tocar la PC.
 * ejecutar(boton, { confirmado }) → { ok: true } o { ok: false, error, confirmar? }.
 * musica() → { estado: 'playing' | 'paused' | 'stopped' | 'ninguna', titulo, artista, app } (lo que suena en Windows, vía los controles multimedia del sistema).
 */
export function crearAcciones({ plataforma = process.platform, ejecutarArchivo = execFile, lanzar = spawn } = {}) {
  let ps = null
  let resto = ''
  const esperandoMusica = [] // pedidos de "musica" esperando la línea de respuesta del PowerShell

  const teclas = () => {
    if (ps && !ps.killed && ps.exitCode === null) return ps
    resto = ''
    const nuevo = lanzar('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(GUION_TECLAS, 'utf16le').toString('base64')], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    ps = nuevo
    nuevo.stdout?.setEncoding?.('utf8')
    nuevo.stdout?.on?.('data', (d) => {
      resto += String(d)
      const lineas = resto.split(/\r?\n/)
      resto = lineas.pop() ?? ''
      for (const l of lineas) esperandoMusica.shift()?.(l)
    })
    const cerrado = () => {
      if (ps === nuevo) ps = null
      while (esperandoMusica.length > 0) esperandoMusica.shift()?.('')
    }
    nuevo.on?.('error', cerrado)
    nuevo.on?.('exit', cerrado)
    return nuevo
  }
  const orden = (linea) => {
    teclas().stdin.write(linea + '\n')
  }

  const archivo = (cmd, args, opciones = {}) =>
    new Promise((resolve) => {
      ejecutarArchivo(cmd, args, { timeout: 8000, windowsHide: true, ...opciones }, (e) => resolve(e ? { ok: false, error: 'no se pudo: ' + e.message.split('\n')[0].slice(0, 120) } : { ok: true }))
    })

  const abrir = (destino) =>
    // El destino viaja por una variable de entorno (no por la línea de comandos): nada se interpreta como comando.
    archivo('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Start-Process -FilePath $env:NOOBY_DESTINO'], { env: { ...process.env, NOOBY_DESTINO: destino } })

  return {
    async ejecutar(b, { confirmado = false } = {}) {
      if (plataforma !== 'win32') return { ok: false, error: 'las acciones de la PC solo andan en Windows' }
      try {
        if (b.tipo === 'abrir') return await abrir(b.destino)
        if (b.tipo === 'submenu') return b.destino ? await abrir(b.destino) : { ok: true } // entrar a un submenú abre su app
        if (b.tipo === 'medio') {
          orden('tecla ' + TECLAS[b.tecla])
          return { ok: true }
        }
        if (b.tipo === 'sistema') {
          if (CON_CONFIRMACION.has(b.accion) && !confirmado) return { ok: false, error: 'hay que confirmar', confirmar: true }
          if (b.accion === 'bloquear') return await archivo('rundll32.exe', ['user32.dll,LockWorkStation'])
          if (b.accion === 'pantalla_off') {
            orden('pantalla_off')
            return { ok: true }
          }
          if (b.accion === 'suspender') {
            orden('suspender')
            return { ok: true }
          }
          if (b.accion === 'apagar') return await archivo('shutdown.exe', ['/s', '/t', '15', '/c', 'Nooby: apagando la PC en 15 segundos'])
        }
        return { ok: false, error: 'ese botón lo resuelve el celu' }
      } catch (e) {
        return { ok: false, error: 'no se pudo: ' + (e instanceof Error ? e.message : String(e)).slice(0, 120) }
      }
    },

    /** Qué está sonando (para que Nooby baile mientras suena la música y mostrar el título). */
    async musica() {
      const nada = { estado: 'ninguna', titulo: '', artista: '', app: '' }
      if (plataforma !== 'win32') return nada
      try {
        const linea = await new Promise((resolve) => {
          const id = setTimeout(() => resolve(''), 6000)
          esperandoMusica.push((l) => {
            clearTimeout(id)
            resolve(l)
          })
          orden('musica')
        })
        const j = JSON.parse(linea)
        return { estado: String(j.estado || 'ninguna'), titulo: String(j.titulo ?? '').slice(0, 120), artista: String(j.artista ?? '').slice(0, 120), app: String(j.app ?? '').slice(0, 80) }
      } catch {
        return nada
      }
    },

    cerrar() {
      try {
        ps?.kill()
      } catch {
        /* ya cerrado */
      }
      ps = null
    },
  }
}
