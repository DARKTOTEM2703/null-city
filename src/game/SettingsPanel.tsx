import { useEffect, useState } from 'react';
import './settings-panel.css';
import { deviceSignals, qualityPreset } from './graphicsQuality';
export type Preferences = {
  graphicsQuality: 'auto' | 'low' | 'medium' | 'high';
  renderer: 'auto' | 'canvas';
  internalResolution: number;
  diagnostics: boolean;
  uiScale: number;
  fpsLimit: number;
  cameraZoom: number;
  lighting: boolean;
  particles: boolean;
  rain: boolean;
  shadows: boolean;
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  ambientVolume: number;
  interfaceVolume: number;
  language: 'es' | 'en';
  englishBand: number;
  translations: boolean;
  reducedMotion: boolean;
  reduceFlashes: boolean;
  highContrast: boolean;
  sensitivity: number;
  deadzone: number;
  keys: Record<string, string>;
  gamepadButtons: Record<string, number>;
};
export const DEFAULT_PREFERENCES: Preferences = {
  graphicsQuality: 'high',
  renderer: 'auto',
  internalResolution: 1,
  diagnostics: false,
  uiScale: 1,
  fpsLimit: 0,
  cameraZoom: 1.04,
  lighting: true,
  particles: true,
  rain: true,
  shadows: true,
  masterVolume: 70,
  musicVolume: 45,
  effectsVolume: 70,
  ambientVolume: 45,
  interfaceVolume: 60,
  language: 'es',
  englishBand: 1,
  translations: true,
  reducedMotion: false,
  reduceFlashes: false,
  highContrast: false,
  sensitivity: 1,
  deadzone: 0.18,
  keys: {
    up: 'W',
    down: 'S',
    left: 'A',
    right: 'D',
    interact: 'E',
    journal: 'B',
    missions: 'J',
    inventory: 'I',
    map: 'M',
    pause: 'ESC',
  },
  gamepadButtons: { interact: 0, journal: 3, inventory: 4, map: 1, pause: 9 },
};
const keyLabels: Record<string, string> = {
  up: 'Mover arriba',
  down: 'Mover abajo',
  left: 'Mover izquierda',
  right: 'Mover derecha',
  interact: 'Interactuar',
  journal: 'Bitácora',
  missions: 'Misiones',
  inventory: 'Inventario',
  map: 'Mapa',
  pause: 'Pausa',
};
export function SettingsPanel({
  value,
  onChange,
  onClose,
  onReset,
  saveState = 'saved',
  controllerConnected = false,
}: {
  value: Preferences;
  onChange: (next: Preferences) => void;
  onClose: () => void;
  onReset: () => void;
  saveState?: 'saved' | 'saving' | 'error';
  controllerConnected?: boolean;
}) {
  const [rebind, setRebind] = useState<string | null>(null),
    [rebindPad, setRebindPad] = useState<string | null>(null);
  useEffect(() => {
    if (!rebind) return;
    const handle = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onChange({ ...value, keys: { ...value.keys, [rebind]: e.key === 'Escape' ? 'ESC' : e.key.toUpperCase() } });
      setRebind(null);
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, [rebind, value, onChange]);
  useEffect(() => {
    if (!rebindPad) return;
    const timer = window.setInterval(() => {
      const pad = navigator.getGamepads?.()[0];
      if (!pad) return;
      const index = pad.buttons.findIndex((button) => button.pressed);
      if (index >= 0) {
        onChange({ ...value, gamepadButtons: { ...value.gamepadButtons, [rebindPad]: index } });
        setRebindPad(null);
      }
    }, 70);
    return () => clearInterval(timer);
  }, [rebindPad, value, onChange]);
  const patch = (p: Partial<Preferences>) => onChange({ ...value, ...p });
  const volume = (label: string, key: keyof Preferences) => (
    <label className="setting-range">
      {label}
      <input
        type="range"
        min="0"
        max="100"
        value={value[key] as number}
        onChange={(e) => patch({ [key]: Number(e.target.value) })}
      />
      <output>{String(value[key])}%</output>
    </label>
  );
  const toggle = (label: string, key: keyof Preferences) => (
    <label className="setting-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={value[key] as boolean} onChange={(e) => patch({ [key]: e.target.checked })} />
    </label>
  );
  return (
    <div className="settings-shade">
      <section className="settings-panel" role="dialog" aria-modal="true" aria-label="Configuración del juego">
        <header>
          <div>
            <small>NULL//CITY · CONFIGURACIÓN PERSONAL</small>
            <h2>Tu forma de jugar</h2>
            <p>Los cambios se guardan para tu perfil autenticado. Pausar solo afecta tus controles locales.</p>
          </div>
          <button onClick={onClose}>CERRAR ×</button>
        </header>
        <div className="settings-grid">
          <section>
            <h3>Gráficos y cámara</h3>
            <label>
              Calidad
              <select
                value={value.graphicsQuality}
                onChange={(e) => {
                  patch(qualityPreset(e.target.value as Preferences['graphicsQuality'], deviceSignals()));
                }}
              >
                <option value="auto">Automática · adapta efectos al dispositivo</option>
                <option value="low">Baja · menos efectos y resolución</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
              </select>
            </label>
            <label>
              Renderizador
              <select
                value={value.renderer}
                onChange={(e) => patch({ renderer: e.target.value as Preferences['renderer'] })}
              >
                <option value="auto">Automático · WebGL con fallback</option>
                <option value="canvas">Canvas compatible</option>
              </select>
            </label>
            <label>
              Resolución interna
              <select
                value={value.internalResolution}
                onChange={(e) => patch({ internalResolution: Number(e.target.value) })}
              >
                <option value="0.5">50% · menor carga</option>
                <option value="0.75">75%</option>
                <option value="1">100%</option>
              </select>
            </label>
            <label>
              Escala de interfaz <output>{Math.round(value.uiScale * 100)}%</output>
              <input
                type="range"
                min="80"
                max="140"
                value={Math.round(value.uiScale * 100)}
                onChange={(e) => patch({ uiScale: Number(e.target.value) / 100 })}
              />
            </label>
            <label>
              Límite de cuadros
              <select value={value.fpsLimit} onChange={(e) => patch({ fpsLimit: Number(e.target.value) })}>
                <option value="0">Automático · hasta lo que dé tu monitor</option>
                <option value="30">30 FPS</option>
                <option value="60">60 FPS</option>
                <option value="120">120 FPS</option>
                <option value="144">144 FPS</option>
                <option value="165">165 FPS</option>
                <option value="240">240 FPS</option>
              </select>
            </label>
            <label>
              Zoom de cámara <output>{value.cameraZoom.toFixed(2)}×</output>
              <input
                type="range"
                min="75"
                max="160"
                value={Math.round(value.cameraZoom * 100)}
                onChange={(e) => patch({ cameraZoom: Number(e.target.value) / 100 })}
              />
            </label>
            {toggle('Iluminación', 'lighting')}
            {toggle('Partículas', 'particles')}
            {toggle('Lluvia', 'rain')}
            {toggle('Sombras', 'shadows')}
            {toggle('Mostrar FPS y latencia (F3)', 'diagnostics')}
          </section>
          <section>
            <h3>Audio</h3>
            {volume('Volumen maestro', 'masterVolume')}
            {volume('Música', 'musicVolume')}
            {volume('Efectos', 'effectsVolume')}
            {volume('Ambiente', 'ambientVolume')}
            {volume('Interfaz', 'interfaceVolume')}
            <p className="settings-note">
              La experiencia puede jugarse sin iniciar sonido. Los controles de ambiente se aplican en el cliente.
            </p>
          </section>
          <section>
            <h3>Controles</h3>
            <p className="settings-note">
              Mando: {controllerConnected ? 'conectado' : 'no detectado'} · Xbox, PlayStation y dispositivos compatibles
              con Gamepad API usan el mapeo estándar del navegador.
            </p>
            <label>
              Sensibilidad <output>{value.sensitivity.toFixed(2)}×</output>
              <input
                type="range"
                min="25"
                max="200"
                value={value.sensitivity * 100}
                onChange={(e) => patch({ sensitivity: Number(e.target.value) / 100 })}
              />
            </label>
            <label>
              Zona muerta <output>{Math.round(value.deadzone * 100)}%</output>
              <input
                type="range"
                min="5"
                max="40"
                value={value.deadzone * 100}
                onChange={(e) => patch({ deadzone: Number(e.target.value) / 100 })}
              />
            </label>
            <div className="key-grid">
              {Object.entries(keyLabels).map(([key, label]) => (
                <button key={key} onClick={() => setRebind(key)}>
                  <span>{label}</span>
                  <kbd>{rebind === key ? 'PRESIONA…' : value.keys[key]}</kbd>
                </button>
              ))}
            </div>
            <div className="key-grid gamepad-grid">
              {Object.entries({
                interact: 'A · Interactuar',
                journal: 'Bitácora',
                inventory: 'Inventario',
                map: 'Mapa',
                pause: 'Pausa',
              }).map(([key, label]) => (
                <button key={key} disabled={!controllerConnected} onClick={() => setRebindPad(key)}>
                  <span>{label}</span>
                  <kbd>{rebindPad === key ? 'PRESIONA…' : `BOTÓN ${value.gamepadButtons[key]}`}</kbd>
                </button>
              ))}
            </div>
            <p className="settings-note">Atajos suspendidos al escribir en editores y campos de texto.</p>
          </section>
          <section>
            <h3>Idioma y accesibilidad</h3>
            <label>
              Idioma principal
              <select
                value={value.language}
                onChange={(e) => patch({ language: e.target.value as Preferences['language'] })}
              >
                <option value="es">Español latinoamericano</option>
                <option value="en">English</option>
              </select>
            </label>
            <label>
              Dificultad de inglés
              <select value={value.englishBand} onChange={(e) => patch({ englishBand: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    Banda {n}
                  </option>
                ))}
              </select>
            </label>
            {toggle('Mostrar traducciones', 'translations')}
            {toggle('Reducir movimiento', 'reducedMotion')}
            {toggle('Reducir destellos', 'reduceFlashes')}
            {toggle('Contraste alto', 'highContrast')}
            <p className="settings-note">
              Las actividades no exigen cronómetro. Español e inglés se configuran por separado del nivel de
              programación.
            </p>
          </section>
        </div>
        <footer>
          <span className={`save-state ${saveState}`}>
            {saveState === 'saving'
              ? 'Guardando preferencias…'
              : saveState === 'error'
                ? 'No se pudo guardar; reintenta.'
                : 'Preferencias guardadas'}
          </span>
          <button onClick={onReset}>RESTAURAR VALORES PREDETERMINADOS</button>
        </footer>
      </section>
    </div>
  );
}
