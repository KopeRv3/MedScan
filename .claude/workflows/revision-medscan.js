// MedScan - Workflow de revision completa
//
// Responde dos preguntas de forma REPETIBLE: ¿sigue sano el sistema? y ¿que
// puede mejorar en su interfaz y en su flujo de uso?
//
// Nace de tres fallos reales de este proyecto, todos con la misma causa: se
// afirmo algo sin medirlo.
//
//   1. Un falso positivo. Se dio por hecho un "hueco vacio" en la portada
//      leyendo una captura escalada; la ilustracion si renderizaba (448x310).
//   2. Una contradiccion que sobrevivio una fase entera. La portada paso a
//      enlazar dos veces a /login mientras el README y un comentario del propio
//      codigo seguian diciendo que no enlazaba a la administracion. Las 71
//      pruebas no lo vieron porque comprueban la pantalla de emergencia.
//   3. Una promesa sin verificar. El README asegura que el panel avisa cuando
//      APP_BASE_URL apunta a localhost. Es cierto, pero nadie lo comprobaba.
//
// De ahi las reglas que el workflow hace cumplir:
//   - La evidencia es un NUMERO medido, nunca una impresion ni una captura.
//   - Un refutador mata todo hallazgo que no traiga metrica.
//   - La coherencia documental es una puerta de primera clase, no un extra.
//   - No se ejecuto => no se aprobo.
//   - El invariante clinico manda: un campo vacio significa "no se ha
//     declarado", no "no existe".
//   - Propone, no aplica: ningun agente tiene Edit ni Write.
//
// Se invoca:  Workflow({ name: "revision-medscan" })
// o bien:     Workflow({ scriptPath: ".claude/workflows/revision-medscan.js" })

export const meta = {
  name: 'revision-medscan',
  description:
    'Revision completa de MedScan: ejecuta las puertas de calidad, contrasta la documentacion contra el codigo, mide la interfaz real en el DOM y audita el modelo de privacidad. Propone, no aplica.',
  whenToUse:
    'Tras cerrar una fase de trabajo, antes de commitear o antes de desplegar, cuando se quiera una revision completa y repetible del proyecto.',
  phases: [
    { title: 'Descubrir', detail: 'inventario dinamico de pantallas desde el arbol de rutas' },
    { title: 'Puertas', detail: 'una puerta por dimension: estaticas, validacion, e2e y coherencia documental' },
    { title: 'Interfaz', detail: 'una medida del DOM real por pantalla, mas un refutador que exige metrica' },
    { title: 'Privacidad', detail: 'promesas del README seccion 9 y vias de fuga' },
    { title: 'Critico', detail: 'que falta: modalidad no ejecutada, afirmacion sin verificar' },
    { title: 'Sintesis', detail: 'informe priorizado por impacto dividido por esfuerzo' },
  ],
}

// ---------------------------------------------------------------------------
// Contexto comun a todos los agentes
// ---------------------------------------------------------------------------

const CONTEXTO = `
Proyecto: MedScan, en C:/MedScan. Next.js 16 (App Router) + TypeScript + Tailwind 4 + Prisma sobre SQLite.
Servidor de desarrollo: http://localhost:3000 (arrancalo con "npm run dev" si esta caido).
Credenciales de prueba: admin@medscan.test / MedScan2026Demo (rol ADMIN) y operador@medscan.test / MedScan2026Demo (rol OPERATOR).
Ficha de emergencia real: en prisma/seed.ts estan los internalCode "MED-DEMO1" (completo) y "MED-DEMO2" (sin datos). Obten su publicToken consultando la base con Prisma; scripts/screenshots.ts es el precedente de como se hace.

REGLAS DURAS, sin excepcion:
- Eres de SOLO LECTURA. No edites ningun archivo del repositorio y no cambies nada con git.
- Si necesitas un script auxiliar, escribelo como scripts/.revision-<algo>.mjs (el prefijo "." lo deja fuera de git) y borralo al terminar.
- La evidencia es un NUMERO medido, nunca una impresion ni una captura de pantalla. Ya ha ocurrido en este proyecto que una captura escalada indujo a un error.
- INVARIANTE CLINICO: un campo vacio significa "no se ha declarado", no "no existe". Se presenta como "No registrado" (constante NOT_REGISTERED en src/lib/presentation.ts). Cualquier propuesta que sustituya un campo vacio por un valor por defecto (por ejemplo "Sin alergias") es invalida: descartala y di que la descartaste.
`

// ---------------------------------------------------------------------------
// Esquemas
// ---------------------------------------------------------------------------

const INVENTARIO = {
  type: 'object',
  required: ['pantallas'],
  properties: {
    pantallas: {
      type: 'array',
      items: {
        type: 'object',
        required: ['ruta', 'archivo', 'audiencia', 'critica', 'urlPrueba'],
        properties: {
          ruta: { type: 'string', description: 'Ruta de la URL, por ejemplo /emergencia/[token]' },
          archivo: { type: 'string', description: 'Ruta del archivo, por ejemplo src/app/page.tsx' },
          audiencia: { type: 'string', description: 'Para quien es: publico, administracion o desconocido-en-movil' },
          critica: { type: 'boolean', description: 'true si es uno de los dos recorridos criticos del producto' },
          urlPrueba: { type: 'string', description: 'URL concreta y abrible en localhost, con token real si hace falta' },
          nota: { type: 'string', description: 'Como se accede: requiere sesion, requiere token, es publica' },
        },
      },
    },
    notas: { type: 'string', description: 'Cualquier pantalla dudosa o que no se pudo resolver' },
  },
}

