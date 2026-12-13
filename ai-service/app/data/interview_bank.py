"""Curated interview questions. `key_concepts` is the evaluation basis: concept groups an answer is checked against.
Each concept is (label, [keywords...]); an answer 'covers' a concept if any keyword appears."""

BANK = [
    # --- Technical (software / general CS)
    dict(kind="Technical internship", level=1, focus="Programming basics", text="What is the difference between a list and a dictionary in Python, and when would you use each?",
         concepts=[("ordered sequence", ["ordered", "index", "sequence"]), ("key-value lookup", ["key", "value", "lookup", "mapping"]), ("a concrete use case", ["for example", "e.g", "such as", "use a"])]),
    dict(kind="Technical internship", level=1, focus="Programming basics", text="Explain what a function is and why we use functions in programs.",
         concepts=[("reuse", ["reuse", "repeat", "again"]), ("abstraction or readability", ["readab", "abstract", "organis", "organiz", "modular"]), ("parameters or return values", ["parameter", "argument", "return"])]),
    dict(kind="Technical internship", level=1, focus="Version control", text="What problem does Git solve, and what is the difference between a commit and a branch?",
         concepts=[("history/tracking changes", ["history", "track", "version"]), ("commit as a snapshot", ["snapshot", "commit"]), ("branch for parallel work", ["parallel", "branch", "isolate", "feature"])]),
    dict(kind="Technical internship", level=2, focus="Databases", text="What is the difference between SQL joins such as INNER JOIN and LEFT JOIN? Give a small example.",
         concepts=[("inner join returns only matches", ["only", "match", "both tables", "common"]), ("left join keeps all rows from the left table", ["all rows", "left table", "null", "keeps"]), ("an example", ["for example", "e.g", "students", "orders", "table"])]),
    dict(kind="Technical internship", level=2, focus="Problem solving", text="How would you check whether a string is a palindrome? Describe your approach and its time complexity.",
         concepts=[("compare with reverse or two pointers", ["reverse", "two pointer", "two-pointer", "start and end"]), ("handle case/spaces", ["lowercase", "case", "ignore", "space", "punctuation"]), ("time complexity O(n)", ["o(n)", "linear", "time complexity"])]),
    dict(kind="Technical internship", level=2, focus="Web basics", text="What happens, at a high level, when you type a URL into a browser and press Enter?",
         concepts=[("DNS resolution", ["dns", "ip address"]), ("HTTP request/response", ["http", "request", "response", "server"]), ("browser renders HTML/CSS/JS", ["render", "html", "css", "javascript"])]),
    dict(kind="Technical internship", level=3, focus="Software design", text="How would you design a simple URL shortener? Mention storage, how short codes are generated and one failure case you would handle.",
         concepts=[("mapping from code to URL stored in a database", ["database", "store", "mapping", "key-value", "table"]), ("unique code generation", ["hash", "base62", "random", "counter", "unique", "collision"]), ("a failure/edge case", ["collision", "invalid", "expired", "duplicate", "rate limit", "not found"])]),
    dict(kind="Technical internship", level=3, focus="Debugging", text="Your program works on your laptop but crashes on a friend's computer. How do you investigate?",
         concepts=[("reproduce and read the error", ["reproduce", "error message", "traceback", "log"]), ("compare environments/versions", ["version", "environment", "dependenc", "os", "config"]), ("isolate by narrowing down", ["isolate", "narrow", "minimal", "step by step", "bisect"])]),
    dict(kind="Technical internship", level=2, focus="Project depth", text="Tell me about a project where you solved a difficult technical problem. What did you try first, and what changed because of your work?",
         concepts=[("the situation/problem", ["problem", "challenge", "issue", "situation"]), ("your own actions", ["i built", "i created", "i wrote", "i implemented", "i designed", "my role", "i decided"]), ("a concrete result", ["result", "reduced", "improved", "increased", "%", "faster", "outcome"])]),
    # --- Behavioural
    dict(kind="Behavioural", level=1, focus="Teamwork", text="Tell me about a time you worked in a team. What was your role?",
         concepts=[("the situation", ["team", "project", "group"]), ("your role/actions", ["i was", "i did", "my role", "i handled", "i took"]), ("result or learning", ["result", "learn", "outcome", "success", "completed"])]),
    dict(kind="Behavioural", level=2, focus="Handling difficulty", text="Describe a time you faced a setback or made a mistake. How did you respond?",
         concepts=[("honest description of the mistake", ["mistake", "setback", "failed", "wrong", "went wrong"]), ("what you did to fix it", ["fix", "solved", "corrected", "decided", "asked", "tried"]), ("what you learned", ["learn", "learned", "next time", "now i", "realised", "realized"])]),
    dict(kind="Behavioural", level=2, focus="Time management", text="How do you manage your time when you have several deadlines close together?",
         concepts=[("prioritisation", ["priorit", "important", "urgent"]), ("a plan or tools", ["plan", "schedule", "calendar", "list", "timetable"]), ("an example", ["for example", "e.g", "during", "last"])]),
    dict(kind="Behavioural", level=3, focus="Leadership", text="Tell me about a time you helped others or took initiative without being asked.",
         concepts=[("the situation", ["noticed", "situation", "when"]), ("the action you took", ["i organised", "i organized", "i started", "i suggested", "i offered", "i led", "i took"]), ("impact on others", ["helped", "result", "improved", "team", "everyone"])]),
    # --- College admission
    dict(kind="College admission", level=1, focus="Motivation", text="Why do you want to pursue this course?",
         concepts=[("genuine interest", ["interest", "passion", "curious", "enjoy", "fascinated"]), ("evidence from your experience", ["project", "learned", "built", "read", "competition", "experience"]), ("future direction", ["career", "future", "goal", "want to"])]),
    dict(kind="College admission", level=2, focus="Fit", text="Why this college or program, and what will you contribute to it?",
         concepts=[("specific reasons about the program", ["faculty", "curriculum", "lab", "program", "course", "research", "club"]), ("your contribution", ["contribute", "bring", "participate", "join", "help"]), ("personal link", ["my", "i have", "i am"])]),
    dict(kind="College admission", level=2, focus="Self-awareness", text="Tell us about a challenge you overcame and what it taught you.",
         concepts=[("the challenge", ["challenge", "difficult", "problem", "struggle"]), ("your actions", ["i decided", "i worked", "i tried", "i asked", "i practised", "i practiced"]), ("what you learned", ["learn", "taught", "now i", "realised", "realized"])]),
    dict(kind="College admission", level=3, focus="Goals", text="Where do you see yourself five years after this course, and how does it connect to your interests?",
         concepts=[("a specific goal", ["want to", "aim", "plan", "become", "work as"]), ("link to the course", ["course", "degree", "skills", "learn", "study"]), ("flexibility or learning mindset", ["explore", "open", "learn", "adapt", "may change"])]),
]
