// Botones del tablero y acciones que se ejecutan en la PC. Solo corre lo que está en la lista de botones que armaste en el panel:
// el celu manda el ID de un botón y el servidor busca qué hace; nunca recibe un comando suelto. Sin dependencias.

import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'

/** Teclas multimedia de Windows (códigos de tecla virtual). */
export const TECLAS = { playpause: 179, siguiente: 176, anterior: 177, vol_mas: 175, vol_menos: 174, silencio: 173 }
export const ACCIONES_SISTEMA = ['bloquear', 'pantalla_off', 'suspender', 'apagar']
/** Estas dos piden confirmar antes (en el celu). */
export const CON_CONFIRMACION = new Set(['suspender', 'apagar'])
/** Tipos que ejecuta la PC; los demás ("impresoras", "clima", "temporizador") los resuelve el celu. */
export const TIPOS_PC = ['abrir', 'medio', 'sistema']
export const TIPOS = [...TIPOS_PC, 'impresoras', 'clima', 'temporizador']

const MAX_BOTONES = 40

export const BOTONES_DE_FABRICA = [
  { id: 'impresoras', tipo: 'impresoras', nombre: 'Impresoras', icono: '🖨️' },
  { id: 'calc', tipo: 'abrir', nombre: 'Calculadora', icono: '🧮', destino: 'calc.exe' },
  { id: 'spotify', tipo: 'abrir', nombre: 'Spotify', icono: '🎵', destino: 'spotify:' },
  { id: 'anterior', tipo: 'medio', nombre: 'Anterior', icono: '⏮️', tecla: 'anterior' },
  { id: 'playpause', tipo: 'medio', nombre: 'Play / pausa', icono: '⏯️', tecla: 'playpause' },
  { id: 'siguiente', tipo: 'medio', nombre: 'Siguiente', icono: '⏭️', tecla: 'siguiente' },
  { id: 'vol_menos', tipo: 'medio', nombre: 'Volumen −', icono: '🔉', tecla: 'vol_menos' },
  { id: 'vol_mas', tipo: 'medio', nombre: 'Volumen +', icono: '🔊', tecla: 'vol_mas' },
  { id: 'silencio', tipo: 'medio', nombre: 'Silencio', icono: '🔇', tecla: 'silencio' },
  { id: 'clima', tipo: 'clima', nombre: 'Clima', icono: '🌦️' },
  { id: 'temp5', tipo: 'temporizador', nombre: '5 min', icono: '⏱️', minutos: 5 },
  { id: 'temp25', tipo: 'temporizador', nombre: 'Pomodoro 25', icono: '🍅', minutos: 25 },
  { id: 'bloquear', tipo: 'sistema', nombre: 'Bloquear PC', icono: '🔒', accion: 'bloquear' },
  { id: 'pantalla', tipo: 'sistema', nombre: 'Apagar pantalla', icono: '🖥️', accion: 'pantalla_off' },
  { id: 'suspender', tipo: 'sistema', nombre: 'Suspender', icono: '🌙', accion: 'suspender' },
  { id: 'apagar', tipo: 'sistema', nombre: 'Apagar PC', icono: '⏻', accion: 'apagar' },
]

const sinControl = (s) => !/[\u0000-\u001f\u007f]/.test(s)
const texto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** Valida un botón que viene de afuera (el panel). Devuelve el botón limpio o un mensaje de error. */
function limpiarBoton(b) {
  if (typeof b !== 'object' || b === null) return { error: 'botón inválido' }
  if (!TIPOS.includes(b.tipo)) return { error: 'tipo desconocido: ' + String(b.tipo) }
  const nombre = texto(b.nombre, 24)
  if (!nombre) return { error: 'falta el nombre' }
  const icono = texto(b.icono, 8) || '🔘'
  const id = typeof b.id === 'string' && /^[a-z0-9_-]{1,24}$/.test(b.id) ? b.id : ''
  const base = { id, tipo: b.tipo, nombre, icono }
  if (b.tipo === 'abrir') {
    const destino = typeof b.destino === 'string' ? b.destino.trim() : ''
    if (!destino || destino.length > 260 || !sinControl(destino) || destino.includes('"')) return { error: 'destino inválido en "' + nombre + '"' }
    return { ...base, destino }
  }
  if (b.tipo === 'medio') {
    if (!(b.tecla in TECLAS)) return { error: 'tecla inválida en "' + nombre + '"' }
    return { ...base, tecla: b.tecla }
  }
  if (b.tipo === 'sistema') {
    if (!ACCIONES_SISTEMA.includes(b.accion)) return { error: 'acción inválida en "' + nombre + '"' }
    return { ...base, accion: b.accion }
  }
  if (b.tipo === 'temporizador') {
    const minutos = Number(b.minutos)
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > 600) return { error: 'los minutos van de 1 a 600 en "' + nombre + '"' }
    return { ...base, minutos }
  }
  return base
}

