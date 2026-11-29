# TASKS

## Hecho (v0.1)
- [x] T001 Esqueleto Vite + React + TS, build y tests andando
- [x] T002 Cara con humores
- [x] T003 Detección de presencia con cámara (MediaPipe) + contador de sentado (con tests)
- [x] T004 Avisos por ntfy con alarma, voz y mensaje
- [x] T005 Botón de clima, recordatorio de agua, ajustes plegables

## Hecho (v0.2)
- [x] Servidor local en la PC + canal USB (adb reverse) + panel en modo local
- [x] Proyecto APK (cáscara WebView) y workflow de build en GitHub Actions

## Hecho (v0.2.3)
- [x] Rediseño: layout en dos mitades fijas, cara sin gestos que desacomoden, globito pensador (PC ✓/✗), ojos en tiempo real

## Hecho (v0.3.0)
- [x] Oído offline (Vosk) + "che nooby" + comandos básicos + nombre configurable en el panel

## Hecho (v0.3.1)
- [x] Comentarios al irte ("¿Ya te vas?") y al volver ("Hola de nuevo")

## Hecho (v0.3.2)
- [x] Palabra clave con gramática cerrada (llamado/libre) y freno automático de la cámara

## Hecho (v0.12.0)
- [x] Modo tablero (fase 1): botones en el celu (abrir apps, música/volumen, bloquear/suspender/apagar con confirmación, impresoras, clima, temporizadores), tres pantallas (botones / mitad y mitad / cara de fondo), editor en el panel

## Hecho (v0.18.0)
- [x] Botón "Me levanté" en el tablero (pone en cero el contador de sentado y el del agua; muestra cuánto llevás). Antes solo se podía decir por voz y en modo tablero el celu no escucha

## Hecho (v0.17.0)
- [x] Botón Impresoras con ícono de impresora 3D (SVG propio) y submenú: Estado, Fotos (un botón por impresora conocida), En curso (solo las que imprimen) y Problemas; el tablero guardado se migra solo

## Hecho (v0.16.0)
- [x] APK 0.6.0: en modo tablero el celu apaga del todo el micrófono y Vosk (`modoOido("apagado")`, se recuerda en SharedPreferences; apiVersion 4)
- [x] Escenas de descanso nuevas: hamaca, leer y mirar la impresora (con el avance real si hay una impresión en curso)

## Hecho (v0.15.1)
- [x] Nooby rehecho más lindo (cuerpito chibi con panza, orejitas, manoplas y zapatillas), mate derecho que toma con los ojos cerrados, bici inclinada, escena de baile con 4 pasos (brazos al cielo, disco, saltitos, twist) cuando suena música (submenú y descanso), batería chiquita en la esquina

## Hecho (v0.15.0)
- [x] Aviso flotante sin mover los botones, batería en la cara, vistas que vuelven solas, cartel de canción, submenú Controles PC y Nooby con cuerpo: clima (playa/paseo/paraguas) y descanso (pescar, bici, soga, mate, dormir)

## Hecho (v0.13–v0.14)
- [x] Submenús (Spotify) con media pantalla de botones y Nooby bailando mientras suena la música (se lee qué suena desde Windows)
- [x] Fase 2: frases guardadas con pronunciación, silencio nocturno, tareas con horario y escenas

## Pendiente del tablero
- [ ] Fase 4 (opcional): IA como ayudante del panel (explicar errores de impresora, fichas de producto, resumen de la semana)

## Hecho (v0.11.0)
- [x] Listas de verdad (compras, pendientes…) por voz, IA y panel; modelo principal qwen3.8-27b sin razonamiento con gpt-oss de respaldo; herramientas de IA según el tema (menos tokens); comparador de modelos en el panel

## Hecho (v0.10.0)
- [x] Cara nueva en SVG: ojos con iris y párpados, cejas, mejillas y boca con labios/dientes/lengua; 13 humores; la boca sigue las letras de lo que dice; parpadeo, respiración y mirada distraída. Galería en /#/caras

## Hecho (v0.9.0)
- [x] Bitácora (cada charla queda en ~/.nooby/bitacora/AAAA-MM-DD.md, modo privado, notas por voz, panel con búsqueda/descarga/borrado), memoria de datos y modo conversación (30 s atento sin repetir "che nooby")

