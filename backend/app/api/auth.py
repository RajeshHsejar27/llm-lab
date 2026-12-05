from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy import select
from ..core.database import get_db
from ..core.security import hash_password, verify_password, create_access_token
from ..core.deps import get_current_user
from ..models.user import User, NotificationPreferences
from ..schemas.auth import RegisterRequest, LoginRequest, TokenResponse, UserResponse, ProfileUpdate, NotificationSettings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    if len(req.password.encode()) > 72:
        raise HTTPException(422, "Password must be at most 72 UTF-8 bytes")

    user = User(
        email=req.email,
        hashed_password=hash_password(req.password),
        display_name=req.display_name,
        organization=req.organization,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.id))


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return TokenResponse(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserResponse)
async def update_profile(req: ProfileUpdate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.email = req.email
    user.display_name = req.display_name.strip() or None
    user.organization = req.organization.strip() or None
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(409, "Email already registered") from error
    return user


@router.get("/notifications", response_model=NotificationSettings)
async def get_notifications(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stored = await db.get(NotificationPreferences, user.id)
    return stored.preferences if stored else NotificationSettings(email=user.email)


@router.put("/notifications", response_model=NotificationSettings)
async def save_notifications(req: NotificationSettings, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if req.emailEnabled and not req.email:
        raise HTTPException(422, "Enter an email address for alerts")
    data = req.model_dump(mode="json")
    stmt = insert(NotificationPreferences).values(user_id=user.id, preferences=data)
    await db.execute(stmt.on_conflict_do_update(index_elements=["user_id"], set_={"preferences": data}))
    await db.commit()
    return req


@router.get("/key-lifetime")
async def get_key_lifetime(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    from ..models.user import KeyLifetime
    policy = await db.get(KeyLifetime,user.id)
    return policy.days if policy else 0


@router.put("/key-lifetime")
async def save_key_lifetime(days: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    from ..models.user import KeyLifetime
    if days not in (0,30,90,180): raise HTTPException(422,"Unsupported key lifetime")
    stmt=insert(KeyLifetime).values(user_id=user.id,days=days)
    await db.execute(stmt.on_conflict_do_update(index_elements=["user_id"],set_={"days":days}))
    await db.commit()
    return days


from typing import Literal
from ..models.user import AccountSetting

SettingName = Literal["favourites", "playground"]


@router.get("/settings/{name}")
async def account_setting(name: SettingName, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    row = await db.get(AccountSetting, (user.id, name))
    return row.value if row else None


@router.put("/settings/{name}")
async def write_account_setting(name: SettingName, value: dict, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    stmt = insert(AccountSetting).values(user_id=user.id, name=name, value=value)
    await db.execute(stmt.on_conflict_do_update(index_elements=["user_id","name"], set_={"value":value}))
    await db.commit()
    return value


@router.patch("/settings/favourites")
async def edit_favourite(change: dict, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    model = change.get("model")
    if not isinstance(model, dict) or not all(isinstance(model.get(k), str) and model[k] for k in ("provider_slug","model_id")) or not isinstance(change.get("selected"),bool):
        raise HTTPException(422, "Invalid favourite")
    await db.execute(insert(AccountSetting).values(user_id=user.id,name="favourites",value={"models":[]}).on_conflict_do_nothing())
    row = await db.scalar(select(AccountSetting).where(AccountSetting.user_id==user.id,AccountSetting.name=="favourites").with_for_update())
    models = [m for m in row.value["models"] if (m["provider_slug"],m["model_id"]) != (model["provider_slug"],model["model_id"])]
    if change["selected"]:
        models.append(model)
    row.value = {"models":models}
    await db.commit()
    return models
