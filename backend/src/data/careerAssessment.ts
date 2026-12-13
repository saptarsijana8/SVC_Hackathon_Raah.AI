// Career assessment questions. Each option maps to interest tags the AI service understands.
// Tags: technology, data, design, business, communication, science, helping, building, research, leadership
export interface AssessmentOption { id: string; label: string; tags: string[] }
export interface AssessmentQuestion { id: string; prompt: string; maxChoices: number; options: AssessmentOption[]; workStyle?: boolean }

export const careerAssessment: AssessmentQuestion[] = [
  { id: "satisfying_work", prompt: "Which kind of work sounds most satisfying?", maxChoices: 3, options: [
    { id: "tech_problem", label: "Solving a tricky technical problem", tags: ["technology", "building"] },
    { id: "explain", label: "Explaining ideas clearly to others", tags: ["communication", "helping"] },
    { id: "design_ux", label: "Designing something people enjoy using", tags: ["design", "technology"] },
    { id: "patterns", label: "Finding patterns in data", tags: ["data", "research"] },
    { id: "organise", label: "Organising people around a goal", tags: ["leadership", "business"] },
  ] },
  { id: "free_time", prompt: "What do you naturally do in your free time?", maxChoices: 3, options: [
    { id: "tinker", label: "Build or tinker with things", tags: ["building", "technology"] },
    { id: "sketch", label: "Draw, edit or create visuals", tags: ["design"] },
    { id: "read_science", label: "Read or watch science and how-things-work content", tags: ["science", "research"] },
    { id: "lead_club", label: "Organise events or lead a club", tags: ["leadership", "business"] },
    { id: "help_friends", label: "Help friends understand or solve problems", tags: ["helping", "communication"] },
  ] },
  { id: "subjects", prompt: "Which school subjects do you enjoy most?", maxChoices: 3, options: [
    { id: "maths", label: "Mathematics", tags: ["data", "technology"] },
    { id: "science_sub", label: "Physics, Chemistry or Biology", tags: ["science", "research"] },
    { id: "cs", label: "Computer Science", tags: ["technology", "building"] },
    { id: "lang", label: "Languages and Literature", tags: ["communication"] },
    { id: "social", label: "Economics, Business or Social Studies", tags: ["business", "leadership"] },
  ] },
  { id: "strength", prompt: "People often say you are good at…", maxChoices: 2, options: [
    { id: "logic", label: "Thinking logically", tags: ["technology", "data"] },
    { id: "listen", label: "Listening and understanding people", tags: ["helping", "communication"] },
    { id: "creative", label: "Coming up with creative ideas", tags: ["design", "building"] },
    { id: "plan", label: "Planning and getting things done", tags: ["leadership", "business"] },
  ] },
  { id: "impact", prompt: "What kind of impact matters most to you?", maxChoices: 2, options: [
    { id: "products", label: "Building products many people use", tags: ["technology", "building", "business"] },
    { id: "insights", label: "Uncovering insights that guide decisions", tags: ["data", "research"] },
    { id: "people", label: "Directly improving people's lives", tags: ["helping"] },
    { id: "discover", label: "Discovering something new", tags: ["science", "research"] },
  ] },
  { id: "work_style", prompt: "How do you prefer to work?", maxChoices: 1, workStyle: true, options: [
    { id: "Collaborative", label: "In a team, talking things through", tags: [] },
    { id: "Independent", label: "On my own, with deep focus", tags: [] },
    { id: "Flexible mix", label: "A bit of both", tags: [] },
  ] },
];

export function answersToProfile(answers: Record<string, string[]>) {
  const tags = new Map<string, number>();
  let workStyle: string | undefined;
  for (const q of careerAssessment) {
    for (const optId of answers[q.id] ?? []) {
      const opt = q.options.find((o) => o.id === optId);
      if (!opt) continue;
      if (q.workStyle) workStyle = opt.id;
      for (const t of opt.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
    }
  }
  const interests = [...tags.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  return { interests, workStyle };
}
