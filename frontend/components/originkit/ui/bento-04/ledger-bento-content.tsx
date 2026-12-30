/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useTransform,
  useSpring,
} from "framer-motion";

import CobaltSprite from "@/components/originkit/ui/bento-04/cobalt-sprite";
import FluidField from "@/components/originkit/ui/bento-04/fluid-field";
import HalftonePulse from "@/components/originkit/ui/bento-04/halftone-pulse";
import RollingLetters from "@/components/originkit/ui/bento-04/rolling-letters";
import SilkCurrent from "@/components/originkit/ui/bento-04/silkcurrent";
import TextColourSweep from "@/components/originkit/ui/bento-04/text-colour-sweep";
import { switzer } from "@/components/originkit/ui/bento-04/fonts";

const INK = "#0E0F1A";
const SOFT = { type: "spring" as const, bounce: 0.1, duration: 0.9 };
const FLUID = { type: "spring" as const, bounce: 0, duration: 0.6 };
const ROLL = {
  type: "tween",
  duration: 1,
  delay: 0.1,
  ease: "easeOut",
  staggerChildren: 0.02,
};
const HEAD_FONT = {
  fontFamily: "var(--font-switzer), system-ui, sans-serif",
  fontSize: "clamp(32px, 3.4vw, 58px)",
  fontWeight: 500,
  letterSpacing: "-0.045em",
  lineHeight: "1.16em",
};
const SWEEP = {
  type: "tween" as const,
  duration: 0.7,
  ease: "easeOut" as const,
  delay: 0.4,
};
const SUB_FONT = {
  fontFamily: "var(--font-switzer), system-ui, sans-serif",
  fontSize: "17px",
  fontWeight: 400,
  letterSpacing: "-0.01em",
  lineHeight: "1.5em",
};

// Where spend goes, by month; the bars re-grow when the month changes.
const MONTHS = {
  Oct: [
    ["Payroll", 62],
    ["Cloud", 41],
    ["Travel", 18],
    ["Marketing", 29],
  ],
  Nov: [
    ["Payroll", 64],
    ["Cloud", 47],
    ["Travel", 11],
    ["Marketing", 36],
  ],
} as const;
type Month = keyof typeof MONTHS;

// A bento for Ledger, a made-up payments product for growing companies. Five live cards: a payment
// card floating over OriginKit Fluid Field, an uptime figure that counts up, a transfer that settles
// while you watch, spend by category that re-grows per month, and a glass shield (OriginKit Glass
// Icon) for approvals. The heading rolls in with Rolling Letters and the line under it sweeps in.
export default function LedgerBento() {
  return (
    <MotionConfig reducedMotion="user" transition={SOFT}>
      <div className={`lg ${switzer.variable}`}>
        <div className="lg-panel">
          <header className="lg-head">
            <span className="lg-eyebrow">
              <i />
              Ledger for finance teams
            </span>
            <h2 aria-label="Money that moves while you sleep.">
              {/* OriginKit Rolling Letters: the heading rolls in. */}
              <RollingLetters
                text="Money that moves while you sleep."
                tag="span"
                color={INK}
                font={HEAD_FONT}
                transition={ROLL}
                startFrom="bottom"
                staggerFrom="start"
              />
            </h2>
            {/* OriginKit Text Colour Sweep: an indigo pass runs through the line as it rises in. */}
            <TextColourSweep
              text="Payments, payouts and fraud checks run on their own, so the month closes in a day."
              tag="p"
              color="#5B5E6E"
              waveColor="#F05A12"
              colorSpread={90}
              startY={10}
              stagger={0.008}
              transition={SWEEP}
              font={SUB_FONT}
            />
          </header>

          <div className="lg-grid">
            <Tile className="lg-a" delay={0.15}>
              <ConnectCard />
            </Tile>
            <Tile className="lg-b" delay={0.22}>
              <Uptime />
            </Tile>
            <Tile className="lg-c" delay={0.29}>
              <Transfer />
            </Tile>
            <Tile className="lg-d" delay={0.36}>
              <Spend />
            </Tile>
            <Tile className="lg-e" delay={0.43}>
              <Approvals />
            </Tile>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

// A card that rises in, and lifts a little toward the pointer.
function Tile({
  className,
  delay,
  children,
}: {
  className: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      className={`lg-tile ${className}`}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ ...SOFT, delay }}
    >
      {children}
    </motion.section>
  );
}

