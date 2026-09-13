import type { Exercise } from "@/lib/shared/types";
import { getExerciseGuide, type ExerciseGuideKind } from "@/lib/shared/exerciseGuide";

export function ExerciseGuide({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  const guide = getExerciseGuide(exercise);

  return (
    <div className={compact ? "exercise-guide compact" : "exercise-guide"} aria-label={`${exercise.name} 动作教学图卡`}>
      <div className="guide-frames">
        {guide.frames.map((frame, index) => (
          <div className="guide-frame" key={`${frame.title}-${index}`}>
            <GuideFigure kind={guide.kind} phase={index} />
            <strong>{index + 1}. {frame.title}</strong>
            <span>{frame.text}</span>
          </div>
        ))}
      </div>

      {!compact ? (
        <div className="guide-cues">
          {guide.cues.map((cue) => (
            <span key={cue}>{cue}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function GuideFigure({ kind, phase }: { kind: ExerciseGuideKind; phase: number }) {
  switch (kind) {
    case "pull":
      return <PullFigure phase={phase} />;
    case "row":
      return <RowFigure phase={phase} />;
    case "squat":
      return <SquatFigure phase={phase} />;
    case "hinge":
      return <HingeFigure phase={phase} />;
    case "hip":
      return <HipFigure phase={phase} />;
    case "shoulder":
      return <ShoulderFigure phase={phase} />;
    case "arm":
      return <ArmFigure phase={phase} />;
    case "core":
      return <CoreFigure phase={phase} />;
    case "cardio":
      return <CardioFigure phase={phase} />;
    case "anaerobic":
      return <AnaerobicFigure phase={phase} />;
    case "stretch":
      return <StretchFigure phase={phase} />;
    default:
      return <PressFigure phase={phase} />;
  }
}

function PressFigure({ phase }: { phase: number }) {
  const barY = [47, 74, 44][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Bench />
      <Head cx={38} cy={46} />
      <path className="guide-body" d="M47 52 L78 52" />
      <path className="guide-limb" d={`M56 51 L70 ${barY + 4} M74 51 L86 ${barY + 4}`} />
      <path className="guide-equipment" d={`M50 ${barY} H98`} />
      <Arrow x1={74} y1={72} x2={74} y2={44} active={phase === 2} />
    </svg>
  );
}

function PullFigure({ phase }: { phase: number }) {
  const headY = [58, 42, 62][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <path className="guide-equipment" d="M26 18 H94" />
      <Head cx={60} cy={headY} />
      <path className="guide-body" d={`M60 ${headY + 8} L60 72`} />
      <path className="guide-limb" d={`M43 20 L54 ${headY + 14} M77 20 L66 ${headY + 14}`} />
      <path className="guide-limb muted" d={`M54 72 L43 82 M66 72 L77 82`} />
      <Arrow x1={92} y1={68} x2={92} y2={34} active={phase === 1} />
    </svg>
  );
}

function RowFigure({ phase }: { phase: number }) {
  const handX = [84, 62, 86][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={34} cy={36} />
      <path className="guide-body" d="M44 43 L72 54" />
      <path className="guide-limb" d={`M64 52 L${handX} 46`} />
      <path className="guide-equipment" d={`M${handX - 8} 46 H${handX + 16}`} />
      <path className="guide-limb muted" d="M67 56 L50 76 M69 56 L86 76" />
      <Arrow x1={90} y1={38} x2={64} y2={45} active={phase === 1} />
    </svg>
  );
}

function SquatFigure({ phase }: { phase: number }) {
  const headY = [29, 47, 29][phase];
  const hipY = [51, 64, 51][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={60} cy={headY} />
      <path className="guide-body" d={`M60 ${headY + 8} L60 ${hipY}`} />
      <path className="guide-equipment" d={`M38 ${headY + 16} H82`} />
      <path className="guide-limb" d={`M60 ${hipY} L43 78 M60 ${hipY} L77 78`} />
      <Arrow x1={94} y1={28} x2={94} y2={62} active={phase === 1} />
    </svg>
  );
}

function HingeFigure({ phase }: { phase: number }) {
  const torsoEnd = phase === 1 ? "78 48" : "64 38";
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={48} cy={30} />
      <path className="guide-body" d={`M54 38 L${torsoEnd}`} />
      <path className="guide-limb" d="M76 49 L55 78 M77 49 L91 78" />
      <path className="guide-limb muted" d="M72 48 L78 66" />
      <path className="guide-equipment" d="M60 68 H98" />
      <Arrow x1={34} y1={66} x2={54} y2={39} active={phase === 1} />
    </svg>
  );
}

function HipFigure({ phase }: { phase: number }) {
  const hipY = [62, 42, 54][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Bench />
      <Head cx={28} cy={45} />
      <path className="guide-body" d={`M38 52 L70 ${hipY}`} />
      <path className="guide-limb" d={`M70 ${hipY} L92 72 M70 ${hipY} L50 72`} />
      <path className="guide-equipment" d={`M56 ${hipY - 5} H84`} />
      <Arrow x1={82} y1={66} x2={82} y2={38} active={phase === 1} />
    </svg>
  );
}

function ShoulderFigure({ phase }: { phase: number }) {
  const handY = [45, 26, 54][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={60} cy={30} />
      <path className="guide-body" d="M60 39 L60 66" />
      <path className="guide-limb" d={`M50 45 L44 ${handY} M70 45 L76 ${handY}`} />
      <path className="guide-equipment" d={`M38 ${handY} H50 M70 ${handY} H82`} />
      <path className="guide-limb muted" d="M60 66 L47 80 M60 66 L73 80" />
      <Arrow x1={93} y1={55} x2={93} y2={25} active={phase === 1} />
    </svg>
  );
}

function ArmFigure({ phase }: { phase: number }) {
  const hand = phase === 1 ? "78 42" : "82 68";
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={52} cy={29} />
      <path className="guide-body" d="M52 38 L52 66" />
      <path className="guide-limb" d={`M58 45 L68 54 L${hand}`} />
      <path className="guide-equipment" d={`M${phase === 1 ? 74 : 78} ${phase === 1 ? 39 : 68} H${phase === 1 ? 88 : 92}`} />
      <path className="guide-limb muted" d="M52 66 L42 80 M52 66 L64 80" />
      <Arrow x1={94} y1={68} x2={82} y2={42} active={phase === 1} />
    </svg>
  );
}

function CoreFigure({ phase }: { phase: number }) {
  const body = phase === 1 ? "M30 63 L55 44 L88 62" : "M28 65 L58 58 L92 65";
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={phase === 1 ? 44 : 32} cy={phase === 1 ? 42 : 58} />
      <path className="guide-body" d={body} />
      <path className="guide-limb muted" d="M58 59 L76 76 M58 59 L42 76" />
      <Arrow x1={36} y1={66} x2={50} y2={44} active={phase === 1} />
    </svg>
  );
}

function CardioFigure({ phase }: { phase: number }) {
  const offset = [0, 9, -3][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={49 + offset} cy={30} />
      <path className="guide-body" d={`M${49 + offset} 39 L${60 + offset} 58`} />
      <path className="guide-limb" d={`M58 ${58} L${36 + offset} 78 M58 58 L${82 + offset} 76`} />
      <path className="guide-limb muted" d={`M54 45 L${35 + offset} 52 M58 46 L${78 + offset} 42`} />
      <Arrow x1={84} y1={36} x2={100} y2={36} active={phase === 1} />
    </svg>
  );
}

function AnaerobicFigure({ phase }: { phase: number }) {
  if (phase === 0) return <SquatFigure phase={1} />;
  if (phase === 1) return <CoreFigure phase={0} />;
  return <CardioFigure phase={1} />;
}

function StretchFigure({ phase }: { phase: number }) {
  const reach = [66, 86, 80][phase];
  return (
    <svg viewBox="0 0 120 86" role="img" aria-hidden="true">
      <Floor />
      <Head cx={38} cy={42} />
      <path className="guide-body" d="M48 51 L68 62" />
      <path className="guide-limb" d={`M60 55 L${reach} 38`} />
      <path className="guide-limb muted" d="M68 62 L92 75 M68 62 L44 76" />
      <Arrow x1={66} y1={52} x2={88} y2={36} active={phase === 1} />
    </svg>
  );
}

function Head({ cx, cy }: { cx: number; cy: number }) {
  return <circle className="guide-head" cx={cx} cy={cy} r="7" />;
}

function Floor() {
  return <path className="guide-floor" d="M18 79 H102" />;
}

function Bench() {
  return (
    <>
      <path className="guide-floor" d="M20 73 H100" />
      <path className="guide-equipment muted" d="M25 58 H78" />
    </>
  );
}

function Arrow({ x1, y1, x2, y2, active }: { x1: number; y1: number; x2: number; y2: number; active: boolean }) {
  return (
    <g>
      <path className={active ? "guide-arrow active" : "guide-arrow"} d={`M${x1} ${y1} L${x2} ${y2}`} />
      <circle className={active ? "guide-arrow-tip active" : "guide-arrow-tip"} cx={x2} cy={y2} r="2.6" />
    </g>
  );
}
