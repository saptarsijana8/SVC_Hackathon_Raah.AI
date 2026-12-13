// Course names are written many ways ("B.Tech CSE", "B.E. Computer Science and Engineering"). Expand a student's
// course into search terms that appear in stored course names.
const GROUPS: [RegExp, string[]][] = [
  [/\b(cse|cs|computer|comp)\b/i, ["computer science", "computer engineering", "cse"]],
  [/\b(ai|artificial|data science|ml|machine learning)\b/i, ["artificial intelligence", "data science", "machine learning"]],
  [/\b(it|information technology)\b/i, ["information technology"]],
  [/\b(ece|electronics|communication)\b/i, ["electronics", "communication"]],
  [/\b(eee|electrical)\b/i, ["electrical"]],
  [/\b(mech|mechanical)\b/i, ["mechanical"]],
  [/\b(civil)\b/i, ["civil"]],
];
export function courseTerms(course: string): string[] {
  const hits = GROUPS.filter(([re]) => re.test(course)).flatMap(([, t]) => t);
  if (hits.length) return [...new Set(hits)];
  const words = course.toLowerCase().replace(/b\.?\s?tech|b\.?\s?e\b|\./g, " ").split(/\s+/).filter((w) => w.length > 2);
  return words.length ? words : [course];
}
