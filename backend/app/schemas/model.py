from pydantic import BaseModel


class ModelOut(BaseModel):
    id: int
    provider_id: int
    provider_slug: str = ""
    model_id: str
    display_name: str
    context_length: int | None
    max_output_tokens: int | None
    cost_input_per_1k: float
    cost_output_per_1k: float
    training_cutoff: str | None
    modality: str
    supports_streaming: bool
    supports_function_calling: bool
    supports_vision: bool
    tags: list[str]
    benchmarks: dict

    model_config = {"from_attributes": True}
