/** Textos iniciales de la página de Ayuda. La administración los puede cambiar en «Noticias y ayuda». */

const about = `Kindra es una aplicación para seguir el retiro de los escombros del terremoto en La Guaira, desde el lugar donde están hasta su destino final.

Con Kindra, las personas pueden avisar dónde hay escombros, seguir su reporte con un código y saber cómo va el avance en su sector. Los equipos de retiro, los centros de acopio, los evaluadores y los responsables de las obras registran cada paso: origen, transporte, recepción, procesamiento, evaluación y destino.

Cada paso queda guardado con su fecha y con la persona o la entidad responsable. Los registros no se borran: si algo se corrige, se guarda el motivo y el valor anterior.

Avisar de un escombro no exige crear una cuenta. La cuenta es opcional y sirve para ver el historial y sumar puntos por hechos verificados.

Kindra no es un servicio de emergencias. Si hay peligro para las personas, aléjate del lugar y comunícate con los servicios de emergencia.`;

const privacy = `Kindra es la plataforma de **Desechos con Destinos**. Buscamos que cada desecho, sólido o líquido, tenga un recorrido que puedas conocer y comprobar. Hoy acompañamos el retiro de escombros en La Guaira. Aquí te contamos qué datos usamos, para qué y qué puedes hacer con ellos.

Reportar
Para avisarnos de un desecho basta una foto, el sector y una referencia del lugar. Si quieres, agrega tu ubicación o una nota de voz. Puedes hacerlo sin cuenta, aunque esos reportes, no suman *Raíces*.

Tu cuenta
Con una cuenta sigues tus reportes y acumulas *Raíces*. Te pedimos un alias, tu nombre y tu teléfono, que confirmamos con un código. Tu nombre solo lo vemos nosotros. Hacia afuera apareces con tu alias, y solo si tú quieres.

Verificar que eres tú
Antes de canjear premios, o si trabajas con nosotros, verificamos tu identidad con una foto de tu documento y una selfie. Así nadie puede hacerse pasar por ti ni crear cuentas falsas. Al confirmarla borramos ambas fotos y solo guardamos que estás verificado.

Si trabajas con nosotros
Registramos tu rol y tu entidad. En cada traslado guardamos la placa, la salida, la llegada y fotos de la carga, para que quede claro quién hizo cada paso.

Raíces y premios
Cuando alguien confirma tu aporte, ganas *Raíces*. Se acumulan en tu perfil y te acompañan en todo lo que haga Kindra, hoy con escombros y mañana con otros desechos. No son dinero, pero con ellas podrás optar por premios, descuentos y beneficios de nuestros aliados, que iremos ampliando con el tiempo.

Qué se publica
Lo que pasa en cada sector, nunca quién lo reportó. Antes de mostrar una foto difuminamos caras y placas, y no publicamos sectores con tan pocos reportes que permitan saber quién fue.

Quién ve tus datos
Solo quien los necesita para su trabajo, y solo esa parte. Por ejemplo, quien retira el escombro sabe dónde está, no cómo te llamas. Cada consulta queda registrada.

Inteligencia artificial
AURA a veces se apoya en inteligencia artificial para entender un mensaje, y el personal de los centros puede usarla para clasificar una carga. Nunca le enviamos tus datos personales ni las fotos de tus reportes, y la última palabra siempre la tiene una persona.

Dónde se guardan
En servicios de tecnología que contratamos para alojar la plataforma, guardar la información y mostrar los mapas. Ellos solo usan los datos para prestarnos ese servicio.

Cómo los cuidamos y por cuánto tiempo
Tus datos viajan cifrados, cada persona entra con su propia cuenta y hacemos copias de seguridad. Guardamos tus datos personales solo mientras los necesitamos y después los borramos o los dejamos anónimos. El recorrido de cada desecho sí se conserva, sin datos tuyos, porque es la prueba de lo que pasó con él. Si ocurre un incidente que te afecte, te avisamos.

Lo que puedes pedir
Ver, corregir o borrar tus datos, cerrar tu cuenta o preguntar cómo los usamos. Hazlo desde «Solicitar información» o escribiendo a contacto@kindra.green, y te daremos un código para seguir tu caso.

Menores de edad
Pueden usar Kindra con el permiso y la compañía de su mamá, su papá o su representante. A ellos no les pedimos verificación de identidad.

Responsable
Equipo Kindra · Mindful Synergy Tech AV, C.A.
Escríbenos a contacto@kindra.green o búscanos en Instagram como @Kindra.Verde.

Si cambiamos este aviso, lo publicaremos aquí y te avisaremos cuando el cambio sea importante.`;

export const DEFAULT_HELP = { about, privacy, contact: '', updatedAt: '2026-11-26T12:00:00.000Z' };

/** Lanzamiento: aviso «Tu privacidad en Kindra». Las versiones anteriores se guardan solo internamente. */
export const PRIVACY_VERSION = 'lanzamiento-2026-12';
export const PRIVACY_TEXT = privacy;
