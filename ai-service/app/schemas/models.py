from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

# ---------------------------------------------------------------- admission


class AdmissionProfile(BaseModel):
    course: str | None = Field(default=None, max_length=100)
    exam: str | None = Field(default=None, max_length=60)
    score: float | None = Field(default=None, ge=0, le=100000)
    state: str | None = Field(default=None, max_length=80)
    budget_max_inr: int | None = Field(default=None, ge=0)
    pcm_percent: float | None = Field(default=None, ge=0, le=100)
    category: str | None = Field(default=None, max_length=40)


class Reference(BaseModel):
    id: str
    college_name: str
    city: str | None = None
    state: str | None = None
    course: str
    exam: str
    closing_percentile: float | None = None
    closing_year: int | None = None
    annual_fee_inr: int | None = None
    min_pcm_percent: float | None = None
    source_name: str
    source_url: str
    retrieved_on: str | None = None
    verified: bool = False


class AdmissionRecommendIn(BaseModel):
    profile: AdmissionProfile
    references: list[Reference] = Field(max_length=500)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class AdmissionChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)
    profile: AdmissionProfile
    references: list[Reference] = Field(default_factory=list, max_length=20)


class LLMChatOut(BaseModel):
    answer: str = Field(min_length=1, max_length=3000)
    cited_ids: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------- resume


class LLMResumeOut(BaseModel):
    summary: str = Field(max_length=600)
    strengths: list[str] = Field(default_factory=list, max_length=5)
    suggestions: list[dict] = Field(default_factory=list, max_length=6)


# ---------------------------------------------------------------- careers


class CareerIn(BaseModel):
    stage: str | None = None
    stream: str | None = None
    interests: list[str] = Field(default_factory=list, max_length=40)
    skills: list[str] = Field(default_factory=list, max_length=60)
    goals: list[str] = Field(default_factory=list, max_length=20)
    domains: list[str] = Field(default_factory=list, max_length=20)
    work_style: str | None = None
    experience_level: str | None = None


class LLMCareerNotes(BaseModel):
    notes: list[dict] = Field(default_factory=list, max_length=8)


# ---------------------------------------------------------------- learning


class LearningIn(BaseModel):
    career_goal: str = Field(min_length=2, max_length=100)
    current_skills: list[str] = Field(default_factory=list, max_length=60)
    weekly_hours: int = Field(default=6, ge=1, le=40)
    experience_level: str | None = None


# ---------------------------------------------------------------- interview


class QuestionsIn(BaseModel):
    kind: Literal["Technical internship", "College admission", "Behavioural"]
    target_role: str = Field(min_length=2, max_length=100)
    difficulty: Literal["Warm-up", "Standard", "Challenge me"] = "Standard"
    count: int = Field(default=6, ge=3, le=12)


class LLMQuestion(BaseModel):
    text: str = Field(min_length=15, max_length=300)
    focus: str = Field(max_length=60)
    key_concepts: list[str] = Field(min_length=2, max_length=5)


class LLMQuestions(BaseModel):
    questions: list[LLMQuestion] = Field(min_length=1, max_length=12)


class EvaluateIn(BaseModel):
    kind: str
    target_role: str = Field(max_length=100)
    difficulty: str = "Standard"
    question: str = Field(max_length=500)
    focus: str | None = None
    key_concepts: list = Field(default_factory=list, max_length=8)
    answer: str = Field(min_length=3, max_length=5000)


class LLMEval(BaseModel):
    summary: str = Field(max_length=500)
    strengths: list[str] = Field(default_factory=list, max_length=4)
    improvements: list[str] = Field(default_factory=list, max_length=4)
    answer_outline: list[str] = Field(default_factory=list, max_length=6)


# ---------------------------------------------------------------- performance


class AssessmentPoint(BaseModel):
    subject: str = Field(min_length=1, max_length=60)
    percent: float = Field(ge=0, le=100)
    date: str

    @field_validator("date")
    @classmethod
    def _iso(cls, v: str) -> str:
        from datetime import date

        date.fromisoformat(v[:10])
        return v[:10]


class PerformanceIn(BaseModel):
    assessments: list[AssessmentPoint] = Field(max_length=2000)
    attendance_percent: float | None = Field(default=None, ge=0, le=100)
