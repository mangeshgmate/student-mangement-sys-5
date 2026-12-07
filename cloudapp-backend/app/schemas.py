from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .models import PriorityEnum, RoleEnum


# ---------- Auth / users ----------
class UserRegister(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    confirm_password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: RoleEnum


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Assignments ----------
class AssignmentCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    language: str = Field(min_length=1, max_length=50)
    description: str = Field(min_length=1)
    deadline: datetime  # ISO-8601; the frontend sends UTC ("...Z")


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str
    author: str
    created_at: datetime


class SubmissionOut(BaseModel):
    id: int
    assignment_id: int
    student_id: int
    student_name: str
    student_email: str
    code: str
    submitted_at: datetime
    late: bool
    rating: Optional[float]
    rated_at: Optional[datetime]
    feedback: List[FeedbackOut]


class AssignmentOut(BaseModel):
    id: int
    title: str
    language: str
    description: str
    deadline: datetime
    created_at: datetime
    # Admin: every student's submission. Student: only their own (0 or 1 item).
    submissions: List[SubmissionOut]


class SubmissionCreate(BaseModel):
    code: str = Field(min_length=1)


class EvaluationIn(BaseModel):
    rating: float = Field(ge=1, le=5)
    feedback: Optional[str] = None


# ---------- Announcements ----------
class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1)
    priority: PriorityEnum = PriorityEnum.medium


class AnnouncementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    message: str
    priority: PriorityEnum
    created_at: datetime


# ---------- Leaderboard / run ----------
class LeaderboardEntry(BaseModel):
    student_id: int
    name: str
    completed: int
    ratings: List[float]


class RunCodeRequest(BaseModel):
    code: str
    language: str = ""


class RunCodeResponse(BaseModel):
    output: str