/** Valida la lista entera: hasta 40 botones, IDs únicos (los que faltan se generan). */
export function validarBotones(lista) {
  if (!Array.isArray(lista)) return { error: 'falta la lista de botones' }
  if (lista.length > MAX_BOTONES) return { error: 'hay demasiados botones (máximo ' + MAX_BOTONES + ')' }
  const usados = new Set()
  const botones = []
  for (const crudo of lista) {
    const b = limpiarBoton(crudo)
    if (b.error) return { error: b.error }
    if (!b.id || usados.has(b.id)) b.id = 'b' + randomBytes(3).toString('hex')
    usados.add(b.id)
    botones.push(b)
  }
  return { botones }
}

/** Script de PowerShell que queda corriendo: recibe órdenes por la entrada estándar (una por línea) y toca teclas o apaga la pantalla. */
const GUION_TECLAS = [
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public static class NoobyTeclas {',
  '  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);',
  '  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);',
  '}',
  '"@',
  'Add-Type -AssemblyName System.Windows.Forms',
  'while (($l = [Console]::In.ReadLine()) -ne $null) {',
  '  $p = $l.Trim().Split(" ")',
  '  if ($p[0] -eq "tecla") { $vk = [byte][int]$p[1]; [NoobyTeclas]::keybd_event($vk, 0, 0, [UIntPtr]::Zero); [NoobyTeclas]::keybd_event($vk, 0, 2, [UIntPtr]::Zero) }',
  '  elseif ($p[0] -eq "pantalla_off") { [void][NoobyTeclas]::SendMessage([IntPtr]0xFFFF, 0x0112, [IntPtr]0xF170, [IntPtr]2) }',
  '  elseif ($p[0] -eq "suspender") { [void][System.Windows.Forms.Application]::SetSuspendState("Suspend", $false, $false) }',
  '}',
].join('\n')

/**
 * El ejecutor de acciones. Se le pasan `ejecutarArchivo` y `lanzar` (por defecto los de Node) para poder probarlo sin tocar la PC.
 * ejecutar(boton, { confirmado }) → { ok: true } o { ok: false, error, confirmar? }.
 */
export function crearAcciones({ plataforma = process.platform, ejecutarArchivo = execFile, lanzar = spawn } = {}) {
  let ps = null

  const teclas = () => {
    if (ps && !ps.killed && ps.exitCode === null) return ps
    ps = lanzar('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(GUION_TECLAS, 'utf16le').toString('base64')], {
      windowsHide: true,
      stdio: ['pipe', 'ignore', 'ignore'],
    })
    ps.on?.('error', () => {
      ps = null
    })
    ps.on?.('exit', () => {
      ps = null
    })
    return ps
  }
  const orden = (linea) => {
    teclas().stdin.write(linea + '\n')
  }

  const archivo = (cmd, args, opciones = {}) =>
    new Promise((resolve) => {
      ejecutarArchivo(cmd, args, { timeout: 8000, windowsHide: true, ...opciones }, (e) => resolve(e ? { ok: false, error: 'no se pudo: ' + e.message.split('\n')[0].slice(0, 120) } : { ok: true }))
    })

  return {
    async ejecutar(b, { confirmado = false } = {}) {
      if (plataforma !== 'win32') return { ok: false, error: 'las acciones de la PC solo andan en Windows' }
      try {
        if (b.tipo === 'abrir') {
          // El destino viaja por una variable de entorno (no por la línea de comandos): nada se interpreta como comando.
          return await archivo('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Start-Process -FilePath $env:NOOBY_DESTINO'], {
            env: { ...process.env, NOOBY_DESTINO: b.destino },
          })
        }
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