const PUERTA = {
  type: 'object',
  required: ['puerta', 'estado', 'resumen', 'hallazgos'],
  properties: {
    puerta: { type: 'string' },
    estado: { type: 'string', enum: ['VERDE', 'ROJO', 'NO_EJECUTADO'] },
    resumen: { type: 'string', description: 'Una o dos lineas, con el recuento exacto cuando aplique' },
    evidencia: { type: 'string', description: 'El comando ejecutado y su salida literal relevante' },
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'problema', 'gravedad'],
        properties: {
          titulo: { type: 'string' },
          archivoLinea: { type: 'string', description: 'archivo:linea; usa dos referencias si es una contradiccion entre documento y codigo' },
          problema: { type: 'string' },
          porQueImporta: { type: 'string' },
          correccion: { type: 'string' },
          gravedad: { type: 'string', enum: ['alta', 'media', 'baja'] },
        },
      },
    },
  },
}

const MEDICION = {
  type: 'object',
  required: ['ruta', 'medidas', 'hallazgos'],
  properties: {
    ruta: { type: 'string' },
    medidas: {
      type: 'string',
      description: 'Las metricas obtenidas, en crudo y con numeros: area tactil minima en px, desborde horizontal en px, tamano de letra, desplazamiento hasta el primer telefono marcable',
    },
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'metrica', 'problema', 'tipo'],
        properties: {
          titulo: { type: 'string' },
          archivoLinea: { type: 'string' },
          metrica: { type: 'string', description: 'OBLIGATORIO: el numero medido que sostiene el hallazgo. Sin numero, el refutador lo mata.' },
          problema: { type: 'string' },
          mejora: { type: 'string', description: 'Que cambiar exactamente' },
          beneficiaA: { type: 'string', description: 'A quien beneficia: quien escanea, el operador o ambos' },
          impacto: { type: 'string', enum: ['alto', 'medio', 'bajo'] },
          esfuerzo: { type: 'string', enum: ['alto', 'medio', 'bajo'] },
          tipo: { type: 'string', enum: ['defecto', 'mejora', 'idea'] },
        },
      },
    },
  },
}

const REFUTACION = {
  type: 'object',
  required: ['ruta', 'verificados'],
  properties: {
    ruta: { type: 'string' },
    verificados: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'veredicto', 'razon'],
        properties: {
          titulo: { type: 'string' },
          veredicto: { type: 'string', enum: ['CONFIRMADO', 'REFUTADO', 'SIN_MEDIDA'] },
          razon: { type: 'string', description: 'Si confirmas, reproduce el numero y di como lo comprobaste' },
        },
      },
    },
    hallazgosNuevos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'problema', 'tipo'],
        properties: {
          titulo: { type: 'string' },
          archivoLinea: { type: 'string' },
          metrica: { type: 'string' },
          problema: { type: 'string' },
          mejora: { type: 'string' },
          tipo: { type: 'string', enum: ['defecto', 'mejora', 'idea'] },
        },
      },
    },
  },
}

const PRIVACIDAD = {
  type: 'object',
  required: ['area', 'promesas', 'hallazgos'],
  properties: {
    area: { type: 'string' },
    promesas: {
      type: 'array',
      items: {
        type: 'object',
        required: ['afirmacion', 'estado'],
        properties: {
          afirmacion: { type: 'string', description: 'La promesa concreta del README, citada' },
          estado: { type: 'string', enum: ['VERIFICADA', 'ROTA', 'NO_VERIFICADA'] },
          evidencia: { type: 'string', description: 'archivo:linea o el comando y su salida' },
        },
      },
    },
    hallazgos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'escenario', 'gravedad'],
        properties: {
          titulo: { type: 'string' },
          archivoLinea: { type: 'string' },
          escenario: { type: 'string', description: 'Pasos concretos para reproducirlo' },
          impacto: { type: 'string' },
          correccion: { type: 'string' },
          gravedad: { type: 'string', enum: ['alta', 'media', 'baja'] },
        },
      },
    },
  },
}

const CRITICA = {
  type: 'object',
  required: ['faltantes', 'resumen'],
  properties: {
    resumen: { type: 'string' },
    faltantes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['titulo', 'tipo', 'detalle'],
        properties: {
          titulo: { type: 'string' },
          tipo: {
            type: 'string',
            enum: ['pantalla_no_revisada', 'afirmacion_sin_verificar', 'modalidad_no_ejecutada', 'otro'],
          },
          detalle: { type: 'string' },
          comoCubrirlo: { type: 'string' },
        },
      },
    },
  },
}

