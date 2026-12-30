"""Validated input contracts; IDs and timestamps are server managed."""

from datetime import date, datetime
from typing import Annotated, ClassVar, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True)] | None
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]
Cents = Annotated[int, Field(strict=True, ge=0)]
Probability = Annotated[int, Field(strict=True, ge=0, le=100)]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class OrganizationCreate(InputModel):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactCreate(InputModel):
    name: RequiredText
    organization_id: RequiredText
    status: Status
    email: EmailStr | None = None
    phone: OptionalText = None
    job_title: OptionalText = None

    @field_validator("email", mode="before")
    @classmethod
    def empty_email_is_none(cls, value):
        return None if isinstance(value, str) and not value.strip() else value


class DealCreate(InputModel):
    name: RequiredText
    organization_id: RequiredText
    main_contact_id: RequiredText
    stage: Stage
    value_cents: Cents
    probability: Probability | None = None
    expected_close_date: date


class ActivityCreate(InputModel):
    type: ActivityType
    contact_id: RequiredText | None = None
    deal_id: RequiredText | None = None
    description: RequiredText
    occurred_at: datetime
    follow_up_date: date | None = None
    done: Annotated[bool, Field(strict=True)] = False

    @model_validator(mode="after")
    def validate_subject(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Exactly one contact or deal is required")
        if self.occurred_at.tzinfo is None or self.occurred_at.utcoffset() is None:
            raise ValueError("Occurrence time must include a time zone")
        return self


class PatchModel(InputModel):
    non_nullable: ClassVar[set[str]] = set()

    @model_validator(mode="after")
    def no_null_required_fields(self):
        for name in self.model_fields_set & self.non_nullable:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class OrganizationPatch(PatchModel):
    non_nullable: ClassVar[set[str]] = {"name"}
    name: RequiredText | None = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactPatch(PatchModel):
    non_nullable: ClassVar[set[str]] = {"name", "organization_id", "status"}
    name: RequiredText | None = None
    organization_id: RequiredText | None = None
    status: Status | None = None
    email: EmailStr | None = None
    phone: OptionalText = None
    job_title: OptionalText = None

    @field_validator("email", mode="before")
    @classmethod
    def empty_email_is_none(cls, value):
        return None if isinstance(value, str) and not value.strip() else value


class DealPatch(PatchModel):
    non_nullable: ClassVar[set[str]] = {
        "name",
        "organization_id",
        "main_contact_id",
        "stage",
        "value_cents",
        "probability",
        "expected_close_date",
    }
    name: RequiredText | None = None
    organization_id: RequiredText | None = None
    main_contact_id: RequiredText | None = None
    stage: Stage | None = None
    value_cents: Cents | None = None
    probability: Probability | None = None
    expected_close_date: date | None = None


class ActivityPatch(PatchModel):
    non_nullable: ClassVar[set[str]] = {"type", "description", "occurred_at", "done"}
    type: ActivityType | None = None
    contact_id: RequiredText | None = None
    deal_id: RequiredText | None = None
    description: RequiredText | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: Annotated[bool, Field(strict=True)] | None = None

    @field_validator("occurred_at")
    @classmethod
    def aware_time(cls, value):
        if value is not None and (value.tzinfo is None or value.utcoffset() is None):
            raise ValueError("Occurrence time must include a time zone")
        return value
