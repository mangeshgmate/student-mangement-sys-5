from . import models, schemas


def submission_out(sub: models.Submission) -> schemas.SubmissionOut:
    return schemas.SubmissionOut(
        id=sub.id,
        assignment_id=sub.assignment_id,
        student_id=sub.student_id,
        student_name=sub.student.full_name,
        student_email=sub.student.email,
        code=sub.code,
        submitted_at=sub.submitted_at,
        late=sub.late,
        rating=sub.rating,
        rated_at=sub.rated_at,
        feedback=[schemas.FeedbackOut.model_validate(f) for f in sub.feedback],
    )


def assignment_out(a: models.Assignment, submissions: list) -> schemas.AssignmentOut:
    return schemas.AssignmentOut(
        id=a.id,
        title=a.title,
        language=a.language,
        description=a.description,
        deadline=a.deadline,
        created_at=a.created_at,
        submissions=[submission_out(s) for s in submissions],
    )
