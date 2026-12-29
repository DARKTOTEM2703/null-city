// Ruta visible: dónde voy y qué sigue. Datos puros.
// Las paradas de ciberseguridad usan categorías OWASP que ya están en src/content/campaign.json (lo comprueba route.test.ts).
export type Stop = {
  id: string;
  name: string;
  clue: string;
  learn: string;
  /** Qué se hace, en una frase. */ now?: string;
  /** Dónde se juega, si no es en casa. */ where?: 'azotea' | 'calle';
  owasp: string;
  ready?: true;
};
export const SECURITY_ROUTE = {
  title: 'Ciberseguridad: quién usó tu nombre',
  why: 'Alguien borró la ciudad con una sesión a tu nombre. Para encontrar a esa persona hay que aprender a proteger lo que dejó abierto.',
  stops: [
    {
      id: 'sesion',
      name: 'La sesión abierta',
      clue: '¿Cómo entró sin saber tu contraseña?',
      learn: 'Contraseñas, sesiones y segundo paso para entrar.',
      now: 'Alguien entró con tu nombre. Averigua por dónde y ciérrale la puerta.',
      owasp: 'A07:2025 Authentication Failures',
      ready: true,
    },
    {
      id: 'permisos',
      name: 'La puerta de al lado',
      clue: '¿Por qué tu cuenta podía borrar toda la ciudad?',
      learn: 'Que cada quien vea y cambie solo lo suyo.',
      now: 'Tu cuenta abre casas que no son tuyas. Descubre por qué y arregla las puertas.',
      owasp: 'A01:2025 Broken Access Control',
      ready: true,
    },
    {
      id: 'inyeccion',
      name: 'La pregunta con trampa',
      clue: 'Alguien escribió código donde iba un nombre.',
      learn: 'Usar el SQL que ya sabes sin dejar que un texto lo cambie.',
      now: 'Alguien cambió permisos escribiendo en un formulario. Descubre el truco y desármalo.',
      owasp: 'A05:2025 Injection',
      ready: true,
    },
    {
      id: 'config',
      name: 'La llave bajo el tapete',
      clue: 'Una clave de fábrica seguía funcionando.',
      learn: 'Guardar secretos aparte y cerrar lo que no se usa.',
      now: 'La orden llegó firmada con una clave de fábrica. Busca qué máquinas la siguen usando.',
      owasp: 'A02:2025 Security Misconfiguration',
      ready: true,
    },
    {
      id: 'cifrado',
      name: 'El mensaje a la vista',
      clue: 'Los datos viajaban sin protección.',
      learn: 'Cuándo cifrar y cómo se guarda una contraseña.',
      now: 'Los mensajes de la ciudad pasan sobre tu azotea. Averigua cuáles se pueden leer y ponles sobre.',
      where: 'azotea',
      owasp: 'A04:2025 Cryptographic Failures',
      ready: true,
    },
    {
      id: 'huellas',
      name: 'Las huellas de las 02:17',
      clue: 'El registro dice la hora, pero ¿quién avisó?',
      learn: 'Leer registros y crear alertas que sirvan.',
      now: 'Las pisadas de esa noche siguen en la calle. Ponlas en orden y síguelas hasta el final.',
      where: 'calle',
      owasp: 'A09:2025 Security Logging and Alerting Failures',
      ready: true,
    },
  ] as Stop[],
};
