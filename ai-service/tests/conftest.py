import os

os.environ["AI_INTERNAL_TOKEN"] = "test-internal-token-123456"
os.environ["LLM_PROVIDER"] = ""
from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402

import pytest  # noqa: E402

get_settings.cache_clear()
H = {"X-Internal-Token": "test-internal-token-123456"}


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def headers():
    return H


def make_pdf(text_lines: list[str]) -> bytes:
    """Build a minimal valid single-page text PDF without extra dependencies."""
    esc = lambda s: s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    content = "BT /F1 11 Tf 40 780 Td 14 TL\n" + "\n".join(f"({esc(l)}) Tj T*" for l in text_lines) + "\nET"
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(content)} >>\nstream\n{content}\nendstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out, offs = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += f"{i} 0 obj\n{o}\nendobj\n".encode("latin-1")
    xref = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    return out + f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()


RESUME_LINES = ["Education", "CBSE Class 12 Science PCM 82 percent", "Skills", "Python SQL Git HTML CSS", "Projects",
                "- Built a Python weather dashboard using a public API for 12 cities", "- Developed a marks calculator used by 30 classmates",
                "- Created a college shortlist tool with SQL storage", "Certifications", "Python course certificate", "contact aarav@example.com"]
