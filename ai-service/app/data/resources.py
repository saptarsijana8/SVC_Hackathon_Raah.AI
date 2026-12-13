"""Curated learning resources. Only top-level, well-known landing pages are listed (no deep links that may rot).
Learners should still verify availability; links are maintained by the Raah.AI team in this file."""

R = {
    "py_tutorial": {"title": "The Python Tutorial", "url": "https://docs.python.org/3/tutorial/", "publisher": "Python Software Foundation"},
    "cs50p": {"title": "CS50's Introduction to Programming with Python", "url": "https://cs50.harvard.edu/python/", "publisher": "Harvard CS50"},
    "cs50x": {"title": "CS50x: Introduction to Computer Science", "url": "https://cs50.harvard.edu/x/", "publisher": "Harvard CS50"},
    "kaggle_python": {"title": "Kaggle Learn: Python", "url": "https://www.kaggle.com/learn/python", "publisher": "Kaggle"},
    "kaggle_pandas": {"title": "Kaggle Learn: Pandas", "url": "https://www.kaggle.com/learn/pandas", "publisher": "Kaggle"},
    "kaggle_sql": {"title": "Kaggle Learn: Intro to SQL", "url": "https://www.kaggle.com/learn/intro-to-sql", "publisher": "Kaggle"},
    "kaggle_viz": {"title": "Kaggle Learn: Data Visualization", "url": "https://www.kaggle.com/learn/data-visualization", "publisher": "Kaggle"},
    "kaggle_ml": {"title": "Kaggle Learn: Intro to Machine Learning", "url": "https://www.kaggle.com/learn/intro-to-machine-learning", "publisher": "Kaggle"},
    "sqlbolt": {"title": "SQLBolt interactive lessons", "url": "https://sqlbolt.com/", "publisher": "SQLBolt"},
    "pg_tutorial": {"title": "PostgreSQL Tutorial (official docs)", "url": "https://www.postgresql.org/docs/current/tutorial.html", "publisher": "PostgreSQL Global Development Group"},
    "khan_stats": {"title": "Statistics and Probability", "url": "https://www.khanacademy.org/math/statistics-probability", "publisher": "Khan Academy"},
    "nptel": {"title": "NPTEL online courses", "url": "https://nptel.ac.in/", "publisher": "IITs and IISc (NPTEL)"},
    "mdn": {"title": "MDN: Learn web development", "url": "https://developer.mozilla.org/en-US/docs/Learn_web_development", "publisher": "Mozilla"},
    "jsinfo": {"title": "The Modern JavaScript Tutorial", "url": "https://javascript.info/", "publisher": "javascript.info"},
    "react": {"title": "React: Learn", "url": "https://react.dev/learn", "publisher": "Meta / React team"},
    "node": {"title": "Node.js: Learn", "url": "https://nodejs.org/en/learn", "publisher": "OpenJS Foundation"},
    "git": {"title": "Pro Git book", "url": "https://git-scm.com/book/en/v2", "publisher": "Git SCM"},
    "fcc": {"title": "freeCodeCamp curriculum", "url": "https://www.freecodecamp.org/learn", "publisher": "freeCodeCamp"},
    "sklearn": {"title": "scikit-learn User Guide", "url": "https://scikit-learn.org/stable/user_guide.html", "publisher": "scikit-learn"},
    "fastai": {"title": "Practical Deep Learning for Coders", "url": "https://course.fast.ai/", "publisher": "fast.ai"},
    "powerbi": {"title": "Power BI documentation and learning", "url": "https://learn.microsoft.com/en-us/power-bi/", "publisher": "Microsoft Learn"},
    "owasp": {"title": "OWASP Top Ten", "url": "https://owasp.org/www-project-top-ten/", "publisher": "OWASP Foundation"},
    "nng": {"title": "Nielsen Norman Group: UX articles", "url": "https://www.nngroup.com/articles/", "publisher": "Nielsen Norman Group"},
    "figma": {"title": "Figma Help Center", "url": "https://help.figma.com/", "publisher": "Figma"},
    "roadmap": {"title": "roadmap.sh developer roadmaps", "url": "https://roadmap.sh/", "publisher": "roadmap.sh"},
}


def res(*keys: str) -> list[dict]:
    return [R[k] for k in keys]