## Pendiente (orden acordado)
- [ ] Buen día / buenas noches con resumen (agenda, clima, impresoras)
- [ ] Impresoras: cuánto falta, avisos por porcentaje, historial
- [ ] Modo foco (pomodoro)
- [ ] Despertador y recordatorios repetidos
- [ ] Dólar, cuentas y conversiones
- [ ] Reporte de sentado y pausas activas
- [ ] Poder interrumpir a Nooby mientras habla (cancelación de eco en el APK)
- [ ] Controlar la PC / luces (lista corta de acciones permitidas)

## Hecho (v0.8.0)
- [x] Oído con Whisper: el APK (0.5.0) usa un micrófono propio, guarda el audio de cada frase y lo manda a la web (evento nooby-audio); el servidor lo transcribe con Whisper de Groq (/api/transcribir) y la web usa ese texto en vez del de Vosk. Vosk sigue para "che nooby" y como respaldo

## Hecho (v0.7.0)
- [x] Panel rediseñado (menú lateral/en cuadrícula, tarjetas, estado general, interruptores) y modelo de Groq actualizado a openai/gpt-oss-120b con respaldo automático si un modelo deja de existir

## Hecho (v0.6.0)
- [x] T010 Charla libre con IA (Groq): lo que no entiende por reglas va a la IA en la PC, con historial corto y herramientas (temporizador, recordatorio, agenda, clima, impresoras). Clave solo en el servidor, cargada desde el panel

## Hecho (v0.5.0)
- [x] Paciencia al hablar (espera 1 s de silencio y junta los pedazos), temporizadores y recordatorios por voz (agenda persistente en la PC, alarma con reloj/campana, cuenta regresiva en pantalla), "cuánto falta para…", listar/cancelar; se quitaron los botones de Clima y Ya me levanté (quedan por voz)

## Hecho (v0.4.0)
- [x] Entrenar la frase de despertar con la voz del usuario (panel + celu + gramática dinámica en el APK)

## Hecho (v0.4.1)
- [x] Presencia por actividad de la PC (fin de los falsos "¿ya te vas?")
- [x] Acceso desde la red con token + informe de impresoras + comando de voz

## Hecho (v0.4.2)
- [x] La cara pasa a ser una impresora al llegar un aviso; info al costado hasta OK o 5 min

## Hecho (v0.4.3)
- [x] Foto de la impresora en el panel de la derecha junto con el aviso

## Hecho (v0.4.4)
- [x] Más frases por voz (fecha, charla, chistes, repetir, despedida…) + lista en el panel

## Hecho (v0.4.5)
- [x] Vistas por voz: impresora dibujada al pedir su estado; clima con sol/nubes/lluvia/tormenta/nieve/niebla/luna

## Hecho (v0.4.6)
- [x] Foto a pedido por voz (pedidos que atiende el agente), lo que se oye en vivo, mensajes que se van solos, "¿Cómo? No te entendí."

## Pendiente
- [ ] T020 El agente del taller tiene que atender GET /api/pedidos (docs/integracion-agente.md)
- [ ] T019 El agente del taller tiene que mandar la foto (POST /api/foto) junto al aviso de terminó/falló
- [ ] T018 El agente del taller (suite_impresion_3D) tiene que implementar docs/integracion-agente.md
- [ ] T016 Probar el oído en el celu: ajustar cómo entiende "che nooby" (ver window.__noobyDebug.oido)
- [ ] T017 Etapa 2: preguntas libres con una IA (evaluar plan gratis; clave en el servidor de la PC)
- [ ] T015 Verificar en el celu que el detector ve la cara (window.__noobyDebug) y ajustar ganancia de los ojos
- [ ] T012 Probar el APK en el Note 8 (instalar, cámara, reverse, arranque automático)
- [x] T013 Instalador de una línea + inicio con Windows + Release automática (falta ícono de bandeja)
- [ ] T014 Enganchar el agente del taller: POST a /api/aviso (o ntfy + puente)
- [ ] T006 Probar en el celu real (cámara, rendimiento, audio, pantalla encendida) y ajustar
- [ ] T007 Desplegar en Vercel (HTTPS, necesario para la cámara en el celu) y agregar a pantalla de inicio
- [ ] T008 Elegir ntfy público con tema secreto o ntfy propio en la Raspberry
- [ ] T009 Enganchar el agente del taller: un POST a ntfy junto al aviso de Telegram (cambio chico en `agente/src/avisos.ts` de suite_impresion_3D)
- [ ] T011 Más botones (a definir)
