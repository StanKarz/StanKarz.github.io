import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import styles from './BackupMap.module.css';

type Device = 'mac' | 'router' | 'pi' | 'drive';
type Route = 'macToRouter' | 'routerToPi' | 'piToDrive';

interface Scene {
  /** What the picture shows, for screen readers. */
  alt: string;
  lit: Device[];
  routes: Route[];
  /** The files travel from the drive back to the Mac. */
  back?: boolean;
}

interface Props {
  /** The steps, as an ordered list. The picture follows whichever one is selected. */
  children?: ComponentChildren;
}

const ROUTES: Record<Route, { path: string; seconds: number }> = {
  macToRouter: { path: 'M168 180C214 188 232 226 236 268', seconds: 1.8 },
  routerToPi: { path: 'M244 268C248 222 262 184 288 180', seconds: 1.8 },
  piToDrive: { path: 'M330 181H370', seconds: 0.9 },
};

const SCENES: Scene[] = [
  { alt: 'A hard drive plugged into a Raspberry Pi on a shelf', lit: ['pi', 'drive'], routes: [] },
  { alt: 'Changed files travelling from the Mac to the router', lit: ['mac', 'router'], routes: ['macToRouter'] },
  { alt: 'The files passing through the router to the Pi', lit: ['mac', 'router', 'pi'], routes: ['macToRouter', 'routerToPi'] },
  { alt: 'The Pi writing the files to the hard drive', lit: ['pi', 'drive'], routes: ['piToDrive'] },
  {
    alt: 'The whole route running by itself, with every day of the week ticked off',
    lit: ['mac', 'router', 'pi', 'drive'],
    routes: ['macToRouter', 'routerToPi', 'piToDrive'],
  },
  {
    alt: 'A flask of tea spilling over the Mac, then all the files travelling back from the drive to a new one',
    lit: ['mac', 'router', 'pi', 'drive'],
    routes: ['macToRouter', 'routerToPi', 'piToDrive'],
    back: true,
  },
];

const PACKETS = [0, 1, 2];
const FILES = [0, 1, 2, 3, 4, 5, 6, 7];
const CHANGED = [2, 5];
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** Seconds the spill stays on screen before the files start coming back. */
const SPILL = 2.4;

