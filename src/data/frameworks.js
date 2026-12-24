export const SPEAKING_FRAMEWORKS = [
  {
    id: 'what-so-now',
    label: 'What · So What · Now What',
    shortLabel: 'What / So / Now',
    blurb: 'State the idea, explain why it matters, and end with a clear next step.',
    stages: [
      { label: 'What?', cue: 'Define or state the core observation simply.' },
      { label: 'So what?', cue: 'Why does it matter? Give stakes or meaning.' },
      { label: 'Now what?', cue: 'Actionable takeaway, challenge, or closing thought.' },
    ],
  },
  {
    id: 'prep',
    label: 'PREP',
    shortLabel: 'PREP',
    blurb: 'Sharp executive persuasion: Point, Reason, Example, Point.',
    stages: [
      { label: 'Point', cue: 'Lead directly with your clear stance or thesis.' },
      { label: 'Reason', cue: 'Give the strongest single reason it holds true.' },
      { label: 'Example', cue: 'Anchor it with a concrete story, case, or fact.' },
      { label: 'Point', cue: 'Restate your core point to land firmly.' },
    ],
  },
  {
    id: 'pitch',
    label: 'Pitch Arc',
    shortLabel: 'Pitch',
    blurb: 'Persuasive pitch flow: Hook, Problem, Solution, Ask.',
    stages: [
      { label: 'Hook', cue: 'Open with a surprising fact, tension, or crisp claim.' },
      { label: 'Problem', cue: 'Who hurts today, and what is broken right now?' },
      { label: 'Solution', cue: 'How your approach wins and why it works.' },
      { label: 'Ask', cue: 'Leave one crisp takeaway or next step.' },
    ],
  },
  {
    id: 'story',
    label: 'Story Arc',
    shortLabel: 'Story',
    blurb: 'Vivid storytelling: Setup, Tension, Turn, Takeaway.',
    stages: [
      { label: 'Setup', cue: 'Place the listener in a specific moment or scene.' },
      { label: 'Tension', cue: 'Introduce the obstacle, conflict, or doubt.' },
      { label: 'Turn', cue: 'What shifted? The choice, insight, or surprise.' },
      { label: 'Takeaway', cue: 'Zoom out to the truth the story leaves behind.' },
    ],
  },
  {
    id: 'star',
    label: 'STAR',
    shortLabel: 'STAR',
    blurb: 'Structured experience recall: Situation, Task, Action, Result.',
    stages: [
      { label: 'Situation', cue: 'Set the context quickly in 1–2 sentences.' },
      { label: 'Task', cue: 'Clarify what was specifically on your shoulders.' },
      { label: 'Action', cue: 'Walk through the decisive moves you made.' },
      { label: 'Result', cue: 'Share the measurable outcome or lesson.' },
    ],
  },
  {
    id: 'freeform',
    label: 'Freeform',
    shortLabel: 'Freeform',
    blurb: 'No stage prompts on screen — pure unscripted speaking flow.',
    stages: [],
  },
];

export function getFramework(id) {
  return SPEAKING_FRAMEWORKS.find((f) => f.id === id) || SPEAKING_FRAMEWORKS[0];
}

export function getStageProgressIndex(remainingSeconds, totalSeconds, stageCount, isDone) {
  if (stageCount <= 0) return 0;
  if (isDone || remainingSeconds <= 0) return stageCount;
  const elapsed = Math.max(0, totalSeconds - remainingSeconds);
  const ratio = totalSeconds > 0 ? elapsed / totalSeconds : 0;
  const hitCount = Math.min(stageCount, Math.floor(ratio * stageCount) + 1);
  return Math.max(1, hitCount);
}
