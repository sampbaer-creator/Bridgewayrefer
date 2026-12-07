export const motionTiming = {
  data: 320, count: 240, countUp: 1400, feedback: 120, reveal: 240, instant: 0, stagger: 40, dataDelay: 80,
} as const;

const ease = [0.2, 0.75, 0.26, 1] as const;

export const motionPreset = {
  snappy: { type: "spring", stiffness: 430, damping: 34, mass: 0.85 },
  standard: { type: "spring", stiffness: 300, damping: 30, mass: 1 },
  gentle: { type: "spring", stiffness: 200, damping: 28, mass: 1 },
  data: { type: "tween", duration: motionTiming.data / 1000, ease },
  reveal: { type: "tween", duration: motionTiming.reveal / 1000, ease },
  count: { type: "tween", duration: motionTiming.count / 1000, ease },
  instant: { duration: motionTiming.instant },
} as const;

export const motionCssVariables = {
  "--bw-motion-data": `${motionTiming.data}ms`,
  "--bw-motion-feedback": `${motionTiming.feedback}ms`,
  "--bw-motion-reveal": `${motionTiming.reveal}ms`,
  "--bw-motion-stagger": `${motionTiming.stagger}ms`,
  "--bw-motion-ease": `cubic-bezier(${ease.join(",")})`,
};
