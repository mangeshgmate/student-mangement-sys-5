from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import require_role
from ..database import get_db
from ..models import utcnow
from ..serializers import submission_out

router = APIRouter(tags=["submissions"])


@router.post("/assignments/{assignment_id}/submit", response_model=schemas.SubmissionOut)
def submit_assignment(
    assignment_id: int,
    payload: schemas.SubmissionCreate,
    db: Session = Depends(get_db),
    student: models.User = Depends(require_role(models.RoleEnum.student)),
):
    assignment = db.get(models.Assignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    sub = (
        db.query(models.Submission)
        .filter(models.Submission.assignment_id == assignment_id, models.Submission.student_id == student.id)
        .first()
    )
    if sub is None:
        sub = models.Submission(assignment_id=assignment_id, student_id=student.id)
        db.add(sub)

    now = utcnow()
    sub.code = payload.code
    sub.submitted_at = now
    sub.late = now > assignment.deadline
    # Re-submissions are re-evaluated; existing feedback thread is kept.
    sub.rating = None
    sub.rated_at = None

    db.commit()
    db.refresh(sub)
    return submission_out(sub)


@router.patch("/submissions/{submission_id}/evaluate", response_model=schemas.SubmissionOut)
def evaluate_submission(
    submission_id: int,
    payload: schemas.EvaluationIn,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_role(models.RoleEnum.admin)),
):
    sub = db.get(models.Submission, submission_id)
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found")

    sub.rating = payload.rating
    sub.rated_at = utcnow()
    text = (payload.feedback or "").strip()
    if text:
        sub.feedback.append(models.Feedback(text=text, author=admin.full_name))

    db.commit()
    db.refresh(sub)
    return submission_out(sub)