function useCount(to: number, decimals: number, delay = 0.6) {
  const v = useMotionValue(0);
  const text = useTransform(v, (x) => x.toFixed(decimals));
  useEffect(() => {
    const c = animate(v, to, { duration: 1.8, delay, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [v, to, delay]);
  return text;
}

// A: connecting a bank, as an install card: a strip of Fluid Field light with Ledger linked to the bank,
// the bank's details, what Ledger may do, and the action. Connecting runs through the steps.
const PERMS = ["Read balances", "Pay invoices", "Payouts", "Statements"];
function ConnectCard() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const connect = () => {
    if (state !== "idle") return;
    setState("busy");
    window.setTimeout(() => setState("done"), 1100);
  };
  return (
    <div className="lg-connect">
      <div className="lg-strip-art">
        {/* OriginKit Halftone Pulse: a soft orange signal rippling out from the link while it connects. */}
        <HalftonePulse
          background="#FFE6D3"
          baseColor="#FFB98A"
          accentColor="#F05A12"
          density={46}
          dotSize={92}
          speed={state === "busy" ? 80 : 38}
          hover={120}
          wave={{ frequency: 85, contrast: 150 }}
          origin={{ x: 0.5, y: 0.5 }}
          style={{ minWidth: 0, minHeight: 0 }}
        />
        <div className="lg-link" aria-hidden>
          <span className="lg-app">
            <LedgerMark />
          </span>
          <span className="lg-dots">
            {[0, 1, 2].map((i) => (
              <motion.i
                key={i}
                animate={
                  state === "done"
                    ? { opacity: 1, scale: 1 }
                    : { opacity: [0.35, 1, 0.35], scale: [0.85, 1.15, 0.85] }
                }
                transition={
                  state === "done"
                    ? FLUID
                    : { duration: 1.2, repeat: Infinity, delay: i * 0.18 }
                }
                data-done={state === "done" || undefined}
              />
            ))}
          </span>
          <span className="lg-app lg-bank">N</span>
        </div>
      </div>
      <div className="lg-connect-body">
        <div className="lg-connect-head">
          <b>Connect Northwind Bank</b>
          <span>Secured by Ledger · read-only until you approve</span>
        </div>
        <div className="lg-about">
          <div className="lg-about-top">
            <span>
              <b>Northwind Bank</b>
              <em>Business current account</em>
            </span>
            <i>Open banking</i>
          </div>
          <p className="lg-about-p">
            Ledger reads balances and pays the invoices you approve from this
            account. Every new payee needs your OK, and you can disconnect at
            any time.
          </p>
          <span className="lg-about-h">What Ledger can do</span>
          <ul className="lg-perms">
            {PERMS.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
        <motion.button
          type="button"
          className="lg-connect-btn"
          data-state={state}
          onClick={connect}
          whileTap={{ scale: 0.98 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={state}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              {state === "idle"
                ? "Connect bank"
                : state === "busy"
                  ? "Connecting…"
                  : "Connected ✓"}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    </div>
  );
}

function LedgerMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="3" width="8" height="8" rx="2.5" />
      <rect x="13" y="3" width="8" height="8" rx="4" />
      <rect x="3" y="13" width="8" height="8" rx="4" />
      <rect x="13" y="13" width="8" height="8" rx="2.5" />
    </svg>
  );
}

// B: a status board: overall uptime, then each region with its last 30 days and its live latency.
const STATUS = [
  { name: "EU · Frankfurt", ms: 38, warn: -1 },
  { name: "US · Virginia", ms: 54, warn: 19 },
  { name: "APAC · Singapore", ms: 87, warn: -1 },
];
function Uptime() {
  const n = useCount(99.98, 2, 0.7);
  const [jitter, setJitter] = useState([0, 0, 0]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(
      () => setJitter(STATUS.map(() => Math.round(Math.random() * 6 - 3))),
      1400,
    );
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="lg-folder-card">
      <div className="lg-folder-art" aria-hidden>
        {/* OriginKit Silk Current: soft orange silk moving behind the status folder. */}
        <SilkCurrent
          background="#FFDCC2"
          baseColor="#FF9150"
          accentColor="#FFF4EA"
          speed={34}
          scale={80}
          angle={30}
          warp={90}
          hover={60}
          style={{ minWidth: 0, minHeight: 0 }}
        />
      </div>
      <div className="lg-folder">
        <div className="lg-folder-head">
          <b>
            <motion.i
              animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            All systems normal
          </b>
          <span>Ledger API · 3 regions</span>
        </div>
        <ul className="lg-folder-rows">
          {STATUS.map((r, k) => (
            <li key={r.name}>
              <span>{r.name.split(" · ")[1]}</span>
              <span className="lg-folder-days" aria-hidden>
                {Array.from({ length: 18 }, (_, i) => (
                  <motion.i
                    key={i}
                    data-warn={i === Math.round(r.warn * 0.6) || undefined}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      type: "spring",
                      bounce: 0.2,
                      duration: 0.6,
                      delay: 0.5 + k * 0.1 + i * 0.015,
                    }}
                  />
                ))}
              </span>
              <em>{r.ms + jitter[k]} ms</em>
            </li>
          ))}
        </ul>
        <div className="lg-folder-foot">
          <span className="lg-folder-big">
            <motion.span>{n}</motion.span>%<small>uptime</small>
          </span>
          <b>1 incident</b>
        </div>
      </div>
    </div>
  );
}

// C: the payment itself: who it goes from and to, the amount, and a tracker that steps through
// Initiated, Fraud check, Sent and Settled; then the next payment starts.
const TRANSFERS = [
  { to: "Atlas Freight", acct: "DE89 •• 3000", amount: 93180, flag: "🇩🇪" },
  { to: "Kestrel Studio", acct: "GB33 •• 5432", amount: 12750, flag: "🇬🇧" },
  { to: "Northwind Ltd", acct: "NL91 •• 4300", amount: 48200, flag: "🇳🇱" },
];
// The countries round the hub; the one the current payment goes to lights up.
const LANES = ["🇬🇧", "🇳🇱", "hub", "🇩🇪", "🇵🇹"];
const STEPS = ["Checking", "Verified", "Sending", "Settled"];
const eur = (n: number) => `€${n.toLocaleString("en-GB")}`;
function Transfer() {
  const [k, setK] = useState(0);
  const [step, setStep] = useState(0);
  const [sent, setSent] = useState(335440);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(
      () => {
        if (step < STEPS.length - 1) {
          if (step === STEPS.length - 2) setSent((x) => x + TRANSFERS[k].amount);
          setStep(step + 1);
        } else {
          setStep(0);
          setK((x) => (x + 1) % TRANSFERS.length);
        }
      },
      step === STEPS.length - 1 ? 2800 : 1150,
    );
    return () => window.clearTimeout(id);
  }, [step, k]);
  const t = TRANSFERS[k];
  const done = step === STEPS.length - 1;
  return (
    <div className="lg-pay">
      <div className="lg-stage">
        <ul className="lg-lanes" aria-hidden>
          {LANES.map((l) =>
            l === "hub" ? (
              <li key={l} className="lg-hub">
                <motion.span
                  className="lg-hub-ring"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
                />
                <span className="lg-hub-core">
                  <LedgerMark />
                </span>
              </li>
            ) : (
              <motion.li
                key={l}
                data-on={l === t.flag || undefined}
                animate={{ y: l === t.flag ? -4 : 0, scale: l === t.flag ? 1.06 : 1 }}
                transition={FLUID}
              >
                {l}
              </motion.li>
            ),
          )}
        </ul>
        <svg className="lg-stem" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden>
          <path d="M100 0 V16 M100 16 H40 V40 M100 16 H160 V40" />
        </svg>
        <div className="lg-agents">
          <div className="lg-agent">
            <span className="lg-agent-h">
              <i>◎</i> Fraud check
            </span>
            <div className="lg-xfade">
            <AnimatePresence initial={false}>
              <motion.p
                key={`${k}-${step > 0}`}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                {step === 0 ? (
                  <>Matching the payee name to <code>{t.acct}</code></>
                ) : (
                  <>Payee verified · name matches <code>{t.acct}</code></>
                )}
              </motion.p>
            </AnimatePresence>
            </div>
          </div>
          <div className="lg-agent" data-done={done || undefined}>
            <span className="lg-agent-h">
              <i>{t.flag}</i> Settlement
            </span>
            <div className="lg-xfade">
            <AnimatePresence initial={false}>
              <motion.p
                key={`${k}-${step}`}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                {done ? (
                  <>Arrived at {t.to} in <code>1.4 s</code></>
                ) : step === 2 ? (
                  <>Sending <code>{eur(t.amount)}.00</code> over SEPA Instant</>
                ) : (
                  <>Queued for {t.to} · <code>{eur(t.amount)}.00</code></>
                )}
              </motion.p>
            </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      <div className="lg-pay-foot">
        <div>
          <b>Pay anyone, and watch it land.</b>
        </div>
        <div className="lg-pay-sum">
          <span>Sent today</span>
          <SentCount value={sent} />
        </div>
      </div>
    </div>
  );
}