export default function BackupMap({ children }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setStill(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const items = () => Array.from(list.current?.querySelectorAll('ol > li') ?? []);

  useEffect(() => {
    items().forEach((item, i) => {
      item.toggleAttribute('data-current', i === step);
      if (i === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }, [step]);

  const pick = (event: MouseEvent) => {
    const index = items().findIndex((item) => item.contains(event.target as Node));
    if (index >= 0 && index < SCENES.length) setStep(index);
  };

  const scene = SCENES[step];
  const device = (name: Device) => `${styles.device} ${scene.lit.includes(name) ? '' : styles.dim}`;
  const last = SCENES.length - 1;

  return (
    <figure class={styles.wrapper}>
      <svg class={styles.map} viewBox="0 0 480 326" role="img" aria-label={scene.alt}>
        <path class={styles.roof} d="M18 94 240 14 462 94Z" />
        <rect class={styles.room} x="40" y="94" width="400" height="124" />
        <rect class={styles.cellar} x="40" y="218" width="400" height="98" />
        <path class={styles.line} d="M40 218H440M0 316H480" />
        <path class={styles.line} d="M64 188H188M74 188V218M178 188V218M270 194H428" />

        {scene.routes.map((name) => (
          <path key={name} class={styles.route} d={ROUTES[name].path} />
        ))}

        <g class={device('router')}>
          <path class={styles.antenna} d="M218 284V262M262 284V262" />
          <rect class={styles.solid} x="204" y="280" width="72" height="20" rx="5" />
          <circle class={styles.light} cx="216" cy="290" r="2.5" />
          <circle class={styles.light} cx="225" cy="290" r="2.5" />
          <text class={styles.start} x="286" y="296">Router</text>
        </g>

        <g class={device('mac')}>
          <rect class={styles.solid} x="92" y="136" width="68" height="46" rx="4" />
          <rect class={styles.screen} x="97" y="141" width="58" height="36" rx="1.5" />
          {FILES.map((i) => (
            <rect
              key={`${scene.back}${i}`}
              class={scene.back ? styles.restored : CHANGED.includes(i) && step > 0 ? styles.changed : styles.file}
              style={scene.back ? { animationDelay: `${SPILL + 1 + i * 0.4}s` } : undefined}
              x={102 + (i % 4) * 13}
              y={146 + Math.floor(i / 4) * 14}
              width="9"
              height="11"
              rx="1.5"
            />
          ))}
          <path class={styles.solid} d="M84 182H168L164 188H88Z" />
          {scene.back && !still ? (
            <>
              <text class={styles.spill} style={{ animationDelay: `${SPILL}s` }} x="126" y="126">Mac</text>
              <text class={styles.late} style={{ animationDelay: `${SPILL + 0.6}s` }} x="126" y="126">New Mac</text>
            </>
          ) : (
            <text x="126" y="126">{scene.back ? 'New Mac' : 'Mac'}</text>
          )}
        </g>

        <g class={device('pi')}>
          <rect class={styles.board} x="288" y="168" width="42" height="26" rx="3" />
          <rect class={styles.chip} x="295" y="175" width="11" height="11" rx="1" />
          <rect class={styles.port} x="320" y="171" width="11" height="7" />
          <rect class={styles.port} x="320" y="182" width="11" height="7" />
          <text x="309" y="158">Pi</text>
          {step === 3 && (
            <>
              <rect class={styles.card} x="280" y="177" width="9" height="9" rx="1" />
              <text class={styles.small} x="309" y="211">card: system only</text>
            </>
          )}
        </g>

        <g class={device('drive')}>
          <g class={step === 0 && !still ? styles.plugIn : undefined}>
            <path class={styles.cable} d="M331 181H370" />
            <rect class={styles.solid} x="368" y="170" width="54" height="24" rx="4" />
            <rect class={styles.track} x="374" y="180" width="42" height="5" rx="2.5" />
            <rect class={styles.fill} x="374" y="180" width={step > 2 ? 16 + (step - 2) * 6 : 16} height="5" rx="2.5" />
          </g>
          <text x="395" y="158">Drive</text>
        </g>

        {step === 4 && (
          <g>
            {WEEK.map((day, i) => (
              <g key={i} class={styles.day} style={{ animationDelay: `${i * 0.45}s` }}>
                <circle cx={174 + i * 22} cy="76" r="9" />
                <text x={174 + i * 22} y="80">{day}</text>
              </g>
            ))}
          </g>
        )}

        {scene.back && !still && (
          <g class={styles.spill} style={{ animationDelay: `${SPILL}s` }}>
            <path class={styles.tea} d="M176 121C166 121 160 127 156 136" />
            <path class={styles.puddle} d="M90 134H164V150C164 157 156 157 156 150V146C156 142 150 142 150 147V166C150 173 142 173 142 166V152C142 147 134 147 134 152V158C134 164 126 164 126 158V148C126 144 119 144 119 148V172C119 179 111 179 111 172V150C111 145 104 145 104 150V154C104 160 90 160 90 152Z" />
            <g transform="rotate(-108 184 118)">
              <rect class={styles.flask} x="177" y="104" width="15" height="32" rx="3" />
              <rect class={styles.neck} x="179" y="98" width="11" height="7" rx="1.5" />
            </g>
          </g>
        )}

        {!still &&
          scene.routes.map((name) =>
            PACKETS.map((i) => (
              <rect
                key={`${scene.back}${name}${i}`}
                class={`${styles.packet} ${scene.back ? styles.late : ''}`}
                style={scene.back ? { animationDelay: `${SPILL}s` } : undefined}
                x="-4.5"
                y="-5.5"
                width="9"
                height="11"
                rx="1.5"
              >
                <animateMotion
                  path={ROUTES[name].path}
                  keyPoints={scene.back ? '1;0' : '0;1'}
                  keyTimes="0;1"
                  calcMode="linear"
                  dur={`${ROUTES[name].seconds}s`}
                  begin={`${(-i * ROUTES[name].seconds) / PACKETS.length}s`}
                  repeatCount="indefinite"
                />
              </rect>
            )),
          )}
      </svg>

      <div class={styles.controls}>
        <button type="button" onClick={() => setStep(step - 1)} disabled={step === 0}>
          Back
        </button>
        <span aria-live="polite">
          Step {step + 1} of {SCENES.length}
        </span>
        <button type="button" onClick={() => setStep(step === last ? 0 : step + 1)}>
          {step === last ? 'Restart' : 'Next'}
        </button>
      </div>

      <div ref={list} class={styles.steps} onClick={pick}>
        {children}
      </div>
    </figure>
  );
}
