from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..auth import get_current_user, require_role
from ..database import get_db
from ..serializers import assignment_out

router = APIRouter(prefix="/assignments", tags=["assignments"])

_SUB_LOAD = (
    selectinload(models.Assignment.submissions).selectinload(models.Submission.student),
    selectinload(models.Assignment.submissions).selectinload(models.Submission.feedback),
)


def _visible_submissions(a: models.Assignment, user: models.User):
    if user.role == models.RoleEnum.admin:
        return list(a.submissions)
    return [s for s in a.submissions if s.student_id == user.id]


@router.post("", response_model=schemas.AssignmentOut, status_code=201)
def create_assignment(
    payload: schemas.AssignmentCreate,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_role(models.RoleEnum.admin)),
):
    a = models.Assignment(
        title=payload.title.strip(),
        language=payload.language,
        description=payload.description.strip(),
        deadline=payload.deadline,
        created_by=admin.id,
    )
    db.add(a)
    db.commit()
    db.refresh(a)
    return assignment_out(a, [])


@router.get("", response_model=List[schemas.AssignmentOut])
def list_assignments(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    rows = (
        db.query(models.Assignment)
        .options(*_SUB_LOAD)
        .order_by(models.Assignment.created_at.desc())
        .all()
    )
    return [assignment_out(a, _visible_submissions(a, user)) for a in rows]


@router.get("/{assignment_id}", response_model=schemas.AssignmentOut)
def get_assignment(assignment_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    a = db.query(models.Assignment).options(*_SUB_LOAD).filter(models.Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return assignment_out(a, _visible_submissions(a, user))