// The day's total, rolling up to each new figure rather than jumping.
function SentCount({ value }: { value: number }) {
  const v = useMotionValue(value);
  const text = useTransform(v, (x) => eur(Math.round(x)));
  useEffect(() => {
    const c = animate(v, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [v, value]);
  return <motion.b>{text}</motion.b>;
}

// D: where spend goes: the month's total and its change, one segmented bar that reshapes when the month
// changes (the months take turns, or pick one), and a tile per category.
// Each category, its colour, and the payee most of it went to.
const CATS = [
  { name: "Payroll", color: "#E04E0B", icon: "◍", payee: "Paywise", note: "Salaries in 14 countries", top: 0.82 },
  { name: "Cloud", color: "#FF7A2E", icon: "◇", payee: "Nimbus Cloud", note: "Compute · eu-central", top: 0.71 },
  { name: "Marketing", color: "#FFA05C", icon: "✦", payee: "Adwave", note: "Search campaigns", top: 0.64 },
  { name: "Travel", color: "#FFC593", icon: "△", payee: "Skyline Air", note: "12 trips booked", top: 0.58 },
];
function Spend() {
  const [m, setM] = useState<Month>("Nov");
  const [on, setOn] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const id = window.setInterval(() => setOn((i) => (i + 1) % CATS.length), 2400);
    return () => window.clearInterval(id);
  }, [held]);
  const vals = Object.fromEntries(MONTHS[m] as unknown as [string, number][]);
  const prev = Object.fromEntries(
    MONTHS[m === "Nov" ? "Oct" : "Nov"] as unknown as [string, number][],
  );
  const total = CATS.reduce((a, c) => a + vals[c.name], 0);
  const prevTotal = CATS.reduce((a, c) => a + prev[c.name], 0);
  const delta = Math.round(((total - prevTotal) / prevTotal) * 100);
  const cat = CATS[on];

  // A wire from every row to the orb, measured so it meets the row exactly; the active pair lights up.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<{ w: number; h: number; l: string[]; r: string[] } | null>(null);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const draw = () => {
      const b = body.getBoundingClientRect();
      const orbEl = body.querySelector<HTMLElement>(".lg-orb");
      if (!orbEl) return;
      const orb = orbEl.getBoundingClientRect();
      // every wire ends on the dashed ring, aimed at the centre, so they fan in like spokes
      const cx = orb.left + orb.width / 2 - b.left;
      const cy = orb.top + orb.height / 2 - b.top;
      const rad = orb.width * 0.38;
      const wire = (x: number, y: number) => {
        const dx = x - cx;
        const dy = y - cy;
        const len = Math.hypot(dx, dy) || 1;
        const ex = cx + (dx / len) * rad;
        const ey = cy + (dy / len) * rad;
        const mx = (x + ex) / 2;
        return `M${x} ${y} C${mx} ${y} ${mx} ${ey} ${ex} ${ey}`;
      };
      const rows = (sel: string) =>
        Array.from(body.querySelectorAll<HTMLElement>(sel)).map((e) => e.getBoundingClientRect());
      setPaths({
        w: b.width,
        h: b.height,
        l: rows(".lg-flow-l li").map((r) => wire(r.right - b.left + 6, r.top + r.height / 2 - b.top)),
        r: rows(".lg-flow-r li")
          .filter((r) => r.width)
          .map((r) => {
            // drawn from the ring out to the payee, so the money runs outward
            const x = r.left - b.left - 6;
            const y = r.top + r.height / 2 - b.top;
            const dx = x - cx;
            const dy = y - cy;
            const len = Math.hypot(dx, dy) || 1;
            const sx = cx + (dx / len) * rad;
            const sy = cy + (dy / len) * rad;
            const mx = (x + sx) / 2;
            return `M${sx} ${sy} C${mx} ${sy} ${mx} ${y} ${x} ${y}`;
          }),
      });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(body);
    return () => ro.disconnect();
  }, []);

  const pick = (i: number) => {
    setHeld(true);
    setOn(i);
  };

  return (
    <div className="lg-spend">
      <div className="lg-d-head">
        <div className="lg-copy">
          <b className="lg-title">Every euro, to who got it.</b>
        </div>
        <div className="lg-d-side">
        <div className="lg-orb-total">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b
                key={m}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={FLUID}
              >
                €{total}k
              </motion.b>
            </AnimatePresence>
            <span className="lg-delta" data-up={delta >= 0 || undefined}>
              {delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}% vs {m === "Nov" ? "Oct" : "Nov"}
            </span>
          </div>
        <div className="lg-seg" role="radiogroup" aria-label="Month">
          <motion.span
            className="lg-seg-hl"
            initial={false}
            animate={{ x: m === "Oct" ? "0%" : "100%" }}
            transition={FLUID}
          />
          {(Object.keys(MONTHS) as Month[]).map((x) => (
            <button
              key={x}
              role="radio"
              aria-checked={m === x}
              data-on={m === x || undefined}
              onClick={() => setM(x)}
            >
              {x}
            </button>
          ))}
        </div>
        </div>
      </div>

      <div
        ref={bodyRef}
        className="lg-flow"
        onPointerLeave={() => setHeld(false)}
      >
        {paths && (
          <svg
            className="lg-wires"
            viewBox={`0 0 ${paths.w} ${paths.h}`}
            aria-hidden
          >
            {[...paths.l, ...paths.r].map((d, i) => (
              <path key={i} className="lg-wire-idle" d={d} />
            ))}
            {[paths.l[on], paths.r[on]].filter(Boolean).map((d, k) => (
              <g key={`${on}-${k}`}>
                <motion.path
                  d={d}
                  stroke={cat.color}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: k * 0.18 }}
                />
                {/* the money itself, running from the category, through the orb, to the payee */}
                <circle r="3.5" fill={cat.color} className="lg-wire-dot">
                  <animateMotion dur="1.4s" repeatCount="indefinite" path={d} begin={`${k * 0.7}s`} />
                </circle>
              </g>
            ))}
          </svg>
        )}

        <ul className="lg-flow-l" aria-label="Spend by category">
          {CATS.map((c, i) => (
            <motion.li
              key={c.name}
              data-on={on === i || undefined}
              animate={{ opacity: on === i ? 1 : 0.55, x: on === i ? 0 : -4 }}
              transition={FLUID}
              onPointerEnter={() => pick(i)}
              onClick={() => pick(i)}
            >
              <i style={{ background: c.color }}>{c.icon}</i>
              <b>{c.name}</b>
              <em>{Math.round((vals[c.name] / total) * 100)}%</em>
            </motion.li>
          ))}
        </ul>

        <div className="lg-orb-wrap">
          <div className="lg-orb" aria-hidden>
            <motion.span
              className="lg-orb-ring"
              animate={{ rotate: 360 }}
              transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
            />
            {/* OriginKit Cobalt Sprite: a glass orb with eyes, looking straight out; its core takes the colour of the category you're on. */}
            <CobaltSprite
              transparent
              face="eyes"
              blink={6}
              spriteColor={cat.color}
              follow="off"
              advanced={{ restX: 0, restY: 0, roll: 0, seamAngle: 0, seamTilt: 0, seamOffset: 0, lightAngle: 90 }}
              scale={92}
              frost={4}
              reach={12}
              lean={10}
              float={0}
            />
          </div>
        </div>

        <ul className="lg-flow-r" aria-label="Top payee per category">
          {CATS.map((c, i) => (
            <motion.li
              key={c.payee}
              data-on={on === i || undefined}
              animate={{ opacity: on === i ? 1 : 0.55, x: on === i ? 0 : 4 }}
              transition={FLUID}
              onPointerEnter={() => pick(i)}
              onClick={() => pick(i)}
            >
              <i>{c.payee[0]}</i>
              <b title={c.note}>{c.payee}</b>
              <strong>€{Math.round(vals[c.name] * c.top)}k</strong>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// E: approvals, as a little assistant: a white panel with the queue, and below it a glow with two eyes
// that watch the cursor and blink.
function Approvals() {
  const ref = useRef<HTMLDivElement>(null);
  const ex = useMotionValue(0);
  const ey = useMotionValue(0);
  const x = useSpring(ex, { stiffness: 120, damping: 16 });
  const y = useSpring(ey, { stiffness: 120, damping: 16 });
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      ex.set(
        Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 300)) *
          14,
      );
      ey.set(
        Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 300)) *
          8,
      );
    };
    // when the pointer rests or leaves, the eyes drift back to looking straight out
    let rest = 0;
    const front = () => {
      ex.set(0);
      ey.set(0);
    };
    const moveAndRest = (e: PointerEvent) => {
      move(e);
      window.clearTimeout(rest);
      rest = window.setTimeout(front, 1400);
    };
    const leave = () => front();
    window.addEventListener("pointermove", moveAndRest);
    document.documentElement.addEventListener("pointerleave", leave);
    const off = () => {
      window.removeEventListener("pointermove", moveAndRest);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.clearTimeout(rest);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return off;
    let t = 0;
    const loop = () => {
      setBlink(true);
      window.setTimeout(() => setBlink(false), 140);
      t = window.setTimeout(loop, 2600 + Math.random() * 2200);
    };
    t = window.setTimeout(loop, 1800);
    return () => {
      off();
      window.clearTimeout(t);
    };
  }, [ex, ey]);
  return (
    <div className="lg-e-in">
      <div className="lg-e-panel">
        <b>Mia&apos;s approvals</b>
        <span className="lg-e-meta">
          <span>
            <i /> 3 waiting
          </span>
          <span>45% faster</span>
          <a href="#review">review</a>
        </span>
      </div>
      <div ref={ref} className="lg-e-glow" aria-hidden>
        {/* OriginKit Fluid Field: a warm glow the assistant lives in. */}
        <FluidField
          background="#FFE8D6"
          baseColor="#FF8A3D"
          accentColor="#FFC9A0"
          speed={16}
          hover={70}
          style={{ minWidth: 0, minHeight: 0 }}
        />
        <motion.div className="lg-eyes" style={{ x, y }}>
          {[0, 1].map((i) => (
            <motion.i
              key={i}
              animate={{ scaleY: blink ? 0.12 : 1 }}
              transition={{ duration: 0.12 }}
            />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
