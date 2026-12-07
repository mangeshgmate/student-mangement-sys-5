from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user, require_role
from ..database import get_db

router = APIRouter(prefix="/announcements", tags=["announcements"])


@router.get("", response_model=List[schemas.AnnouncementOut])
def list_announcements(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(models.Announcement).order_by(models.Announcement.created_at.desc()).all()


@router.post("", response_model=schemas.AnnouncementOut, status_code=201)
def create_announcement(
    payload: schemas.AnnouncementCreate,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_role(models.RoleEnum.admin)),
):
    item = models.Announcement(
        title=payload.title.strip(),
        message=payload.message.strip(),
        priority=payload.priority,
        created_by=admin.id,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{announcement_id}", status_code=204)
def delete_announcement(
    announcement_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(require_role(models.RoleEnum.admin)),
):
    item = db.get(models.Announcement, announcement_id)
    if not item:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.delete(item)
    db.commit()
    return Response(status_code=204)
