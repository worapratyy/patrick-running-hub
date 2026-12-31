// Four common form faults. The runner on the other side of the comparison is the same stride with one thing changed (gait.js).
export const FORM = [
  { id: 'overstride', name: 'Overstriding', view: 'side', loads: ['quads', 'shins'], show: ['reach', 'knee'],
    look: 'The foot lands well ahead of the body, on the heel, with a nearly straight knee.',
    why: 'Each landing acts like a brake. The knee and shin take more of the impact, and you spend energy getting back up to speed.',
    check: 'Film yourself from the side and pause as the foot lands. The shin should be close to upright, not reaching forward.',
    fix: [['Quicker steps', 'Add about 5% to your cadence at the same pace. Use a metronome or a playlist.'], ['Land softly', 'Think “feet under hips” and try to run quietly.'], ['Do not force a forefoot landing', 'How far ahead you land matters more than which part touches first.']] },
  { id: 'hip-drop', name: 'Hip drop', view: 'back', loads: ['side-hip'], show: ['drop'],
    look: 'When one foot is down, the opposite side of the pelvis sinks. The waistband tilts with every step.',
    why: 'In one study of runners, hip drop was the movement most strongly linked with common injuries. It is a link, not proof of cause.',
    check: 'Film from behind late in a run, with a clear waistband. Look for a tilt when one foot is down.',
    fix: [['Quicker steps', 'A 10% higher cadence reduced hip drop in a small group of injured runners.'], ['Strengthen the side hip', 'Side planks, hip hitches and single-leg deadlifts, twice a week.'], ['Run tall', 'Imagine carrying your waistband level.']] },
  { id: 'low-cadence', name: 'Low cadence', view: 'side', loads: ['quads', 'calves', 'soleus'], show: ['cadence', 'step', 'bounce'],
    look: 'Fewer, longer, bouncier steps at the same speed. Watch the two runners drift out of step.',
    why: 'You fly higher and land harder. Shorter, quicker steps lower the load on the knee.',
    check: 'Count one foot for 30 seconds and multiply by four, or read it from your watch. Compare with your own usual number, not with 180.',
    fix: [['Small steps up', 'Raise your usual cadence by 5%, never more than 10%, and hold the pace steady.'], ['Use strides', '4–6 relaxed 15-second pick-ups after an easy run.'], ['Give it weeks', 'Practise for a few minutes at a time until it feels normal.']] },
  { id: 'waist-lean', name: 'Leaning from the waist', view: 'side', loads: ['back', 'glutes', 'hamstrings'], show: ['lean'],
    look: 'The trunk folds forward at the hips, with the bottom left behind and the head down.',
    why: 'The back, glutes and hamstrings must hold up the trunk on every landing, and your chest has less room to breathe.',
    check: 'From the side, ear, shoulder, hip and ankle should make one gently tilted line as you push off.',
    fix: [['Lean from the ankles', 'Stand tall, tip forward until you have to step, and run out of it.'], ['Look ahead', 'Eyes about 20–30 m down the road.'], ['Reset when tired', 'Every kilometre: stand tall, drop the shoulders, breathe out.']] },
];
export const LABELS = {
  cadence: ['Cadence', (v) => Math.round(v) + ' spm'], step: ['Step length', (v) => Math.round(v) + ' cm'], bounce: ['Bounce', (v) => v.toFixed(1) + ' cm'],
  reach: ['Ankle ahead of hip at landing', (v) => Math.round(v) + ' cm'], knee: ['Knee bend at landing', (v) => Math.round(v) + '°'],
  drop: ['Most hip drop', (v) => v.toFixed(1) + '°'], lean: ['Trunk lean', (v) => Math.round(v) + '°'],
};