const INFORME = {
  type: 'object',
  required: ['veredicto', 'markdown'],
  properties: {
    veredicto: { type: 'string', enum: ['VERDE', 'AMARILLO', 'ROJO'] },
    resumenEjecutivo: { type: 'string' },
    markdown: { type: 'string', description: 'El informe completo en Markdown, listo para guardar como REVISION.md' },
    noComprobado: { type: 'array', items: { type: 'string' } },
    descartado: { type: 'array', items: { type: 'string' } },
  },
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

// Cinturon de seguridad de solo lectura para TODOS los agentes del workflow.
//
// Los agentes con tipo propio (interfaz, privacidad, validador) ya declaran en su
// frontmatter `tools: [Read, Grep, Glob, Bash]`, asi que no traen Edit ni Write.
// Pero las fases que usan el subagente POR DEFECTO - las cuatro puertas, el
// refutador y el critico - si lo traen: heredan el juego de herramientas completo.
// Ese era el agujero real, y no lo tapaba la regla escrita en el prompt: "eres de
// solo lectura" es una instruccion, no una restriccion.
//
// Aqui se convierte en restriccion de verdad. El CLI comprueba que cada entrada
// sea interpretable y, si no lo es, rechaza el arranque del agente en vez de
// ejecutarlo sin la restriccion.
//
// Se aplica el ULTIMO al componer las opciones, para que ninguna llamada pueda
// sobrescribirlo por accidente.
const SOLO_LECTURA = { disallowedTools: ['Edit', 'Write', 'NotebookEdit'] }

/// Invoca a un agente experto y, si su tipo no estuviera disponible, recae en el
/// agente por defecto. Los prompts son autosuficientes a proposito: el tipo solo
/// anade la persona especializada, no las instrucciones criticas.
async function experto(prompt, opciones) {
  const { agentType, ...resto } = opciones
  try {
    return await agent(prompt, { ...opciones, agentType, ...SOLO_LECTURA })
  } catch (error) {
    const mensaje = String((error && error.message) || error)
    if (mensaje.indexOf('not found') !== -1 || mensaje.indexOf('agentType') !== -1) {
      log('Aviso: el agente "' + agentType + '" no esta disponible; se usa el agente por defecto.')
      // La recaida tambien lleva el cinturon: el agente por defecto es justo el
      // que si trae Edit y Write.
      return await agent(prompt, { ...resto, ...SOLO_LECTURA })
    }
    throw error
  }
}

function recortar(texto, maximo) {
  const limpio = String(texto === null || texto === undefined ? '' : texto).replace(/\s+/g, ' ').trim()
  return limpio.length > maximo ? limpio.slice(0, maximo) + '...' : limpio
}

// ---------------------------------------------------------------------------
// Fase 1 - Descubrir
// ---------------------------------------------------------------------------

phase('Descubrir')

const inventario = await agent(
  CONTEXTO +
    `
TAREA: haz el inventario de pantallas de MedScan.

Recorre src/app y localiza cada pagina (archivos page.tsx). Para cada una
devuelve: la ruta de la URL, el archivo, para quien es, si es uno de los dos
recorridos criticos del producto (escanear un QR y llamar; o dar de alta un
perfil e imprimir su QR) y una URL concreta que se pueda abrir en localhost.

Para las pantallas que necesiten sesion, la URL de prueba es la misma pero
indicando en "nota" que hay que iniciar sesion antes con las credenciales de
arriba. Para /emergencia/[token], resuelve el publicToken real de MED-DEMO1
consultando la base con Prisma y pon la URL completa.

No inventes pantallas: si una ruta no existe, no la incluyas. Si algo te resulta
dudoso, dilo en "notas".`,
  { label: 'inventario', phase: 'Descubrir', schema: INVENTARIO, ...SOLO_LECTURA },
)

const pantallas = (inventario && inventario.pantallas) || []
log('Inventario: ' + pantallas.length + ' pantallas. Criticas: ' +
  pantallas.filter(function (p) { return p.critica }).length + '.')
if (inventario && inventario.notas) log('Notas del inventario: ' + recortar(inventario.notas, 200))

const LISTA = pantallas
  .map(function (p, i) {
    return (i + 1) + '. ' + p.ruta + '  [' + p.archivo + ']  audiencia=' + p.audiencia +
      '  critica=' + (p.critica ? 'SI' : 'no') + '  url=' + p.urlPrueba
  })
  .join('\n')

// ---------------------------------------------------------------------------
// Fase 2 - Puertas
// ---------------------------------------------------------------------------

phase('Puertas')

const PUERTA_ESTATICAS =
  CONTEXTO +
  `
TAREA: ejecuta las puertas estaticas y reporta el resultado LITERAL.

1. npx tsc --noEmit
2. npx eslint

Ejecuta ambos y cita la salida. Si alguno falla, cada error es un hallazgo con su
archivo:linea. Si los dos pasan limpios, estado VERDE y dilo sin adornos.

Prohibido declarar VERDE sin haber ejecutado el comando. Si no pudiste
ejecutarlo, el estado es NO_EJECUTADO y explicas por que.`

const PUERTA_VALIDACION =
  CONTEXTO +
  `
TAREA: ejecuta las pruebas de validacion y reporta el recuento EXACTO.

npm run test:validation

Deben ser 28 comprobaciones. Reporta el numero real que imprima la suite
("RESULTADO: N correctas, M fallidas"), no "todo pasa". Si el recuento no es 28,
eso mismo es un hallazgo: o se anadieron pruebas sin actualizar el README, o se
perdio alguna.

Prohibido declarar VERDE sin haber ejecutado el comando.`

const PUERTA_E2E =
  CONTEXTO +
  `
TAREA: ejecuta las pruebas de aceptacion (71 comprobaciones) contra la
aplicacion real, y reporta el recuento EXACTO.

1. Comprueba si el servidor responde:
   curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/
2. Si no devuelve 200, arrancalo tu en segundo plano y espera a que responda
   antes de seguir. Un modo que funciona en este proyecto:
   nohup npm run dev > /tmp/revision-dev.log 2>&1 &
   y despues sondear la URL hasta obtener 200 (unos segundos).
3. npm run test:e2e

Reporta el numero real ("RESULTADO: N pruebas correctas, M fallidas"). Deben ser
71. Si el servidor no arranca, el estado es NO_EJECUTADO y lo dices: declarar las
e2e correctas sin haberlas ejecutado esta terminantemente prohibido, porque una
comprobacion que no se ejecuto no es una comprobacion superada.

Di tambien si tuviste que levantar el servidor tu.`

const PUERTA_DOCUMENTAL =
  CONTEXTO +
  `
TAREA: contrasta la documentacion contra el codigo. Es la puerta mas valiosa,
porque aqui es donde se escapan los fallos que las pruebas no ven.

Lee README.md entero y comprueba, afirmacion por afirmacion, si sigue siendo
cierta. Para cada una cita archivo:linea de AMBOS lados (del README y del codigo).

Afirmaciones verificables que debes contrastar:
- Seccion 3, el listado de archivos, contra lo que hay de verdad en src/.
- Seccion 5, el orden de verificacion del token, contra src/app/emergencia/[token]/page.tsx.
- Seccion 6, los comandos disponibles, contra package.json.
- Seccion 8, el numero de pruebas, contra lo que ejecutan las suites.
- Seccion 9, la tabla de medidas de seguridad, contra su implementacion en src/lib/.
- Las credenciales de prueba, contra prisma/seed.ts.
- El aviso de que el panel advierte cuando APP_BASE_URL apunta a localhost,
  contra src/app/admin/perfiles/[id]/page.tsx.

PRECEDENTE REAL: el rediseno de la portada anadio dos enlaces a /login mientras
el README y un comentario del propio codigo seguian afirmando que la vista
publica no enlazaba a la administracion. Busca exactamente ese tipo de
contradiccion: documentacion que describe una version anterior del sistema.

Comprueba tambien los invariantes del proyecto, con evidencia archivo:linea:
1. Ningun campo clinico tiene valor por defecto, ni en src/lib/validation.ts ni en
   prisma/schema.prisma.
2. La vista de emergencia consulta campos explicitos con select, nunca un
   include de la entidad completa.
3. Lo ausente se presenta con NOT_REGISTERED de src/lib/presentation.ts.

Si una afirmacion del README no la puedes comprobar, marcala como no comprobada
en lugar de darla por buena.`

const puertas = (
  await parallel([
    function () { return agent(PUERTA_ESTATICAS, { label: 'puerta:estaticas', phase: 'Puertas', schema: PUERTA, ...SOLO_LECTURA }) },
    function () { return agent(PUERTA_VALIDACION, { label: 'puerta:validacion', phase: 'Puertas', schema: PUERTA, ...SOLO_LECTURA }) },
    function () { return agent(PUERTA_E2E, { label: 'puerta:e2e', phase: 'Puertas', schema: PUERTA, ...SOLO_LECTURA }) },
    function () { return agent(PUERTA_DOCUMENTAL, { label: 'puerta:documental', phase: 'Puertas', schema: PUERTA, ...SOLO_LECTURA }) },
  ])
).filter(Boolean)

puertas.forEach(function (p) {
  log('Puerta ' + p.puerta + ': ' + p.estado + ' - ' + recortar(p.resumen, 140))
})

const sinEjecutar = puertas.filter(function (p) { return p.estado === 'NO_EJECUTADO' })
if (sinEjecutar.length > 0) {
  log('ATENCION: ' + sinEjecutar.length + ' puerta(s) no se pudieron ejecutar. No cuentan como aprobadas.')
}

const RESUMEN_PUERTAS = puertas
  .map(function (p) {
    return 'PUERTA ' + p.puerta + ' [' + p.estado + ']\n  resumen: ' + p.resumen +
      '\n  evidencia: ' + recortar(p.evidencia, 400) +
      '\n  hallazgos:\n' +
      (p.hallazgos || []).map(function (h) {
        return '    - [' + h.gravedad + '] ' + h.titulo + ' (' + (h.archivoLinea || 'sin ubicacion') + ')\n      ' + h.problema +
          (h.correccion ? '\n      correccion: ' + h.correccion : '')
      }).join('\n')
  })
  .join('\n\n')

// ---------------------------------------------------------------------------
// Fase 3 - Interfaz (una medida por pantalla, mas refutador)
// ---------------------------------------------------------------------------

phase('Interfaz')

const MEDIR =
  CONTEXTO +
  `
TAREA: mide esta pantalla y propon mejoras concretas.

PANTALLA: {RUTA}
ARCHIVO: {ARCHIVO}
AUDIENCIA: {AUDIENCIA}
ES RECORRIDO CRITICO: {CRITICA}
COMO SE ACCEDE: {NOTA}
URL DE PRUEBA: {URL}

MEDIR CON EL DOM, NUNCA CON UNA CAPTURA. Una captura escalada ya indujo a un
error en este proyecto. Levanta el servidor si hace falta y usa Playwright (mira
scripts/screenshots.ts como precedente). Usa un viewport de 390x844 (iPhone
tipico) y tambien 1280x900 para escritorio. Obten NUMEROS con
getBoundingClientRect y getComputedStyle:

  - Area tactil real (alto y ancho en px) de cada elemento pulsable: a, button.
    El minimo recomendado es 48 px de alto.
  - Desborde horizontal: scrollWidth menos clientWidth. Cualquier valor > 0 es un
    defecto.
  - Tamano de letra efectivo de cada bloque de texto.
  - En la pantalla de emergencia: cuantos px hay que desplazarse hasta el primer
    telefono marcable, y si lo esencial (alergias graves, grupo sanguineo) se ve
    sin desplazarse.
  - Contraste de texto si sospechas que es insuficiente.

Evalua esta pantalla en este orden:
1. El recorrido critico. Si es la ficha de emergencia: cuantos toques hacen
   falta para llamar, si el telefono es lo mas facil de pulsar de la pantalla, y
   si el orden de los bloques respeta la urgencia real. Quien la lee esta de pie,
   con prisa, a veces con poca luz, y normalmente NO es personal sanitario.
2. La ergonomia en movil.
3. La accesibilidad: etiqueta asociada a su campo, aria correcto, foco visible
   (el proyecto lo define en src/app/globals.css), orden de tabulacion, y que el
   color no sea el unico portador de significado.
4. La coherencia visual: debe usarse la escala brand-* / ink-* de globals.css y
   las piezas de src/components/ui.tsx (Card, Badge, Alert, Field, EmptyState,
   inputClasses). Senala cada sitio que reinvente un boton o una tarjeta.
5. Los estados vacios y de error: distinguen "no hay datos" de "no se pudo cargar".

Cada hallazgo DEBE traer en "metrica" el numero medido que lo sostiene. Un
hallazgo sin numero lo mata el refutador, asi que no lo incluyas.

Clasifica cada hallazgo como defecto (algo roto o que incumple una regla), mejora
(propuesta) o idea (cambio de mayor alcance que conviene discutir). Di a quien
beneficia. Si no encuentras nada que mejorar, devuelve la lista vacia en lugar de
rellenar por rellenar.`

const REFUTAR =
  CONTEXTO +
  `
TAREA: intenta REFUTAR los hallazgos de esta pantalla. Eres el esceptico.

PANTALLA: {RUTA}

Hallazgos que se afirman:
{HALLAZGOS}

Para cada uno:
- Si trae una metrica, VE A COMPROBARLA tu mismo (repite la medicion con
  Playwright o lee el codigo citado). Si el numero se sostiene, CONFIRMADO. Si no
  se sostiene, REFUTADO y dices por que.
- Si NO trae metrica, SIN_MEDIDA. No lo confirmes por plausible que suene: los
  hallazgos sin numero son exactamente el falso positivo que ya ocurrio en este
  proyecto.

Se duro. Es mejor matar un hallazgo real dudoso que dejar pasar uno inventado,
porque un informe con ruido deja de leerse.

Ademas, si al medir descubres algun defecto real que no estaba en la lista,
anadelo en hallazgosNuevos con su metrica.`

const revisionesInterfaz = await pipeline(
  pantallas,
  function (pantalla) {
    const prompt = MEDIR
      .replace('{RUTA}', pantalla.ruta)
      .replace('{ARCHIVO}', pantalla.archivo)
      .replace('{AUDIENCIA}', pantalla.audiencia)
      .replace('{CRITICA}', pantalla.critica ? 'SI' : 'no')
      .replace('{NOTA}', pantalla.nota || 'no indicada')
      .replace('{URL}', pantalla.urlPrueba)
    return experto(prompt, {
      label: 'medir:' + pantalla.ruta,
      phase: 'Interfaz',
      schema: MEDICION,
      agentType: 'interfaz',
    })
  },
  function (medicion, pantalla) {
    if (!medicion) return null
    const lista = (medicion.hallazgos || [])
      .map(function (h) {
        return '- [' + h.tipo + '] ' + h.titulo + '\n  metrica: ' + (h.metrica || 'SIN METRICA') +
          '\n  ubicacion: ' + (h.archivoLinea || 'no indicada') +
          '\n  problema: ' + h.problema +
          (h.mejora ? '\n  mejora: ' + h.mejora : '')
      })
      .join('\n')
    if (!lista) return { pantalla: pantalla, medicion: medicion, refutacion: null, medidas: medicion.medidas }

    const prompt = REFUTAR.replace('{RUTA}', pantalla.ruta).replace('{HALLAZGOS}', lista)
    return agent(prompt, {
      label: 'refutar:' + pantalla.ruta,
      phase: 'Interfaz',
      schema: REFUTACION,
      ...SOLO_LECTURA,
    }).then(function (refutacion) {
      return { pantalla: pantalla, medicion: medicion, refutacion: refutacion, medidas: medicion.medidas }
    })
  },
)

const interfazOk = revisionesInterfaz.filter(Boolean)
log('Interfaz: ' + interfazOk.length + ' de ' + pantallas.length + ' pantallas revisadas.')
if (interfazOk.length < pantallas.length) {
  log('AVISO: ' + (pantallas.length - interfazOk.length) + ' pantalla(s) no se pudieron revisar. No cuentan como aprobadas.')
}

// Los hallazgos que sobreviven: confirmados por el refutador, mas los nuevos que
// el propio refutador encontro al comprobar.
const SUPERVIVIENTES = interfazOk
  .map(function (r) {
    const veredictos = {}
    if (r.refutacion && r.refutacion.verificados) {
      r.refutacion.verificados.forEach(function (v) { veredictos[v.titulo] = v })
    }
    const originales = (r.medicion.hallazgos || []).filter(function (h) {
      const v = veredictos[h.titulo]
      if (!v) return false
      return v.veredicto === 'CONFIRMADO'
    }).map(function (h) {
      return { pantalla: r.pantalla.ruta, tipo: h.tipo, titulo: h.titulo, archivoLinea: h.archivoLinea,
        metrica: h.metrica, problema: h.problema, mejora: h.mejora, beneficiaA: h.beneficiaA,
        impacto: h.impacto, esfuerzo: h.esfuerzo, origen: 'medido' }
    })
    const nuevos = ((r.refutacion && r.refutacion.hallazgosNuevos) || []).map(function (h) {
      return { pantalla: r.pantalla.ruta, tipo: h.tipo, titulo: h.titulo, archivoLinea: h.archivoLinea,
        metrica: h.metrica, problema: h.problema, mejora: h.mejora, origen: 'refutador' }
    })
    return originales.concat(nuevos)
  })
  .flat()

const SIN_MEDIDA = interfazOk
  .flatMap(function (r) {
    return ((r.refutacion && r.refutacion.verificados) || []).filter(function (v) {
      return v.veredicto === 'SIN_MEDIDA'
    })
  })
const REFUTADOS = interfazOk
  .flatMap(function (r) {
    return ((r.refutacion && r.refutacion.verificados) || []).filter(function (v) {
      return v.veredicto === 'REFUTADO'
    })
  })

log('Interfaz: ' + SUPERVIVIENTES.length + ' hallazgos sobreviven; ' +
  SIN_MEDIDA.length + ' descartados por no traer metrica; ' +
  REFUTADOS.length + ' refutados al comprobarlos.')

const RESUMEN_INTERFAZ = interfazOk
  .map(function (r) {
    return 'PANTALLA ' + r.pantalla.ruta + ' (' + r.pantalla.archivo + ')  critica=' + (r.pantalla.critica ? 'SI' : 'no') +
      '\n  medidas: ' + recortar(r.medidas, 400) +
      '\n  hallazgos que sobreviven:\n' +
      (SUPERVIVIENTES.filter(function (h) { return h.pantalla === r.pantalla.ruta })
        .map(function (h) {
          return '    - [' + h.tipo + '] ' + h.titulo + ' | metrica: ' + (h.metrica || 'sin metrica') +
            ' | ' + (h.archivoLinea || '') + '\n      ' + h.problema +
            (h.mejora ? '\n      mejora: ' + h.mejora : '') +
            (h.beneficiaA ? '\n      beneficia a: ' + h.beneficiaA : '')
        }).join('\n') || '    (ninguno)')
  })
  .join('\n\n')

// ---------------------------------------------------------------------------
// Fase 4 - Privacidad
// ---------------------------------------------------------------------------

phase('Privacidad')

const PRIVACIDAD_PROMESAS =
  CONTEXTO +
  `
TAREA: verifica una por una las promesas de seguridad del README, seccion 9.

Lee README.md seccion 9 y su tabla de medidas. Para CADA afirmacion, comprueba si
el codigo la cumple y cita archivo:linea. Estados posibles: VERIFICADA, ROTA o
NO_VERIFICADA (no pudiste comprobarla; esto NO cuenta como aprobada).

Presta atencion especial a:
- Entropia real del token: lee src/lib/crypto.ts y calcula los bits de verdad, no
  repitas la cifra del README.
- El QR no contiene datos medicos: revisa src/lib/qr.ts y src/app/api/perfiles/[id]/qr/route.ts.
- La ficha no se cachea nunca: es un fallo de privacidad grave, porque una copia
  guardada mostraria la ficha de una persona a quien abriera despues el enlace de
  otra. Comprueba la ruta dinamica y el metadata noindex/nocache.
- Los cuatro rechazos (token inexistente, revocado, deshabilitado, limitado por
  tasa) producen EXACTAMENTE la misma pagina. Comparalos de verdad: pide las
  cuatro variantes con curl y compara el texto visible. Si difirieran se podria
  deducir que identificadores corresponden a personas reales.
- Los registros de acceso no guardan IP ni agente en claro, solo su hash
  (src/lib/audit.ts).
- El panel avisa cuando APP_BASE_URL apunta a localhost.
- El aislamiento por rol: el filtro de propietario debe viajar DENTRO de la
  consulta, no en un condicional previo que se pueda saltar.

Se escrupuloso: "deberia ser seguro" no es un resultado. Distingue siempre entre
lo que comprobaste tu y lo que el proyecto afirma de si mismo.`

const PRIVACIDAD_ATAQUES =
  CONTEXTO +
  `
TAREA: piensa como un atacante. Si alguien quisiera sacar datos medicos de
terceros de MedScan, por donde entraria?

Evalua, con evidencia o con el comando que ejecutaste:
1. Enumeracion del token: calcula la entropia y valora si es viable.
2. Fuerza bruta en el acceso de administracion: hay limite de intentos? Si no lo
   hay es un hallazgo, aunque el README no lo prometa.
3. El limite de tasa de la vista publica: donde vive el contador? Si vive en
   memoria del proceso, di como se evade.
4. Aislamiento entre operadores: un OPERATOR no debe poder leer ni modificar un
   perfil ajeno. Comprueba que el filtro va dentro del update (por ejemplo
   updateMany con el propietario) y no en un if previo.
5. Fuga por rutas publicas: alguna respuesta sin sesion revela el internalCode o
   la existencia de perfiles?
6. La vista de emergencia: revela algo que no deba (por ejemplo el codigo
   interno, o si el perfil existe frente a si el token es valido)?

Solo contra localhost. Ningun ataque contra otro host.

Si algo no lo puedes comprobar, dilo; no lo cuentes como aprobado.`

const privacidad = (
  await parallel([
    function () { return experto(PRIVACIDAD_PROMESAS, { label: 'privacidad:promesas', phase: 'Privacidad', schema: PRIVACIDAD, agentType: 'privacidad' }) },
    function () { return experto(PRIVACIDAD_ATAQUES, { label: 'privacidad:ataques', phase: 'Privacidad', schema: PRIVACIDAD, agentType: 'privacidad' }) },
  ])
).filter(Boolean)

const promesasRotas = privacidad.flatMap(function (p) {
  return (p.promesas || []).filter(function (x) { return x.estado !== 'VERIFICADA' })
})
log('Privacidad: ' + privacidad.flatMap(function (p) { return p.promesas || [] }).length +
  ' promesas comprobadas; ' + promesasRotas.length + ' sin verificar o rotas.')

const RESUMEN_PRIVACIDAD = privacidad
  .map(function (p) {
    return 'AREA ' + p.area +
      '\n  promesas:\n' +
      (p.promesas || []).map(function (x) {
        return '    - [' + x.estado + '] ' + x.afirmacion + (x.evidencia ? '  (' + x.evidencia + ')' : '')
      }).join('\n') +
      '\n  hallazgos:\n' +
      ((p.hallazgos || []).map(function (h) {
        return '    - [' + h.gravedad + '] ' + h.titulo + ' (' + (h.archivoLinea || '') + ')\n      ' + h.escenario +
          (h.impacto ? '\n      impacto: ' + h.impacto : '') +
          (h.correccion ? '\n      correccion: ' + h.correccion : '')
      }).join('\n') || '    (ninguno)')
  })
  .join('\n\n')

// ---------------------------------------------------------------------------
// Fase 5 - Critico (que falta)
// ---------------------------------------------------------------------------

phase('Critico')

const critica = await agent(
  CONTEXTO +
    `
TAREA: di que FALTA en esta revision. Eres el critico de completitud.

Pantallas que existian en el inventario:
${LISTA}

Pantallas efectivamente revisadas: ${interfazOk.length} de ${pantallas.length}
${interfazOk.map(function (r) { return '  - ' + r.pantalla.ruta }).join('\n')}

Puertas:
${puertas.map(function (p) { return '  - ' + p.puerta + ': ' + p.estado }).join('\n')}

Revisa y denuncia:
1. Alguna pantalla del inventario que no se reviso, o que no estaba en el
   inventario y deberia estar (por ejemplo si aparecio una ruta nueva).
2. Alguna afirmacion del README que quedo sin verificar.
3. Alguna modalidad que no se ejecuto: no se midio el DOM en algun sitio, no se
   probo el flujo completo de escaneo a llamada, no se probo la impresion del QR,
   no se probo el alta de un perfil de principio a fin.
4. Algo que el usuario pidio y que esta revision no cubre: "valida el proyecto" y
   "que puede cambiar a mejor su interfaz y su formato de uso". El "formato de
   uso" incluye como se usa de verdad: un telefono con prisa y poca luz, una
   ficha impresa, la pulsera fisica.

Lee los archivos que necesites para comprobarlo. No inventes carencias: si algo
si se cubrio, no lo listes.`,
  { label: 'critico', phase: 'Critico', schema: CRITICA, ...SOLO_LECTURA },
)

log('Critico: ' + ((critica && critica.faltantes) || []).length + ' carencias senaladas.')
const RESUMEN_CRITICA = critica
  ? 'resumen: ' + critica.resumen + '\n' +
    (critica.faltantes || []).map(function (f) {
      return '  - [' + f.tipo + '] ' + f.titulo + '\n    ' + f.detalle +
        (f.comoCubrirlo ? '\n    como cubrirlo: ' + f.comoCubrirlo : '')
    }).join('\n')
  : 'sin datos'

// ---------------------------------------------------------------------------
// Fase 6 - Sintesis
// ---------------------------------------------------------------------------

phase('Sintesis')

const informe = await agent(
  CONTEXTO +
    `
TAREA: ensambla el informe final de la revision de MedScan, en Markdown, listo
para guardarse como REVISION.md.

=== PUERTAS ===
${RESUMEN_PUERTAS}

=== INTERFAZ (medida en el DOM, con refutacion) ===
${RESUMEN_INTERFAZ}

Hallazgos descartados por no traer metrica (${SIN_MEDIDA.length}):
${SIN_MEDIDA.map(function (v) { return '  - ' + v.titulo + ' | ' + v.razon }).join('\n') || '  (ninguno)'}

Hallazgos refutados al comprobarlos (${REFUTADOS.length}):
${REFUTADOS.map(function (v) { return '  - ' + v.titulo + ' | ' + v.razon }).join('\n') || '  (ninguno)'}

=== PRIVACIDAD ===
${RESUMEN_PRIVACIDAD}

=== CRITICO (que falta) ===
${RESUMEN_CRITICA}

INSTRUCCIONES PARA EL INFORME:

Escribe un documento en espanol, con esta estructura:

1. Un veredicto en una linea: VERDE, AMARILLO o ROJO. ROJO si algo esta roto o no
   se pudo ejecutar una puerta; AMARILLO si todo pasa pero hay carencias; VERDE
   solo si todo se ejecuto y nada quedo sin comprobar.
2. Resumen ejecutivo: tres o cuatro frases.
3. Tabla de puertas: puerta, estado, recuento exacto.
4. Hallazgos, ordenados por gravedad, y dentro de cada gravedad por impacto
   dividido por esfuerzo. Cada uno con: que, donde (archivo:linea), la metrica o
   la evidencia, por que importa y la correccion propuesta.
5. Mejoras de interfaz y de flujo de uso, separadas de los defectos. Aqui es donde
   responde a "que puede cambiar a mejor su interfaz y su formato de uso". Ordena
   por impacto dividido por esfuerzo y di a quien beneficia cada una.
6. Lo que NO se pudo comprobar. Seccion obligatoria y explicita: es la parte que
   mas facilmente se disfraza de exito.
7. Lo que se descarto y por que. Incluye aqui los hallazgos sin metrica y los
   refutados, para que se vea que el filtro funciono.

Reglas de redaccion:
- Da numeros, no impresiones. "El boton mide 40 px de alto" y no "el boton es
  pequeno".
- No suavices un fallo. Si una puerta no se ejecuto, encabeza el informe con eso.
- No inventes hallazgos ni rellenes secciones vacias: si algo no tiene hallazgos,
  dilo.
- No propongas nada que sustituya un campo vacio por un valor por defecto. Si
  alguna propuesta lo hiciera, descartala y anotala en la seccion 7.
- El informe debe poder leerse en dos minutos y ser accionable.

Devuelve el veredicto, un resumen ejecutivo de tres o cuatro frases, y el
documento completo en "markdown".`,
  { label: 'informe', phase: 'Sintesis', schema: INFORME, ...SOLO_LECTURA },
)

log('Revision terminada. Veredicto: ' + ((informe && informe.veredicto) || 'sin veredicto'))

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

return {
  veredicto: informe ? informe.veredicto : null,
  resumenEjecutivo: informe ? informe.resumenEjecutivo : null,
  markdown: informe ? informe.markdown : null,
  noComprobado: (informe && informe.noComprobado) || [],
  descartado: (informe && informe.descartado) || [],
  cobertura: {
    pantallasInventariadas: pantallas.length,
    pantallasRevisadas: interfazOk.length,
    puertas: puertas.map(function (p) { return { puerta: p.puerta, estado: p.estado } }),
    hallazgosQueSobreviven: SUPERVIVIENTES.length,
    descartadosSinMetrica: SIN_MEDIDA.length,
    refutados: REFUTADOS.length,
    promesasSinVerificarORotas: promesasRotas.length,
    carencias: ((critica && critica.faltantes) || []).length,
  },
  hallazgosInterfaz: SUPERVIVIENTES,
  puertasDetalle: puertas,
  privacidadDetalle: privacidad,
  critica: critica || null,
  inventario: pantallas,
}
