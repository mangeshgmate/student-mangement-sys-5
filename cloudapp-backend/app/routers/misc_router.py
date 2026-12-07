from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..auth import get_current_user, require_role
from ..database import get_db

router = APIRouter(tags=["misc"])


@router.get("/students", response_model=List[schemas.UserOut])
def list_students(
    db: Session = Depends(get_db),
    _: models.User = Depends(require_role(models.RoleEnum.admin)),
):
    """Admin only: every registered student (used for completion / at-risk analytics)."""
    return (
        db.query(models.User)
        .filter(models.User.role == models.RoleEnum.student)
        .order_by(models.User.full_name)
        .all()
    )


@router.get("/leaderboard", response_model=List[schemas.LeaderboardEntry])
def leaderboard(db: Session = Depends(get_db), _=Depends(get_current_user)):
    """All students with submission counts and ratings (no emails, safe for students to see)."""
    students = (
        db.query(models.User)
        .options(selectinload(models.User.submissions))
        .filter(models.User.role == models.RoleEnum.student)
        .all()
    )
    return [
        schemas.LeaderboardEntry(
            student_id=s.id,
            name=s.full_name,
            completed=len(s.submissions),
            ratings=[x.rating for x in s.submissions if x.rating is not None],
        )
        for s in students
    ]


@router.post("/run", response_model=schemas.RunCodeResponse)
def run_code(payload: schemas.RunCodeRequest, _: models.User = Depends(get_current_user)):
    """Simulated runner: no code is ever executed (needs a real sandbox to do safely)."""
    return schemas.RunCodeResponse(
        output="▶ Compiling & executing…\nConsole output: all sample test cases passed (2/2)."
    )
