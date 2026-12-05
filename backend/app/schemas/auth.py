from pydantic import BaseModel, EmailStr, Field, HttpUrl


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    display_name: str | None = None
    organization: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    email: str
    display_name: str | None
    organization: str | None
    is_active: bool

    model_config = {"from_attributes": True}


class ProfileUpdate(BaseModel):
    email: EmailStr = Field(max_length=255)
    display_name: str = Field(max_length=100)
    organization: str = Field(max_length=100)


class AlertEvents(BaseModel):
    budgetWarn: bool = True
    budgetExceeded: bool = True
    providerError: bool = False
    newModel: bool = False
    fineTuneComplete: bool = True


class NotificationSettings(BaseModel):
    dailyBudget: float = Field(default=10,gt=0,allow_inf_nan=False)
    monthlyBudget: float = Field(default=200,gt=0,allow_inf_nan=False)
    emailEnabled: bool = False
    email: EmailStr | None = None
    webhookUrl: HttpUrl | None = None
    events: AlertEvents = Field(default_factory=AlertEvents)
