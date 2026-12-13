from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.core.config import get_settings
from app.core.security import require_internal_token
from app.ml import performance
from app.schemas.models import (AdmissionChatIn, AdmissionRecommendIn, CareerIn, EvaluateIn, LearningIn, PerformanceIn, QuestionsIn)
from app.services import admission, careers, interview, learning, llm, resume

router = APIRouter(dependencies=[Depends(require_internal_token)])


@router.post("/v1/admission/recommend")
def admission_recommend(body: AdmissionRecommendIn):
    return admission.recommend(body)


@router.post("/v1/admission/chat")
def admission_chat(body: AdmissionChatIn):
    return admission.chat(body)


@router.post("/v1/resume/analyze")
def resume_analyze(file: UploadFile = File(...), target_role: str | None = Form(default=None), job_description: str | None = Form(default=None)):
    limit = get_settings().max_resume_mb * 1024 * 1024
    data = file.file.read(limit + 1)  # sync endpoint runs in the thread pool, so blocking parse/LLM calls do not stall the event loop
    if len(data) > limit:
        raise HTTPException(status_code=422, detail=f"File is larger than {get_settings().max_resume_mb} MB")
    try:
        text = resume.extract_text(data, file.filename or "")
    except resume.ResumeError as e:
        raise HTTPException(status_code=422, detail=str(e))
    return resume.analyze(text, (target_role or "")[:100] or None, (job_description or "")[:8000] or None)


@router.post("/v1/careers/recommend")
def careers_recommend(body: CareerIn):
    return careers.recommend(body)


@router.get("/v1/learning/goals")
def learning_goals():
    return {"goals": learning.goals()}


@router.post("/v1/learning/generate")
def learning_generate(body: LearningIn):
    try:
        return learning.generate(body)
    except learning.UnknownGoal as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.post("/v1/interview/questions")
def interview_questions(body: QuestionsIn):
    res = interview.questions(body)
    if not res["questions"]:
        raise HTTPException(status_code=422, detail="No questions available for this combination yet")
    return res


@router.post("/v1/interview/evaluate")
def interview_evaluate(body: EvaluateIn):
    return interview.evaluate(body)


@router.post("/v1/performance/predict")
def performance_predict(body: PerformanceIn):
    return performance.predict(body)
