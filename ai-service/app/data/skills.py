"""Skill taxonomy for resume analysis: canonical skill -> aliases (all lowercase)."""
SKILLS: dict[str, list[str]] = {
    "python": ["python"], "java": ["java"], "javascript": ["javascript", "js", "ecmascript"], "typescript": ["typescript"],
    "c++": ["c++", "cpp"], "c": [" c programming", "c language"], "sql": ["sql", "mysql", "postgresql", "postgres", "sqlite"],
    "html": ["html", "html5"], "css": ["css", "css3", "tailwind"], "react": ["react", "reactjs", "react.js"],
    "node.js": ["node.js", "nodejs", "express"], "git": ["git", "github", "gitlab"], "apis": ["rest api", "restful", "api", "apis", "fastapi", "flask"],
    "data structures": ["data structures", "algorithms", "dsa"], "machine learning": ["machine learning", "scikit-learn", "sklearn", "ml"],
    "deep learning": ["deep learning", "neural network", "tensorflow", "pytorch"], "pandas": ["pandas", "numpy"],
    "statistics": ["statistics", "statistical", "probability"], "data visualization": ["data visualization", "data visualisation", "matplotlib", "tableau", "power bi", "seaborn"],
    "excel": ["excel", "spreadsheet"], "figma": ["figma"], "ux": ["ux", "user research", "usability", "wireframe", "prototype"],
    "docker": ["docker", "kubernetes"], "linux": ["linux", "bash", "shell"], "testing": ["unit test", "pytest", "jest", "testing", "test cases"],
    "communication": ["communication", "presentation", "public speaking"], "teamwork": ["teamwork", "collaborat", "team lead", "led a team"],
    "problem solving": ["problem solving", "problem-solving", "analytical"], "leadership": ["leadership", "captain", "president", "organised", "organized"],
    "firebase": ["firebase"], "mongodb": ["mongodb"], "android": ["android", "kotlin", "flutter"], "security": ["cybersecurity", "security", "owasp", "encryption"],
}

ROLE_SKILLS: dict[str, list[str]] = {
    "software": ["python", "java", "javascript", "git", "data structures", "apis", "sql", "testing", "problem solving"],
    "web": ["html", "css", "javascript", "react", "node.js", "git", "apis", "typescript"],
    "data": ["python", "sql", "statistics", "pandas", "data visualization", "excel", "communication"],
    "machine learning": ["python", "machine learning", "statistics", "pandas", "deep learning", "data structures"],
    "design": ["figma", "ux", "html", "css", "communication", "teamwork"],
    "security": ["security", "linux", "python", "git", "problem solving"],
    "product": ["communication", "leadership", "teamwork", "statistics", "excel", "ux"],
}
ROLE_KEYS = {"software": ["software", "developer", "sde", "engineer", "backend", "intern"], "web": ["web", "frontend", "front-end", "full stack", "full-stack", "react"],
             "data": ["data analyst", "analyst", "analytics", "business intelligence"], "machine learning": ["machine learning", "ml", "data scientist", "ai "],
             "design": ["design", "ux", "ui"], "security": ["security", "cyber"], "product": ["product", "manager"]}
